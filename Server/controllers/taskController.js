import pool from "../config/pgPool.js";
import { createNotification } from "../utils/notificationHelper.js";
import { notifyUser, notifyCompanyAdmins } from "./moduleStatusController.js";


/**
 * POST /api/tasks/create
 */
export const createTask = async (req, res) => {
    try {
        console.log("Create Task Payload:", req.body);
        console.log("User Context:", req.user);

        const { title, description, deadline, assigned_to, status, is_priority } = req.body;

        const { company_name } = req.user || {};
        if (!company_name) {
            console.error("❌ Missing company_name in user token");
            // Check if we can proceed without company_name for some cases? No, strict isolation.
            return res.status(400).json({ error: "Company Name missing in user token" });
        }

        // Validate Priority Task Requirements
        if (is_priority) {
            if (!Array.isArray(assigned_to) || assigned_to.length === 0) {
                console.error("❌ Priority task missing assigned employees");
                return res.status(400).json({ error: "Priority tasks must have at least one assigned employee." });
            }
        }

        // VALIDATE COMPANY ISOLATION
        let assigneeDetails = [];
        if (Array.isArray(assigned_to) && assigned_to.length > 0) {
            const validationQ = await pool.query(`SELECT email, employee_name, employee_id FROM employees WHERE company_name = $1 AND email = ANY($2)`, [company_name, assigned_to]);
            const validEmails = validationQ.rows.map(r => r.email);

            // Log matching
            console.log(`Found ${validEmails.length} valid employees out of ${assigned_to.length} requested.`);

            if (validEmails.length !== assigned_to.length) {
                console.warn("⚠️ cross-company assignment blocked or invalid email");
                return res.status(403).json({ error: "Cannot assign task to employees from other companies or invalid email" });
            }
            assigneeDetails = validationQ.rows;
        }

        const createdByEmail = req.user ? req.user.email : "admin";

        // Get creator name
        let createdByName = null;

        const empQ = await pool.query(
            `SELECT employee_name FROM employees WHERE email=$1 LIMIT 1`,
            [createdByEmail]
        );

        if (empQ.rows.length > 0) {
            createdByName = empQ.rows[0].employee_name;
        } else {
            const adminQ = await pool.query(
                `SELECT name FROM admins WHERE email=$1 LIMIT 1`,
                [createdByEmail]
            );

            createdByName = adminQ.rows[0]?.name || null;
        }

        const assignedBy = createdByEmail;
        const assignedToJSON = JSON.stringify(assigneeDetails);

        // INSERT TASK with employee info
        const taskRes = await pool.query(
            `
      INSERT INTO tasks (
        title, 
        description, 
        deadline, 
        status, 
        employee_name, 
        employee_email,
        assigned_by, 
        created_by_name, 
        created_at,
        is_priority,
        assigned_to
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), $9, $10)
      RETURNING *
      `,
            [
                title,
                description || null,
                deadline,
                status ? status : 'Pending',
                createdByName,           // employee_name
                createdByEmail,          // employee_email
                assignedBy,              // assigned_by
                createdByName,           // created_by_name
                is_priority || false,
                assignedToJSON
            ]
        );

        const task = taskRes.rows[0];
        console.log("✅ Task created successfully:", { id: task.id, title: task.title, status: task.status, is_priority: task.is_priority });

        const io = req.app.get("io");

        // Insert task_assignees
        for (const emp of assigneeDetails) {
            await pool.query(
                `
        INSERT INTO task_assignees (task_id, employee_email, employee_name, employee_id)
        VALUES ($1,$2,$3,$4)
        `,
                [task.id, emp.email, emp.employee_name, emp.employee_id]
            );

            // Socket push
            if (io) {
                // Priority Notification
                if (is_priority) {
                    io.to(`emp_email_${emp.email}`).emit("notification", {
                        title: "PRIORITY TASK ASSIGNED",
                        message: `Critical Task Assigned: ${title}`,
                        type: "task",
                        priority: "high"
                    });
                } else {
                    io.to(`emp_email_${emp.email}`).emit("notification", {
                        title,
                        message: `New Task Assigned: ${title}`,
                        type: "task",
                    });
                }

                // Specific Real-Time Task Update
                io.to(`emp_email_${emp.email}`).emit("task:assigned", {
                    id: task.id,
                    title,
                    status: status || 'Pending',
                    date: new Date(),
                    is_priority: is_priority || false
                });

                // 3. Persist & Emit "message:new" (For Recent Messages Widget)
                await createNotification({
                    title: is_priority ? "PRIORITY TASK" : "Task Assigned",
                    message: `New Task Assigned: ${title}`,
                    type: "task",
                    user: { email: emp.email, name: emp.employee_name, id: emp.employee_id },
                    created_by_name: createdByName,
                    io,
                    redirectUrl: "/employee/tasks" // Redirects strictly to employee tasks
                });
            }

            // SIDEBAR RED DOT NOTIFICATION
            await notifyUser({ userId: emp.employee_id, role: 'employee', module: 'tasks' });
        }

        // Notify Company Admins (Sidebar Red Dot)
        await notifyCompanyAdmins(company_name, 'tasks', req.user ? req.user.id : null);


        // Update FIRST assigned employee (Legacy compatibility)
        // BUG FIX: Columns assigned_to_email, assigned_to_name, assigned_to_id DO NOT EXIST.
        // Commenting out to prevent 500 Error.
        /* 
        if (assigneeDetails.length > 0) {
            const firstEmp = assigneeDetails[0];
            await pool.query(
                `
        UPDATE tasks
        SET assigned_to_email=$1,
            assigned_to_name=$2,
            assigned_to_id=$3
        WHERE id=$4
        `,
                [
                    firstEmp.email,
                    firstEmp.employee_name,
                    firstEmp.employee_id,
                    task.id
                ]
            );
        }
        */

        // Notification for Task Submission (Visible to Creator)
        // Only if creator is NOT one of the assignees (to avoid double notif)
        if (!assigneeDetails.some(a => a.email === createdByEmail)) {
            await createNotification({
                title: "Task Created",
                message: `Task '${title}' created successfully.`,
                type: "task",
                user: { email: createdByEmail, name: createdByName, id: req.user.id || req.user.employee_id },
                created_by_name: createdByName,
                io,
                redirectUrl: req.user.role === 'admin' ? "/admin/tasks" : "/employee/tasks"
            });
        }

        // Real-time Dashboard Update
        if (io) io.emit("dashboard-update", { type: "task_created" });

        res.json({ message: "Task created", task });

    } catch (err) {
        console.error("Create Task Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};




// ========================================
// GET ALL TASKS
// ========================================
// ========================================
// GET ALL TASKS
// ========================================
export const getAllTasks = async (req, res) => {
    try {
        const { company_name, role, email } = req.user;

        if (!company_name) {
            return res.status(400).json({ error: "Company Name missing in user token" });
        }

        // Updated Query to support Admin Creators and strict Company Isolation
        // NOW WITH PROFILE PHOTOS from profile tables
        let query = `
            SELECT t.*, 
                   COALESCE(ep.photo, ap.photo) as created_by_photo,
                   COALESCE(ep.photo, ap.photo) as employee_photo
            FROM tasks t
            LEFT JOIN employees e ON t.employee_email = e.email
            LEFT JOIN admins a ON t.employee_email = a.email
            LEFT JOIN employee_profiles ep ON t.employee_email = ep.email
            LEFT JOIN admin_profiles ap ON t.employee_email = ap.email
            WHERE COALESCE(e.company_name, a.company_name) = $1
        `;
        let params = [company_name];

        // Filter for employees: Only see tasks assigned to them OR created by them
        if (role !== 'admin') {
            query += ` AND (t.employee_email = $2 OR EXISTS (
                           SELECT 1 FROM task_assignees ta
                           WHERE ta.task_id = t.id AND ta.employee_email = $2
                       ))`;
            params.push(email);
        }

        query += ` ORDER BY t.created_at DESC`;

        const { rows } = await pool.query(query, params);

        // Enrich assigned_to array with profile photos
        const enrichedTasks = await Promise.all(rows.map(async (task) => {
            if (task.assigned_to && Array.isArray(task.assigned_to)) {
                const enrichedAssignees = await Promise.all(task.assigned_to.map(async (assignee) => {
                    const photoQuery = await pool.query(
                        `SELECT photo FROM employee_profiles WHERE email = $1 LIMIT 1`,
                        [assignee.email]
                    );
                    return {
                        ...assignee,
                        photo: photoQuery.rows[0]?.photo || null,
                        profileImage: photoQuery.rows[0]?.photo || null
                    };
                }));
                return { ...task, assigned_to: enrichedAssignees };
            }
            return task;
        }));

        res.json({
            count: enrichedTasks.length,
            tasks: enrichedTasks
        });

    } catch (err) {
        console.error("Get Tasks Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};

// ========================================
// ADD COMMENT
// ========================================
export const addComment = async (req, res) => {
    try {
        const { id } = req.params;
        const { text, from } = req.body; // from: 'admin' | 'employee'

        // Determine sender
        let role = "employee";
        let senderName = "Unknown";
        let senderPhoto = null;

        if (req.user) {
            role = req.user.role;
            senderName = req.user.name || req.user.employee_name || "User";

            // Fetch sender's profile photo from profile tables
            if (role === 'admin') {
                const adminPhotoQuery = await pool.query(
                    `SELECT photo FROM admin_profiles WHERE email = $1 LIMIT 1`,
                    [req.user.email]
                );
                senderPhoto = adminPhotoQuery.rows[0]?.photo || null;
            } else {
                const empPhotoQuery = await pool.query(
                    `SELECT photo FROM employee_profiles WHERE email = $1 LIMIT 1`,
                    [req.user.email]
                );
                senderPhoto = empPhotoQuery.rows[0]?.photo || null;
            }
        }

        // If 'from' is not strictly provided, default to role
        if (!from) from = role;

        console.log(`📝 Adding comment to task ${id}:`, { text, from, senderName, senderPhoto });

        const commentData = JSON.stringify([{
            text,
            from,
            name: senderName, // Store specific sender name
            photo: senderPhoto, // Store sender's profile photo
            profileImage: senderPhoto, // Alternative field name
            timestamp: new Date()
        }]);

        console.log("🔍 Comment payload:", commentData);

        // Logic for Unread Flags
        let unreadUpdate = ", updated_at = NOW()";
        if (role === 'admin') {
            unreadUpdate += ", unread_by_employee = TRUE, unread_by_admin = FALSE";
        } else {
            unreadUpdate += ", unread_by_admin = TRUE, unread_by_employee = FALSE";
        }

        // Append comment to JSONB array AND update flags
        const result = await pool.query(
            `
      UPDATE tasks 
      SET comments = COALESCE(comments, '[]'::jsonb) || $1::jsonb
          ${unreadUpdate}
      WHERE id = $2
      RETURNING *
      `,
            [commentData, id]
        );

        console.log("✅ Comment added, rows affected:", result.rowCount);

        if (result.rows.length === 0) {
            console.log("❌ Task not found for comment update");
            return res.status(404).json({ error: "Task not found" });
        }

        // Real-time Update
        const io = req.app.get("io");
        if (io) {
            const { company_name } = req.user;
            // ─── DEBUG LOGGING ──────────────────────────────────────────────
            console.log("🔔 [SOCKET DEBUG] Preparing to emit socket events");
            console.log(`👤 User Role: ${role}, Company: ${company_name}`);
            console.log(`📄 Task ID: ${id}`);
            console.log(`🚩 New Flags -> Admin: ${result.rows[0].unread_by_admin}, Emp: ${result.rows[0].unread_by_employee}`);
            // ────────────────────────────────────────────────────────────────

            // SIDEBAR RED DOT LOGIC
            // If sender is Admin -> Notify Assignees (Employees)
            // If sender is Employee -> Notify Company Admins
            if (role === 'admin') {
                // Get task assignees
                const assigneesRes = await pool.query("SELECT employee_id FROM task_assignees WHERE task_id = $1", [id]);
                for (const row of assigneesRes.rows) {
                    await notifyUser({ userId: row.employee_id, role: 'employee', module: 'tasks' });
                }
            } else {
                // Notify Admins
                console.log(`🔔 [AddComment] Employee ${senderName} replied -> Notifying Company Admins: ${company_name}`);
                await notifyCompanyAdmins(company_name, 'tasks');
            }


            const newComment = {
                text,
                from,
                name: senderName,
                photo: senderPhoto,
                profileImage: senderPhoto,
                timestamp: new Date()
            };

            if (company_name) {
                const room = `company_${company_name}`;
                io.to(room).emit("dashboard-update", { type: "comment_added", taskId: id });
                io.to(room).emit("new-comment", { taskId: id, comment: newComment });

                // Real-time Row Blink
                const blinkPayload = {
                    taskId: id,
                    company_name: company_name,
                    unread_by_admin: result.rows[0].unread_by_admin,
                    unread_by_employee: result.rows[0].unread_by_employee
                };

                console.log(`🚀 [SOCKET EMIT] 'task_message_received' to room '${room}'`, blinkPayload);

                io.to(room).emit("task_message_received", blinkPayload);
            } else {
                console.warn("⚠️ [SOCKET WARNING] No company_name found for user, broadcasting globally (fallback)");
                // Fallback (though company_name is required in auth)
                io.emit("dashboard-update", { type: "comment_added", taskId: id });
                io.emit("new-comment", { taskId: id, comment: newComment });
            }
        }

        res.json({ message: "Comment added", task: result.rows[0] });

    } catch (err) {
        console.error("❌ Add Comment Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};

// ========================================
// MARK AS READ
// ========================================
export const markTaskAsRead = async (req, res) => {
    try {
        const { id } = req.params;
        const role = req.user.role; // 'admin' or 'employee'

        let updateQuery = "";
        if (role === 'admin') {
            updateQuery = "unread_by_admin = FALSE";
        } else {
            updateQuery = "unread_by_employee = FALSE";
        }

        const result = await pool.query(`
            UPDATE tasks 
            SET ${updateQuery}
            WHERE id = $1
            RETURNING *
        `, [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Task not found" });
        }

        res.json({ message: "Marked as read", task: result.rows[0] });

    } catch (err) {
        console.error("❌ Mark Read Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};

// ========================================
// UPDATE TASK STATUS
// ========================================
export const updateTaskStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        const { role, company_name } = req.user;

        console.log(`🔄 Updating status for task ${id} to ${status}`);

        const validStatuses = ['Pending', 'In Progress', 'Completed', 'Hold'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ error: "Invalid status value" });
        }

        const result = await pool.query(
            `UPDATE tasks SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
            [status, id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Task not found" });
        }

        const task = result.rows[0];

        // Socket Emit
        const io = req.app.get("io");
        if (io) {
            const room = company_name ? `company_${company_name}` : `emp_email_${task.employee_email}`;

            io.to(room).emit("task:status_update", {
                taskId: id,
                status: status,
                updated_at: new Date()
            });

            // Also notify specifically if needed
            io.emit("dashboard-update", { type: "task_status_updated", taskId: id });
        }

        res.json({ message: "Task status updated", task });
    } catch (err) {
        console.error("❌ Update Status Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};

// ========================================
// DELETE TASK
// ========================================
export const deleteTask = async (req, res) => {
    try {
        const { id } = req.params;
        const { email, company_name } = req.user;

        if (!company_name) {
            return res.status(400).json({ error: "Company Name missing" });
        }

        // Fetch task to check permissions
        const taskRes = await pool.query(`
            SELECT t.*, COALESCE(e.company_name, a.company_name) as task_company
            FROM tasks t
            LEFT JOIN employees e ON t.employee_email = e.email
            LEFT JOIN admins a ON t.employee_email = a.email
            WHERE t.id = $1
        `, [id]);

        if (taskRes.rows.length === 0) {
            return res.status(404).json({ error: "Task not found" });
        }

        const task = taskRes.rows[0];

        // 1. Company Isolation Check
        if (task.task_company !== company_name) {
            return res.status(403).json({ error: "Access denied: Company mismatch" });
        }

        // 2. Ownership Check (Only creator can delete)
        if (task.employee_email !== email && task.assigned_by !== email) {
            return res.status(403).json({ error: "Access denied: You can only delete tasks you created" });
        }

        // Delete from task_assignees explicitly
        await pool.query(`DELETE FROM task_assignees WHERE task_id = $1`, [id]);

        // Delete task
        await pool.query(`DELETE FROM tasks WHERE id = $1`, [id]);

        // Real-time Update
        const io = req.app.get("io");
        if (io) {
            const room = `company_${company_name}`;
            io.to(room).emit("dashboard-update", { type: "task_deleted", taskId: id });
        }

        res.json({ message: "Task deleted successfully", id });

    } catch (err) {
        console.error("❌ Delete Task Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};
