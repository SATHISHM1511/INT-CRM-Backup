import pool from "../config/pgPool.js";
import { createNotification } from "../utils/notificationHelper.js";
import { notifyUser, notifyCompanyAdmins } from "./moduleStatusController.js";


/**
 * POST /api/attendance/request-override
 * Employee: Submit attendance override request
 */
export const requestAttendanceOverride = async (req, res) => {
    try {
        const { date, reason } = req.body;
        const { id: employee_id, name: employee_name, company_name } = req.user;

        if (!date || !reason) {
            return res.status(400).json({ error: "Date and reason are required" });
        }

        // Check if request already exists for this date
        const existingRequest = await pool.query(
            `SELECT * FROM attendance_override_requests 
       WHERE employee_id = $1 AND date = $2 AND status = 'PENDING'`,
            [employee_id, date]
        );

        if (existingRequest.rows.length > 0) {
            return res.status(400).json({ error: "Request already submitted for this date" });
        }

        // Check if already marked present for this date
        const existingLog = await pool.query(
            `SELECT * FROM time_logs 
       WHERE employee_id = $1 AND DATE(login_time) = $2 AND status IN ('Full Day', 'Half Day')`,
            [employee_id, date]
        );

        // Check if there is an APPROVED leave for this date (Fix for "Leave showing as Full Day" issue)
        const checkLeave = await pool.query(
            `SELECT * FROM employee_leaves 
             WHERE employee_id = $1 AND leave_date = $2 AND status = 'APPROVED'`,
            [employee_id, date]
        );

        // If marked present BUT also has an approved leave, we ALLOW correction (to fix the conflict).
        // Only block if marked present AND NO leave exists.
        if (existingLog.rows.length > 0 && checkLeave.rows.length === 0) {
            return res.status(400).json({ error: "You were already marked present for this date" });
        }

        // Create override request
        const result = await pool.query(
            `INSERT INTO attendance_override_requests 
       (employee_id, employee_name, company_name, date, reason, status)
       VALUES ($1, $2, $3, $4, $5, 'PENDING')
       RETURNING *`,
            [employee_id, employee_name, company_name, date, reason]
        );

        // Notify all admins in the same company
        const io = req.app.get("io");
        const adminsQuery = await pool.query(
            "SELECT id, name, email FROM admins WHERE company_name = $1",
            [company_name]
        );

        for (const admin of adminsQuery.rows) {
            await createNotification({
                title: "Attendance Override Request",
                message: `${employee_name} requested attendance correction for ${date}`,
                type: "attendance_override",
                user: { id: admin.id, name: admin.name, email: admin.email },
                created_by_name: employee_name,
                io,
                redirectUrl: "/admin/attendance"
            });
        }

        // RED DOT: Notify Company Admins
        await notifyCompanyAdmins(company_name, 'attendance', employee_id);


        res.status(201).json({
            message: "Override request submitted successfully",
            data: result.rows[0]
        });

    } catch (err) {
        console.error("Request Override Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};

/**
 * GET /api/attendance/override-requests
 * Admin: Get override requests (filtered by company and status)
 */
export const getOverrideRequests = async (req, res) => {
    try {
        const { company_name, role } = req.user;
        const { status } = req.query; // PENDING

        if (role !== 'admin') {
            return res.status(403).json({ error: "Unauthorized" });
        }

        // 1. Fetch Attendance Override Requests
        let queryOverrides = `
            SELECT r.id::text, 
                   r.employee_id, 
                   r.employee_name, 
                   r.date, 
                   r.reason, 
                   r.status, 
                   r.requested_at,
                   COALESCE(a.role, e.role, 'Employee') as requester_role,
                   'attendance' as type
            FROM attendance_override_requests r
            LEFT JOIN admins a ON r.employee_id::varchar = a.id::varchar
            LEFT JOIN employees e ON r.employee_id::varchar = e.employee_id::varchar
            WHERE r.company_name = $1
        `;
        const params = [company_name];

        if (status) {
            queryOverrides += ` AND r.status = $2`;
            params.push(status);
        }

        // 2. Fetch LEAVE CANCELLATION Requests (mapped to structure)
        // Only if looking for 'PENDING', or if status param is not strictly set (showing all)
        // 'CANCEL_REQUESTED' in Leave table maps to 'PENDING' in this view.
        let queryLeaves = ``;
        if (!status || status === 'PENDING') {
            queryLeaves = `
                SELECT ('leave_' || l.id)::text as id,
                       l.employee_id,
                       l.employee_name,
                       l.leave_date as date,
                       ('Cancel Leave: ' || COALESCE(l.reason, '')) as reason,
                       'PENDING' as status, -- Map CANCEL_REQUESTED to PENDING for UI
                       l.created_at as requested_at,
                       e.role as requester_role,
                       'leave_cancel' as type
                FROM employee_leaves l
                JOIN employees e ON l.employee_id = e.employee_id
                WHERE e.company_name = $1
                AND l.status = 'CANCEL_REQUESTED'
            `;
        }

        // Execute both
        const resOverrides = await pool.query(queryOverrides, params);

        let allRequests = resOverrides.rows;

        if (queryLeaves) {
            const resLeaves = await pool.query(queryLeaves, [company_name]);
            allRequests = [...allRequests, ...resLeaves.rows];
        }

        // Sort Combined Results (Newest First)
        allRequests.sort((a, b) => new Date(b.requested_at) - new Date(a.requested_at));

        res.json(allRequests);

    } catch (err) {
        console.error("Get Override Requests Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};

/**
 * GET /api/attendance/my-override-requests
 * Employee: Get own override requests
 */
export const getMyOverrideRequests = async (req, res) => {
    try {
        const { id: employee_id } = req.user;

        const result = await pool.query(
            `SELECT * FROM attendance_override_requests 
       WHERE employee_id = $1 
       ORDER BY requested_at DESC`,
            [employee_id]
        );

        res.json(result.rows);

    } catch (err) {
        console.error("Get My Override Requests Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};

/**
 * POST /api/attendance/approve-override/:requestId
 * Admin: Approve or reject override request
 */
export const approveOverrideRequest = async (req, res) => {
    try {
        const { requestId } = req.params;
        const { action, typeOfWork } = req.body; // "APPROVE" or "REJECT", typeOfWork can be 'Half Day Leave' or 'Full Day'
        const { id: admin_id, name: admin_name, company_name: admin_company } = req.user;

        if (!action || !['APPROVE', 'REJECT'].includes(action)) {
            return res.status(400).json({ error: "Invalid action" });
        }

        if (!requestId) {
            return res.status(400).json({ error: "Request ID is required" });
        }

        // --- HANDLE LEAVE CANCELLATION APPROVAL ---
        if (requestId.toString().startsWith('leave_')) {
            const leaveId = requestId.split('_')[1];
            console.log(`[OVERRIDE] Processing Leave Cancellation for ID: ${leaveId}, Action: ${action}`);

            // Fetch Leave
            const leaveRes = await pool.query(
                `SELECT l.*, e.company_name, e.role 
                 FROM employee_leaves l 
                 JOIN employees e ON l.employee_id = e.employee_id
                 WHERE l.id = $1`,
                [leaveId]
            );

            if (leaveRes.rows.length === 0) return res.status(404).json({ error: "Leave not found" });
            const leave = leaveRes.rows[0];

            if (leave.company_name !== admin_company) return res.status(403).json({ error: "Unauthorized" });

            if (action === 'APPROVE') {
                // 1. DELETE Leave Record (Restores Balance)
                await pool.query('DELETE FROM employee_leaves WHERE id = $1', [leaveId]);

                // 2. DELETE Time Logs for that date (Ensure clean slate)
                // This enforces "Normal Working Day" status (No data = Absent/Ready to clock in)
                await pool.query(
                    `DELETE FROM time_logs 
                     WHERE employee_id = $1 AND DATE(login_time) = $2`,
                    [leave.employee_id, leave.leave_date]
                );

                console.log("✅ [LEAVE] Cancelled & Cleaned up via Admin Override");

                // Notify
                const io = req.app.get("io");
                if (io) io.emit("attendance-updated", { employee_id: leave.employee_id });

                return res.json({ message: "Leave Cancellation Approved. Attendance Reset." });

            } else {
                // REJECT: Revert status to APPROVED
                await pool.query("UPDATE employee_leaves SET status = 'APPROVED' WHERE id = $1", [leaveId]);
                return res.json({ message: "Cancellation Rejected. Leave remains Active." });
            }
        }
        // -------------------------------------------

        // Get request details with Role Check & Email for Admins
        const requestQuery = await pool.query(`
            SELECT r.*, 
                   COALESCE(a.role, e.role, 'Employee') as requester_role,
                   a.email as admin_email
            FROM attendance_override_requests r
            LEFT JOIN admins a ON r.employee_id::varchar = a.id::varchar
            LEFT JOIN employees e ON r.employee_id::varchar = e.employee_id::varchar
            WHERE r.id = $1
        `, [requestId]);

        if (requestQuery.rows.length === 0) {
            return res.status(404).json({ error: "Request not found" });
        }

        const request = requestQuery.rows[0];

        // FIX: Extract YYYY-MM-DD string
        const dateObj = new Date(request.date);
        const dateStr = dateObj.toLocaleDateString('en-CA');

        // Verify company isolation (Case-insensitive check recommended, but strict for now)
        if (request.company_name !== admin_company) {
            console.warn(`Unauthorized Approval Attempt: Admin(${admin_company}) tried to approve Request(${request.company_name})`);
            return res.status(403).json({ error: "Unauthorized: Company mismatch" });
        }

        if (request.status !== 'PENDING') {
            return res.status(400).json({ error: "Request already processed" });
        }

        // RESOLVE TARGET EMPLOYEE ID (Shadow ID for Admins)
        let target_employee_id = request.employee_id;

        if (request.requester_role === 'admin' && request.admin_email) {
            // Find Shadow Employee Record
            const shadowCheck = await pool.query(
                "SELECT employee_id FROM employees WHERE email = $1 AND company_name = $2",
                [request.admin_email, request.company_name]
            );

            if (shadowCheck.rows.length > 0) {
                target_employee_id = shadowCheck.rows[0].employee_id;
            } else {
                // If missing (rare), create it to ensure data integrity
                console.log(`⚠️ Creating Missing Shadow Employee for Admin: ${request.employee_name}`);
                const insertShadow = await pool.query(`
                    INSERT INTO employees (employee_name, email, role, company_name, status, created_at, updated_at)
                    VALUES ($1, $2, 'admin', $3, 'Active', NOW(), NOW())
                    RETURNING employee_id
                `, [request.employee_name, request.admin_email, request.company_name]);
                target_employee_id = insertShadow.rows[0].employee_id;
            }
        }

        if (action === 'APPROVE') {
            // Get current type BEFORE deleting anything
            // Get current type BEFORE deleting anything
            const leaveQuery = await pool.query(
                `SELECT * FROM employee_leaves 
                 WHERE (employee_id = $1 OR admin_id = $2) AND DATE(leave_date) = $3`,
                [target_employee_id, String(target_employee_id), dateStr]
            );

            let isLeaveOverride = false;
            let targetLeaveType = 'Annual Leave';
            let targetLogStatus = 'FULL DAY Leave';
            let targetLogWorkType = 'Leave';

            if (leaveQuery.rows.length > 0) {
                const leaveRecord = leaveQuery.rows[0];
                const type = leaveRecord.reason || leaveRecord.leave_type;

                // Sync Logic: Map existing "absent" types to formal full-day leaves
                if (type === 'Leave' || type === 'Annual Leave' || type === 'Not Clock In (Annual Leave)') {
                    isLeaveOverride = true;
                    targetLeaveType = 'Annual Leave';
                    targetLogStatus = 'FULL DAY';
                    targetLogWorkType = 'Leave';
                } else if (type === 'Unpaid Leave' || type === 'Not Clock In (Unpaid Leave)') {
                    isLeaveOverride = true;
                    targetLeaveType = 'Unpaid Leave';
                    targetLogStatus = 'FULL DAY';
                    targetLogWorkType = 'Unpaid Leave';
                }
            }

            if (isLeaveOverride) {
                // We MUST Create or update leave record
                // If it exists, update it so we do not duplicate deduction
                if (leaveQuery.rows.length > 0) {
                    await pool.query(
                        `UPDATE employee_leaves 
                         SET leave_type = $1, status = 'APPROVED', reason = 'Admin Approved', updated_at = NOW()
                         WHERE (employee_id = $2 OR admin_id = $3) AND DATE(leave_date) = $4`,
                        [targetLeaveType, target_employee_id, String(target_employee_id), dateStr]
                    );
                } else {
                    await pool.query(
                        `INSERT INTO employee_leaves 
                         (employee_id, employee_name, leave_type, leave_date, total_days, reason, status, company_name, created_at, updated_at)
                         VALUES ($1, $2, $3, $4, 1, 'Admin Approved', 'APPROVED', $5, NOW(), NOW())`,
                        [target_employee_id, request.employee_name, targetLeaveType, dateStr, request.company_name]
                    );
                }

                // Delete ALL existing logs for that day (FORCE CLEAN SLATE)
                await pool.query(
                    `DELETE FROM time_logs 
                     WHERE employee_id = $1 AND DATE(login_time) = $2`,
                    [target_employee_id, dateStr]
                );

                // Insert SINGLE Consolidated FULL DAY LEAVE Record into time_logs
                const loginTime = `${dateStr} 09:00:00`;
                const logoutTime = `${dateStr} 09:00:00`; // 0 hours

                await pool.query(
                    `INSERT INTO time_logs 
                   (employee_id, employee_name, login_time, logout_time, status, work_type, total_hours, source, created_at, updated_at)
                   VALUES ($1, $2, $3, $4, $5, $6, 0, 'admin_override', NOW(), NOW())`,
                    [target_employee_id, request.employee_name, loginTime, logoutTime, targetLogStatus, targetLogWorkType]
                );

                console.log(`[OVERRIDE] Converted to ${targetLogStatus} for ${dateStr}. Leave Record Updated.`);
            } else {
                // ORIGINAL LOGIC (for regular correction to working days)
                // 1. Delete leave record using TARGET ID
                const deleteRes = await pool.query(
                    `DELETE FROM employee_leaves 
                     WHERE (employee_id = $1 OR admin_id = $2) AND DATE(leave_date) = $3`,
                    [target_employee_id, String(target_employee_id), dateStr]
                );
                console.log(`[OVERRIDE] Deleted ${deleteRes.rowCount} leave records for ${dateStr}`);

                // 2. FORCE CLEAN SLATE: Delete ALL existing logs for that day to prevent duplicate accumulation
                await pool.query(
                    `DELETE FROM time_logs 
                     WHERE employee_id = $1 AND DATE(login_time) = $2`,
                    [target_employee_id, dateStr]
                );

                // 3. Insert SINGLE Consolidated Record
                const isHalfDay = typeOfWork === 'Half Day Leave';
                const targetWorkType = isHalfDay ? 'Half Day Leave' : 'Full Day';
                const targetLogHours = isHalfDay ? 4 : 8;
                
                const loginTime = `${dateStr} 09:00:00`;
                const logoutTime = isHalfDay ? `${dateStr} 13:00:00` : `${dateStr} 17:00:00`;

                await pool.query(
                    `INSERT INTO time_logs 
                   (employee_id, employee_name, login_time, logout_time, status, work_type, total_hours, source, created_at, updated_at)
                   VALUES ($1, $2, $3, $4, $5, $6, $7, 'admin_override', NOW(), NOW())`,
                    [target_employee_id, request.employee_name, loginTime, logoutTime, targetWorkType, targetWorkType, targetLogHours]
                );
            }

            // 3. Update request status (This stays purely on the Request table, keyed by original ID)
            await pool.query(
                `UPDATE attendance_override_requests SET
                 status = 'APPROVED',
                 reviewed_by = $1,
                 reviewed_by_name = $2,
                 reviewed_at = NOW()
                 WHERE id = $3`,
                [admin_id, admin_name, requestId]
            );

            // 4. Notify requester
            const io = req.app.get("io");
            try {
                await createNotification({
                    title: "Attendance Request Approved",
                    message: `Your attendance correction request for ${dateStr} has been approved`,
                    type: "attendance_override_approved",
                    user: {
                        id: request.employee_id, // Notify the original user ID (socket uses this)
                        name: request.employee_name,
                        email: "",
                        role: request.requester_role
                    },
                    created_by_name: admin_name,
                    io,
                    redirectUrl: request.requester_role === 'admin' ? "/admin/attendance" : "/employee/attendance"
                });
            } catch (notifErr) {
                console.error("Notification failed but request approved:", notifErr);
            }

            // RED DOT: Notify Employee
            await notifyUser({ userId: request.employee_id, role: 'employee', module: 'attendance' });

            res.json({ message: "Request approved successfully" });


        } else if (action === 'REJECT') {
            // Update request status
            await pool.query(
                `UPDATE attendance_override_requests SET
                 status = 'REJECTED',
                 reviewed_by = $1,
                 reviewed_by_name = $2,
                 reviewed_at = NOW()
                 WHERE id = $3`,
                [admin_id, admin_name, requestId]
            );

            // Notify requester
            const io = req.app.get("io");
            try {
                await createNotification({
                    title: "Attendance Request Rejected",
                    message: `Your attendance correction request for ${dateStr} has been rejected`,
                    type: "attendance_override_rejected",
                    user: {
                        id: request.employee_id,
                        name: request.employee_name,
                        email: "",
                        role: request.requester_role
                    },
                    created_by_name: admin_name,
                    io,
                    redirectUrl: request.requester_role === 'admin' ? "/admin/attendance" : "/employee/leave"
                });
            } catch (notifErr) {
                console.error("Notification failed but request rejected:", notifErr);
            }

            // RED DOT: Notify Employee
            await notifyUser({ userId: request.employee_id, role: 'employee', module: 'attendance' });

            res.json({ message: "Request rejected successfully" });

        }

    } catch (err) {
        console.error("Approve Override Error:", err);
        res.status(500).json({ error: "Server error", details: err.message });
    }
};

/**
 * DELETE /api/attendance/cancel-override/:requestId
 * Employee: Cancel own pending override request
 */
export const cancelOverrideRequest = async (req, res) => {
    try {
        const { requestId } = req.params;
        const { id: employee_id } = req.user;

        const requestQuery = await pool.query(
            "SELECT * FROM attendance_override_requests WHERE id = $1",
            [requestId]
        );

        if (requestQuery.rows.length === 0) {
            return res.status(404).json({ error: "Request not found" });
        }

        const request = requestQuery.rows[0];

        if (request.employee_id !== employee_id) {
            return res.status(403).json({ error: "Unauthorized" });
        }

        if (request.status !== 'PENDING') {
            return res.status(400).json({ error: "Cannot cancel a processed request" });
        }

        await pool.query(
            "DELETE FROM attendance_override_requests WHERE id = $1",
            [requestId]
        );

        res.json({ message: "Request cancelled successfully" });

    } catch (err) {
        console.error("Cancel Override Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};
