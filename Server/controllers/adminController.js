import pgPool from "../config/pgPool.js";
import bcrypt from "bcryptjs";
import sendMail from "../utils/sendMail.js";
import fs from "fs";

const db = pgPool;

// ================= ADMIN LOGIN =================
export const adminLogin = async (req, res) => {
    try {
        const { email, password } = req.body;

        const result = await db.query(
            "SELECT * FROM admins WHERE email = $1",
            [email]
        );

        if (result.rows.length === 0)
            return res.status(400).json({ message: "Admin not found" });

        const admin = result.rows[0];

        const isMatch = await bcrypt.compare(password, admin.password);
        if (!isMatch)
            return res.status(400).json({ message: "Invalid password" });

        return res.json({
            message: "Admin login success",
            admin,
        });

    } catch (err) {
        console.log(err);
        return res.status(500).json({ message: "Server error" });
    }
};

// ================= CREATE EMPLOYEE =================
// ================= CREATE EMPLOYEE =================
// ================= CREATE EMPLOYEE =================
// ================= CREATE EMPLOYEE =================
export const createEmployee = async (req, res) => {
    const log = (msg) => {
        try {
            const line = `[${new Date().toISOString()}] ${msg}\n`;
            console.log(msg);
            fs.appendFileSync("create_debug.log", line);
        } catch (e) { console.error("Log error:", e); }
    };

    const client = await db.connect();

    try {
        const {
            name,
            personal_email,
            company_email,
            company_email_password,
            website_pass,
            role,
            status
        } = req.body;

        // FORCE COMPANY NAME from Logged-in Admin (Security)
        const company_name = req.user.company_name;

        console.log("Create Employee Request Body:", req.body); // DEBUG LOG
        console.log("Enforcing Company Name:", company_name);

        if (!name || !personal_email || !company_email || !company_email_password || !website_pass || !company_name) {
            console.log("Missing fields:", { name, personal_email, company_email, company_email_password, website_pass, company_name });
            client.release();
            return res.status(400).json({ message: "All fields required including Company Name (from admin context)" });
        }

        // ─── PLAN LIMIT CHECK (employees) ─────────────────────────────────────
        try {
            const limitRes = await client.query(
                `SELECT max_employees, plan_status FROM admins
                 WHERE company_name = $1 AND max_employees IS NOT NULL
                 ORDER BY created_at ASC LIMIT 1`,
                [company_name]
            );
            if (limitRes.rows.length > 0) {
                const { max_employees, plan_status } = limitRes.rows[0];
                if (plan_status === 'ACTIVE' && max_employees !== null) {
                    const countRes = await client.query(
                        `SELECT COUNT(*) as cnt FROM employees WHERE company_name = $1 AND role != 'admin'`,
                        [company_name]
                    );
                    const currentCount = parseInt(countRes.rows[0].cnt, 10);
                    if (currentCount >= max_employees) {
                        client.release();
                        return res.status(403).json({
                            message: `Employee limit reached (${max_employees}). Please upgrade your plan.`,
                            limit_reached: true,
                            type: 'employee'
                        });
                    }
                }
            }
        } catch (limitErr) {
            console.error('Employee limit check error (non-fatal):', limitErr.message);
        }
        // ──────────────────────────────────────────────────────────────────────

        // START TRANSACTION
        await client.query('BEGIN');

        try {
            // 1. Insert into employees table
            // 1. Insert into employees table
            const sqlEmployees = `
              INSERT INTO employees
              (employee_name, email, personal_email, company_email_password, website_pass, role, status, company_name, created_at, updated_at)
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
              RETURNING employee_id;
            `;

            const valuesEmployees = [
                name,
                company_email,
                personal_email,
                company_email_password,
                website_pass,
                role || "Employee",
                status || "Permanent",
                company_name
            ];

            const resultEmp = await client.query(sqlEmployees, valuesEmployees);
            const insertedId = resultEmp.rows[0].employee_id;

            // 2. Insert into employee_onboard table (SYNC)
            const sqlOnboard = `
                INSERT INTO employee_onboard
                (employee_id, name, email, personal_email, role, company_email_password, website_pass, company_name, onboarded, created_at)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
            `;

            const valuesOnboard = [
                insertedId,
                name,
                company_email,
                personal_email,
                role || "Employee",
                company_email_password,
                website_pass,
                company_name,
                true // onboarded default
            ];

            await client.query(sqlOnboard, valuesOnboard);

            // COMMIT TRANSACTION
            await client.query('COMMIT');
            log(`Transaction COMMIT. Created Employee ID: ${insertedId}`);

            // 3. Send Email (After Commit)
            try {
                console.log(`📩 PREPARING ONBOARDING EMAIL for: ${personal_email}`);

                const emailSubject = `Welcome to ${company_name} - Onboarding Complete!`;

                const emailHtml = `
                    <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                        <h2 style="color: #4F46E5;">🎉 Congratulations ${name}!</h2>
                        <p>You are now officially onboarded at <b>${company_name}</b>.</p>
                        
                        <div style="background: #f9fafb; padding: 15px; border-radius: 8px; border: 1px solid #e5e7eb; margin: 20px 0;">
                            <h3 style="margin-top:0;">📂 Your Work Credentials:</h3>
                            <p>📧 <b>Company Email:</b> ${company_email}</p>
                            <!-- <p>🔑 <b>Company Email Password:</b> ${company_email_password}</p> -->
                            <p>🔐 <b>Website Login Password:</b> ${website_pass}</p>
                            <p>🌐 <b>Company Website:</b> 
                                <a href="https://int.skandax.nexus/" target="_blank"
                                    style="color:#4F46E5; text-decoration:none;">
                                    https://int.skandax.nexus/
                                </a>
                            </p>
                        </div>

                        <p>Please log in to the portal and change your passwords if prompted.</p>
                        <p>Welcome to the team! 🚀</p>
                        <hr style="border:0; border-top:1px solid #eee; margin:20px 0;">
                        <p style="font-size: 12px; color: #666;">This is an automated message from ${company_name} CRM.</p>
                    </div>
                `;

                const emailText = `
🎉 Congratulations ${name}!

You are now officially onboarded at ${company_name}.

Company Email: ${company_email}
Company Gmail Password: ${company_email_password}
Website Login Password: ${website_pass}

Welcome to the team! 🚀
`;

                await sendMail(
                    personal_email,
                    emailSubject,
                    emailHtml,
                    emailText
                );

                console.log(`✅ SUCCESS: Onboarding email sent to ${personal_email}`);
                log(`✅ Onboarding email sent successfully to ${personal_email}`);

            } catch (emailErr) {
                console.error(`❌ EMAIL SEND FAILURE: ${emailErr.message}`);
                console.error(emailErr);
                log(`❌ Email send failed: ${emailErr.message}`);
            }

            // Real-time Update
            const io = req.app.get("io");
            if (io) io.emit("dashboard-update", { type: "employee_created" });

            return res.json({
                message: "Employee created & synced successfully",
                employeeId: insertedId,
            });

        } catch (txErr) {
            await client.query('ROLLBACK');
            log(`Transaction Error (ROLLBACK): ${txErr.message}`);
            log(txErr.stack);
            throw txErr;
        } finally {
            client.release();
        }

    } catch (err) {
        log(`Create Employee Error: ${err.message}`);
        console.log("Create Employee Error:", err);

        if (err.code === "23505") {
            return res.status(400).json({ message: "Email already exists" });
        }

        return res.status(500).json({ message: `Database error: ${err.message}` });
    }
};

// ================= GET ALL EMPLOYEES =================
export const getAllEmployees = async (req, res) => {
    try {
        const { company_name } = req.user;

        if (!company_name) {
            return res.status(400).json({ message: "Company Name missing in user token" });
        }

        const result = await db.query(`
            SELECT 
                e.employee_id as id, 
                e.employee_name as name, 
                e.email as company_email, 
                e.email,
                e.role, 
                e.status,
                e.personal_email,
                e.website_pass,
                e.company_name,
                e.company_email_password,
                COALESCE(ep.photo, ap.photo) as photo
            FROM employees e
            LEFT JOIN employee_profiles ep ON LOWER(e.email) = LOWER(ep.email)
            LEFT JOIN admin_profiles ap ON LOWER(e.email) = LOWER(ap.email)
            WHERE e.company_name = $1 AND e.role != 'admin'
            ORDER BY e.created_at DESC
        `, [company_name]);

        res.json(result.rows);
    } catch (err) {
        console.error("[getAllEmployees] ERROR:", err);
        res.status(500).json({ message: "Server error" });
    }
};

// ================= UPDATE EMPLOYEE =================
export const updateEmployee = async (req, res) => {
    const client = await db.connect();
    try {
        const { id } = req.params;
        const { name, role, status, company_email, personal_email, company_name } = req.body;

        // Start Transaction
        await client.query('BEGIN');

        // 1. Fetch current employee email to ensure we can sync with employee_onboard even if ID link is missing
        const currentEmpRes = await client.query(
            "SELECT email FROM employees WHERE employee_id = $1",
            [id]
        );

        let oldEmail = null;
        if (currentEmpRes.rows.length > 0) {
            oldEmail = currentEmpRes.rows[0].email;
        }

        // 2. Update employees table (Main Table)
        const empUpdateRes = await client.query(`
            UPDATE employees 
            SET employee_name = $1, role = $2, status = $3, email = $4, personal_email = $5, company_name = $6, updated_at = NOW()
            WHERE employee_id = $7
        `, [name, role, status, company_email, personal_email, company_name, id]);

        if (empUpdateRes.rowCount === 0) {
            throw new Error("Employee not found in main table");
        }

        // 3. Update employee_onboard table (Sync) using ID OR Old Email
        // This ensures the sync happens even if employee_id is inconsistent but email matches
        await client.query(`
            UPDATE employee_onboard
            SET name = $1, role = $2, email = $3, personal_email = $4, company_name = $5
            WHERE employee_id = $6 OR email = $7
        `, [name, role, company_email, personal_email, company_name, id, oldEmail]);

        await client.query('COMMIT');

        const io = req.app.get("io");
        if (io) io.emit("dashboard-update", { type: "employee_updated" });

        res.json({ message: "Employee updated and synced successfully" });
    } catch (err) {
        await client.query('ROLLBACK');
        console.error("Update Employee Error:", err);
        const message = err.message === "Employee not found in main table" ? err.message : "Server error during update";
        const status = err.message === "Employee not found in main table" ? 404 : 500;
        res.status(status).json({ message });
    } finally {
        client.release();
    }
};

// ================= DELETE EMPLOYEE =================
// ================= DELETE EMPLOYEE =================
export const deleteEmployee = async (req, res) => {
    const log = (msg) => {
        try {
            const line = `[${new Date().toISOString()}] ${msg}\n`;
            console.log(msg);
            fs.appendFileSync("delete_debug.log", line);
        } catch (e) { console.error("Log error:", e); }
    };

    try {
        const { id } = req.params;
        log(`received delete request for employee_id: ${id}`);

        // 1. Fetch employee details to get EMAIL (Link between tables)
        const empResult = await db.query("SELECT email, employee_name FROM employees WHERE employee_id = $1", [id]);

        if (empResult.rows.length === 0) {
            log("Employee not found, returning 404");
            return res.status(404).json({ message: "Employee not found" });
        }

        const employeeEmail = empResult.rows[0].email;
        log(`Found employee: ${empResult.rows[0].employee_name} (${employeeEmail})`);

        // START TRANSACTION
        await db.query('BEGIN');
        log("Transaction BEGIN");

        try {
            // 2. Delete from employee_onboard using EMAIL
            log(`Deleting from employee_onboard where email = ${employeeEmail}`);
            await db.query("DELETE FROM employee_onboard WHERE email = $1", [employeeEmail]);

            // 3. Delete from employees (Main Table) using ID
            log("Deleting from employees...");
            await db.query("DELETE FROM employees WHERE employee_id = $1", [id]);

            // COMMIT
            await db.query('COMMIT');
            log("Transaction COMMIT");

            const io = req.app.get("io");
            if (io) io.emit("dashboard-update", { type: "employee_deleted" });

            res.json({ message: "Employee and all related data deleted successfully" });

        } catch (txErr) {
            log(`Transaction Error (ROLLBACK): ${txErr.message}`);
            log(txErr.stack);
            await db.query('ROLLBACK');
            throw txErr;
        }

    } catch (err) {
        log(`Delete Employee Error: ${err.message}`);
        console.error("Delete Employee Error:", err);
        // Check for FK violation
        if (err.code === '23503') {
            return res.status(400).json({
                message: "Cannot delete employee: Associated records exist (e.g. logs, tasks).",
                details: err.detail
            });
        }
        res.status(500).json({ message: `Server error during deletion: ${err.message}` });
    }
};

// ================= CREATE ADMIN =================
export const createAdmin = async (req, res) => {
    try {
        const { name, email, password } = req.body;
        const { company_name } = req.user;

        if (!name || !email || !password || !company_name)
            return res.status(400).json({ message: "All fields are required (Company Name from auth)" });

        // ─── PLAN LIMIT CHECK (admins) ────────────────────────────────────────
        try {
            const limitRes = await db.query(
                `SELECT max_admins, plan_status FROM admins
                 WHERE company_name = $1 AND max_admins IS NOT NULL
                 ORDER BY created_at ASC LIMIT 1`,
                [company_name]
            );
            if (limitRes.rows.length > 0) {
                const { max_admins, plan_status } = limitRes.rows[0];
                if (plan_status === 'ACTIVE' && max_admins !== null) {
                    const countRes = await db.query(
                        `SELECT COUNT(*) as cnt FROM admins WHERE company_name = $1`,
                        [company_name]
                    );
                    const currentCount = parseInt(countRes.rows[0].cnt, 10);
                    if (currentCount >= max_admins) {
                        return res.status(403).json({
                            message: `Admin limit reached (${max_admins}). Please upgrade your plan.`,
                            limit_reached: true,
                            type: 'admin'
                        });
                    }
                }
            }
        } catch (limitErr) {
            console.error('Admin limit check error (non-fatal):', limitErr.message);
        }
        // ──────────────────────────────────────────────────────────────────────

        const hashed = await bcrypt.hash(password, 10);

        const sql =
            "INSERT INTO admins (name, email, password, company_name) VALUES ($1, $2, $3, $4) RETURNING id;";

        const result = await db.query(sql, [name, email, hashed, company_name]);

        // -----------------------------
        // SEND WELCOME EMAIL
        // -----------------------------
        try {
            console.log(`📩 Sending Welcome Email to New Admin: ${email}`);
            const emailSubject = `🎉 Welcome to ${company_name} - Admin Access`;

            const emailHtml = `
                <div style="font-family: Arial, sans-serif; color: #333; line-height: 1.6;">
                    <h2 style="color: #4F46E5;">🎉 Welcome to ${company_name}!</h2>
                    <p>Hi <b>${name}</b> 👋,</p>
                    <p>You are now officially an <b>Admin</b> at 🏢 <b>${company_name}</b>.</p>
                    
                    <div style="background: #f4f4f4; padding: 15px; border-radius: 8px; border: 1px solid #ddd; margin: 20px 0;">
                        <h3 style="margin-top:0;">🔐 Login Credentials:</h3>
                        <p>📧 <b>Admin Email:</b> ${email}</p>
                        
                    </div>

                    <p>Please keep your credentials secure.</p>
                    <p>You can now access the Admin Panel and manage your organization.</p>
                    
                    <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #666;">— ${company_name} Team 🤝</p>
                </div>
            `;

            const emailText = `
🎉 Welcome to ${company_name}!

Hi ${name} 👋,
You are now officially an Admin.

Login Details:
Email: ${email}


Please keep your credentials secure.
— ${company_name} Team
            `;

            await sendMail(email, emailSubject, emailHtml, emailText);
            console.log(`✅ Welcome email sent to Admin: ${email}`);

        } catch (emailErr) {
            console.error("❌ Failed to send Welcome Email to Admin:", emailErr);
            // Do not fail the request
        }

        // Real-time Update
        const io = req.app.get("io");
        if (io) io.emit("dashboard-update", { type: "admin_created" });

        return res.json({
            message: "Admin created successfully",
            adminId: result.rows[0].id,
        });

    } catch (err) {
        console.log(err);

        if (err.code === "23505") {
            return res.status(400).json({ message: "Admin already exists" });
        }

        return res.status(500).json({ message: "Database error" });
    }
};

// ================= GET ALL ADMINS =================
export const getAllAdmins = async (req, res) => {
    try {
        const { company_name } = req.user;

        if (!company_name) {
            return res.status(400).json({ message: "Company Name missing in user token" });
        }

        const result = await db.query(`
            SELECT 
                a.id, 
                a.name, 
                a.email, 
                a.created_at, 
                a.company_name,
                COALESCE(ep.photo, ap.photo) as photo
            FROM admins a
            LEFT JOIN employee_profiles ep ON LOWER(a.email) = LOWER(ep.email)
            LEFT JOIN admin_profiles ap ON LOWER(a.email) = LOWER(ap.email)
            WHERE a.company_name = $1
            ORDER BY a.created_at DESC
        `, [company_name]);
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
    }
};

// ================= UPDATE ADMIN =================
export const updateAdmin = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, email, password, company_name } = req.body;

        let sql, values;

        if (password) {
            const hashed = await bcrypt.hash(password, 10);
            sql = "UPDATE admins SET name = $1, email = $2, password = $3, company_name = $4 WHERE id = $5";
            values = [name, email, hashed, company_name, id];
        } else {
            sql = "UPDATE admins SET name = $1, email = $2, company_name = $3 WHERE id = $4";
            values = [name, email, company_name, id];
        }

        await db.query(sql, values);

        const io = req.app.get("io");
        if (io) io.emit("dashboard-update", { type: "admin_updated" });

        res.json({ message: "Admin updated successfully" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
    }
};

// ================= DELETE ADMIN =================
export const deleteAdmin = async (req, res) => {
    try {
        const { id } = req.params;
        await db.query("DELETE FROM admins WHERE id = $1", [id]);

        const io = req.app.get("io");
        if (io) io.emit("dashboard-update", { type: "admin_deleted" });

        res.json({ message: "Admin deleted successfully" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
    }
};

// ================= DASHBOARD STATS =================
export const getDashboardStats = async (req, res) => {
    console.log("Fetching Dashboard Stats...");
    const { company_name } = req.user;

    const response = {
        attendance: { present: [], absentees: [], total: 0 },
        tasks: { total: 0, today: 0, pending: 0, completed: 0 },
        projects: { total: 0, in_progress: 0, completed: 0 },
        recentAnnouncements: [],
        upcomingMeetings: [],
        recentEod: [],
        recentMessages: []
    };

    if (!company_name) {
        console.warn("Company Name missing in token for stats fetch");
        return res.json(response); // Return empty if no company context
    }

    try {
        // 1. ATTENDANCE (Filter by Company)
        try {
            const allEmpRes = await db.query(`
                SELECT e.employee_id, e.employee_name as name, COALESCE(ep.photo, ap.photo) as photo 
                FROM employees e
                LEFT JOIN employee_profiles ep ON LOWER(e.email) = LOWER(ep.email)
                LEFT JOIN admin_profiles ap ON LOWER(e.email) = LOWER(ap.email)
                WHERE e.company_name = $1
            `, [company_name]);
            const allEmployees = allEmpRes.rows;
            response.attendance.total = allEmployees.length;

            const logsRes = await db.query(`
                SELECT t.employee_id, t.employee_name as name, t.login_time, t.logout_time, t.status, t.total_hours, COALESCE(ep.photo, ap.photo) as photo
                FROM time_logs t
                JOIN employees e ON t.employee_id = e.employee_id
                LEFT JOIN employee_profiles ep ON LOWER(e.email) = LOWER(ep.email)
                LEFT JOIN admin_profiles ap ON LOWER(e.email) = LOWER(ap.email)
                WHERE t.login_time::date = CURRENT_DATE
                AND e.company_name = $1
            `, [company_name]);
            const todayLogs = logsRes.rows;

            const presentIds = new Set();
            const presentList = [];

            todayLogs.forEach(log => {
                const isLeave = ["Leave", "Absent"].includes(log.status);
                // Present Condition: NOT Leave/Absent (If they clocked in, they are not absent today)
                const isPresent = !isLeave;

                if (isPresent) {
                    presentIds.add(log.employee_id);
                    let status = "Working";
                    if (log.logout_time) status = "Checked Out";

                    const existing = presentList.find(p => p.employee_id === log.employee_id);
                    if (existing) {
                        if (!log.logout_time) existing.status = "Working";
                    } else {
                        presentList.push({
                            employee_id: log.employee_id,
                            name: log.name,
                            photo: log.photo,
                            status: status
                        });
                    }
                }
            });

            const absenteesList = allEmployees
                .filter(e => !presentIds.has(e.employee_id))
                .map(e => ({ name: e.name, photo: e.photo, reason: "Absent" }));

            response.attendance.present = presentList;
            response.attendance.absentees = absenteesList;
        } catch (e) {
            console.error("Attendance Query Error:", e);
        }

        // 2. TASKS (Tasks assigned to employees of this company)
        try {
            const taskStatsRes = await db.query(`
                SELECT 
                  COUNT(*) as total,
                  COUNT(CASE WHEN t.created_at::date = CURRENT_DATE THEN 1 END) as today,
                  COUNT(CASE WHEN t.status = 'Pending' THEN 1 END) as pending,
                  COUNT(CASE WHEN t.status = 'Completed' THEN 1 END) as completed
                FROM tasks t
                JOIN employees e ON t.employee_email = e.email
                WHERE e.company_name = $1
            `, [company_name]);
            const taskStats = taskStatsRes.rows[0];
            response.tasks = {
                total: parseInt(taskStats.total || 0),
                today: parseInt(taskStats.today || 0),
                pending: parseInt(taskStats.pending || 0),
                completed: parseInt(taskStats.completed || 0)
            };
        } catch (e) {
            console.error("Tasks Query Error:", e);
        }

        // 3. PROJECTS (Created by Admin/Employee of this company)
        try {
            const projectStatsRes = await db.query(`
                SELECT 
                  COUNT(*) as total,
                  COUNT(CASE WHEN status = 'In Progress' THEN 1 END) as in_progress,
                  COUNT(CASE WHEN status = 'Completed' THEN 1 END) as completed
                FROM projects
                WHERE created_by IN (
                    SELECT email FROM admins WHERE company_name = $1
                    UNION
                    SELECT email FROM employees WHERE company_name = $1
                )
            `, [company_name]);
            const projectStats = projectStatsRes.rows[0];
            response.projects = {
                total: parseInt(projectStats.total || 0),
                in_progress: parseInt(projectStats.in_progress || 0),
                completed: parseInt(projectStats.completed || 0)
            };
        } catch (e) {
            console.error("Projects Query Error:", e.message);
        }

        // 4. RECENT ITEMS
        try {
            const announcementsRes = await db.query(`
                SELECT title, message, created_at as date 
                FROM notifications 
                WHERE type='announcement' 
                AND created_by IN (
                    SELECT email FROM admins WHERE company_name = $1
                    UNION
                    SELECT email FROM employees WHERE company_name = $1
                )
                ORDER BY created_at DESC LIMIT 5
            `, [company_name]);
            response.recentAnnouncements = announcementsRes.rows;
        } catch (e) {
            console.error("Announcements Query Error:", e);
        }

        try {
            const meetingsRes = await db.query(`
                SELECT DISTINCT m.id, m.title, m.meeting_time, m.created_by 
                FROM meetings m
                JOIN meeting_participants mp ON m.id = mp.meeting_id
                WHERE m.meeting_time >= NOW() 
                AND mp.employee_email IN (
                    SELECT email FROM admins WHERE company_name = $1
                    UNION
                    SELECT email FROM employees WHERE company_name = $1
                )
                ORDER BY m.meeting_time ASC 
                LIMIT 5
            `, [company_name]);
            response.upcomingMeetings = meetingsRes.rows.map(m => ({
                id: m.id,
                title: m.title,
                date: m.meeting_time,
                time: new Date(m.meeting_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                created_by: m.created_by
            }));
        } catch (e) {
            console.error("Meetings Query Error:", e);
        }

        try {
            const eodRes = await db.query(`
                SELECT er.employee_name as name, er.created_at as time 
                FROM eod_reports er
                JOIN employees e ON er.employee_email = e.email
                WHERE er.created_at::date = CURRENT_DATE
                AND e.company_name = $1
                ORDER BY er.created_at DESC LIMIT 5
            `, [company_name]);
            response.recentEod = eodRes.rows;
        } catch (e) {
            console.error("EOD Query Error:", e);
        }

        try {
            // Notifications/Messages for the logged-in user (Already scoped to user, but double check)
            const myEmail = req.user ? req.user.email : "";
            // Keep existing query as it filters by 'employee_email' which is specific to the user
            const messagesRes = await db.query(`
                SELECT title, message, created_at, created_by_name as sender_name, project_id, chat_id, chat_type, redirect_url
                FROM notification_targets 
                WHERE employee_email = $1 
                  AND notification_type NOT IN ('announcement', 'meeting')
                ORDER BY created_at DESC LIMIT 5
            `, [myEmail]);

            response.recentMessages = messagesRes.rows;
        } catch (e) {
            console.error("Messages Query Error:", e);
        }

        res.json(response);

    } catch (err) {
        console.error("Dashboard Stats General Error:", err);
        res.status(500).json({ message: "Server error fetching dashboard stats" });
    }
};
