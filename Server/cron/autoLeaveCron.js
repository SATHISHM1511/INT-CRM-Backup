import cron from "node-cron";
import pgPool from "../config/pgPool.js";

// =========================================================================
// AUTO LEAVE CRON (PostgreSQL Direct)
// Runs daily at 02:00 AM to process "Yesterday's" attendance
//
// RULES (per company, Mon–Sat):
//   >= 8 hours  → Full Day           (no deduction)
//   >= 4 < 8 hrs → Half Day Leave    (0.5 day deduction)
//   < 4 hrs OR no clock-in → Leave   (1 day deduction)
//
// DEDUCTION PRIORITY:
//   Annual Leave (if balance >= deduction) → else Unpaid Leave
//
// COMPANY ISOLATION: each company processed independently
// =========================================================================

const startAutoLeaveCron = () => {
    // Schedule: 02:00 AM Daily
    cron.schedule("0 2 * * *", async () => {
        console.log("⏰ [AutoLeave] Running Auto Leave Check for Yesterday...");

        try {
            // 1. Determine "Yesterday"
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);

            const yStr = yesterday.getFullYear();
            const mStr = String(yesterday.getMonth() + 1).padStart(2, '0');
            const dStr = String(yesterday.getDate()).padStart(2, '0');
            const dateStr = `${yStr}-${mStr}-${dStr}`;

            // 2. Skip Sundays
            if (yesterday.getDay() === 0) {
                console.log(`[AutoLeave] Skipping Sunday: ${dateStr}`);
                return;
            }

            // 3. Get all distinct companies
            const companiesRes = await pgPool.query(`
                SELECT DISTINCT company_name FROM employees
                WHERE company_name IS NOT NULL
                UNION
                SELECT DISTINCT company_name FROM admins
                WHERE company_name IS NOT NULL
            `);
            const companies = companiesRes.rows.map(r => r.company_name);
            console.log(`[AutoLeave] Processing ${companies.length} companies for date: ${dateStr}`);

            for (const companyName of companies) {
                console.log(`[AutoLeave] 🏢 Company: ${companyName}`);

                // 4. Check if yesterday was a holiday for this company
                const holidayRes = await pgPool.query(`
                    SELECT id FROM holidays
                    WHERE date = $1
                    AND (type = 'national' OR company_name = $2)
                    LIMIT 1
                `, [dateStr, companyName]);

                if (holidayRes.rows.length > 0) {
                    console.log(`[AutoLeave] Skipping holiday for company ${companyName} on ${dateStr}`);
                    continue;
                }

                // 5. Get all active employees + admins for this company
            // 5. Get all active employees + admins for this company
            // Unified query: Handles regular employees and admins (via shadow mapping)
            const empRes = await pgPool.query(`
                SELECT 
                    e.employee_id::text AS shadow_id,
                    e.employee_name,
                    e.role,
                    e.company_name,
                    e.created_at,
                    NULL AS admin_id
                FROM employees e
                WHERE e.company_name = $1
                AND e.status NOT IN ('Terminated', 'Inactive')
                AND e.role != 'admin'
                
                UNION ALL
                
                SELECT 
                    (SELECT e2.employee_id::text FROM employees e2 WHERE LOWER(e2.email) = LOWER(a.email) LIMIT 1) AS shadow_id,
                    a.name AS employee_name,
                    a.role,
                    a.company_name,
                    a.created_at,
                    a.id::text AS admin_id
                FROM admins a
                WHERE a.company_name = $1
            `, [companyName]);

            const employees = empRes.rows;
            console.log(`[AutoLeave] Found ${employees.length} people to process in ${companyName}`);

            for (const emp of employees) {
                const shadowId = emp.shadow_id;
                const adminId = emp.admin_id;
                const empName = emp.employee_name;
                const isAdmin = emp.role === 'admin';

                try {
                    // A. Skip if valid leave already exists for this date
                    const existingLeaveRes = await pgPool.query(`
                        SELECT id FROM employee_leaves
                        WHERE (employee_id = $1 OR admin_id = $2)
                        AND leave_date = $3
                        AND status != 'REJECTED'
                        LIMIT 1
                    `, [isAdmin ? null : (shadowId ? parseInt(shadowId) : null), adminId, dateStr]);

                    if (existingLeaveRes.rows.length > 0) {
                        console.log(`[AutoLeave] Skip ${empName} - leave already exists for ${dateStr}`);
                        continue;
                    }

                    // B. Calculate total hours worked yesterday
                    // Note: If shadowId is null (admin never logged in), logs will be empty []
                    let logs = [];
                    if (shadowId) {
                        const logsRes = await pgPool.query(`
                            SELECT 
                                login_time,
                                logout_time,
                                total_hours,
                                work_type
                            FROM time_logs
                            WHERE employee_id = $1
                            AND DATE(login_time AT TIME ZONE 'UTC') = $2
                        `, [parseInt(shadowId), dateStr]);
                        logs = logsRes.rows;
                    }

                    const hasClockIn = logs.length > 0;
                    let totalHours = 0;

                    logs.forEach(log => {
                        if (log.total_hours !== null && log.total_hours !== undefined) {
                            const th = parseFloat(log.total_hours);
                            if (!isNaN(th)) totalHours += th;
                        } else if (log.login_time && log.logout_time) {
                            const diff = new Date(log.logout_time) - new Date(log.login_time);
                            totalHours += diff / (1000 * 60 * 60);
                        }
                    });

                    // C. Apply leave rules
                    if (hasClockIn && totalHours >= 8) {
                        if (logs.some(l => !l.work_type || l.work_type !== 'Full Day')) {
                            await pgPool.query(`
                                UPDATE time_logs
                                SET work_type = 'Full Day', updated_at = NOW()
                                WHERE employee_id = $1
                                AND DATE(login_time AT TIME ZONE 'UTC') = $2
                                AND (work_type IS NULL OR work_type != 'Full Day')
                            `, [parseInt(shadowId), dateStr]);
                        }
                        continue;
                    }

                    let deductionAmount;
                    let leaveWorkType;
                    let autoReason;

                    if (!hasClockIn) {
                        deductionAmount = 1;
                        leaveWorkType = 'Leave';
                        autoReason = 'Auto Leave - Not Clocked In';
                    } else {
                        // Per requirement: < 8 hours → Half Day
                        // Since hasClockIn is true and totalHours < 8 (checked in logic above)
                        deductionAmount = 0.5;
                        leaveWorkType = 'Half Day Leave';
                        autoReason = `Auto Leave - Worked ${totalHours.toFixed(2)} hrs (< 8 hrs)`;
                    }

                    const currentYear = yesterday.getFullYear();
                    const currentMonth = yesterday.getMonth() + 1; // 1-12

                    // 1. Calculate ACCRUED leaves for CURRENT YEAR ONLY
                    const totalAccrued = Math.min(currentMonth, 12);

                    const usedALRes = await pgPool.query(`
                        SELECT COALESCE(SUM(total_days), 0) as used
                        FROM employee_leaves
                        WHERE (employee_id = $1 OR admin_id = $2)
                        AND leave_type NOT IN ('Unpaid', 'Unpaid Leave', 'Hourly Permission', 'Comp Off')
                        AND status != 'REJECTED'
                        AND leave_date BETWEEN $3 AND $4
                    `, [isAdmin ? null : (shadowId ? parseInt(shadowId) : null), adminId, `${currentYear}-01-01`, `${currentYear}-12-31`]);

                    const usedAnnual = parseFloat(usedALRes.rows[0]?.used || 0);
                    const remainingAnnual = Math.max(0, totalAccrued - usedAnnual);

                    let leaveType = remainingAnnual >= deductionAmount ? 'Annual Leave' : 'Unpaid Leave';
                    let deductionType = remainingAnnual >= deductionAmount ? 'annual' : 'unpaid';

                    // E. Create leave record
                    await pgPool.query(`
                        INSERT INTO employee_leaves (
                            employee_id, admin_id,
                            employee_name, admin_name,
                            applicant_role,
                            leave_type,
                            leave_date,
                            total_days,
                            reason,
                            status,
                            approved_by,
                            approved_by_name,
                            company_name,
                            auto_deducted,
                            deduction_type,
                            deduction_amount,
                            created_at,
                            updated_at
                        )
                        VALUES (
                            $1, $2, $3, $4, $5, $6, $7, $8, $9, 'APPROVED', 0, 'System', $10, true, $11, $12, NOW(), NOW()
                        )
                    `, [
                        isAdmin ? null : (shadowId ? parseInt(shadowId) : null),
                        adminId,
                        isAdmin ? null : empName,
                        isAdmin ? empName : null,
                        isAdmin ? 'Admin' : 'Employee',
                        leaveType,
                        dateStr,
                        deductionAmount,
                        autoReason,
                        companyName,
                        deductionType,
                        deductionAmount
                    ]);

                    // F. Attendance Record
                    if (!hasClockIn) {
                        // Ensure shadow ID exists if we want to mark attendance
                        let finalShadowId = shadowId;
                        if (!finalShadowId && isAdmin) {
                            // Find admin email to create/find shadow
                            const adminInfo = await pgPool.query("SELECT email FROM admins WHERE id = $1", [adminId]);
                            if (adminInfo.rows.length > 0) {
                                const email = adminInfo.rows[0].email;
                                const insertShadow = await pgPool.query(`
                                    INSERT INTO employees (employee_name, email, role, company_name, status, created_at, updated_at)
                                    VALUES ($1, $2, 'admin', $3, 'Active', NOW(), NOW())
                                    ON CONFLICT (email) DO UPDATE SET updated_at = NOW()
                                    RETURNING employee_id
                                `, [empName, email, companyName]);
                                finalShadowId = insertShadow.rows[0].employee_id;
                            }
                        }

                        if (finalShadowId) {
                            const loginAnchor = `${dateStr}T00:00:00.000Z`;
                            await pgPool.query(`
                                INSERT INTO time_logs (
                                    employee_id, employee_name,
                                    login_time, logout_time,
                                    total_hours, work_type,
                                    status, source,
                                    created_at, updated_at
                                )
                                VALUES ($1, $2, $3, $3, 0, $4, 'Absent', 'auto_cron', NOW(), NOW())
                                ON CONFLICT DO NOTHING
                            `, [parseInt(finalShadowId), empName, loginAnchor, leaveWorkType]);
                        }
                    } else {
                        await pgPool.query(`
                            UPDATE time_logs
                            SET work_type = $1, updated_at = NOW()
                            WHERE employee_id = $2
                            AND DATE(login_time AT TIME ZONE 'UTC') = $3
                        `, [leaveWorkType, parseInt(shadowId), dateStr]);
                    }

                    console.log(`[AutoLeave] ✅ Created ${leaveType} (${deductionAmount}d) for ${empName} on ${dateStr}`);


                    } catch (empErr) {
                        console.error(`[AutoLeave] ❌ Error for employee ${empName} (${empId}):`, empErr.message);
                    }
                }
            }

            console.log("✅ [AutoLeave] Process Completed.");

        } catch (err) {
            console.error("❌ [AutoLeave] Critical Error:", err);
        }
    });
};

export { startAutoLeaveCron };
