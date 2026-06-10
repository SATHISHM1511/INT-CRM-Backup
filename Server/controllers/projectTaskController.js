
import pool from "../config/pgPool.js";
import { createNotification } from "../utils/notificationHelper.js";

// ADD TASK
export const addProjectTask = async (req, res) => {
    try {
        const { projectId } = req.params;
        const { task_name, assigned_employee_id } = req.body;
        const { company_name, name: created_by_name, email: created_by_email, id: userId, role } = req.user;

        if (!task_name || !assigned_employee_id) {
            return res.status(400).json({ error: "Task name and assignee are required" });
        }

        // Verify Project Belongs to Company
        const projCheck = await pool.query(
            `SELECT id, title FROM projects 
       WHERE id = $1 AND id IN (
         SELECT p.id FROM projects p
         LEFT JOIN project_members pm ON p.id = pm.project_id
         WHERE (p.created_by IN (SELECT email FROM admins WHERE company_name=$2) OR pm.employee_email IN (SELECT email FROM employees WHERE company_name=$2))
       ) 
       LIMIT 1`,
            [projectId, company_name]
        );

        if (projCheck.rowCount === 0) {
            return res.status(403).json({ error: "Project not found or company mismatch" });
        }

        const projectTitle = projCheck.rows[0].title;

        // Insert Task
        const result = await pool.query(
            `INSERT INTO project_tasks (project_id, assigned_employee_id, task_name, status, company_name, created_at)
       VALUES ($1, $2, $3, 'Pending', $4, NOW())
       RETURNING *`,
            [projectId, assigned_employee_id, task_name, company_name]
        );

        const newTask = result.rows[0];

        // Notification
        let taskWithDetails = newTask;
        try {
            // Get assignee email & photo
            const empRes = await pool.query(`
                SELECT e.email, e.employee_name, ep.photo 
                FROM employees e
                LEFT JOIN employee_profiles ep ON LOWER(e.email) = LOWER(ep.email)
                WHERE e.employee_id = $1
            `, [assigned_employee_id]);

            if (empRes.rowCount > 0) {
                const assignee = empRes.rows[0];
                const io = req.app.get("io");

                await createNotification({
                    title: "New Project Task",
                    message: `You have been assigned a new task in ${projectTitle}: "${task_name}"`,
                    type: 'project',
                    user: { email: assignee.email, name: assignee.employee_name, id: assigned_employee_id },
                    created_by_name,
                    created_by_email,
                    io,
                    projectId,
                    redirectUrl: `/employee/projects/${projectId}`
                });

                // Emit socket update (with assigned_name so frontend renders correctly immediately)
                taskWithDetails = {
                    ...newTask,
                    assigned_name: assignee.employee_name,
                    assigned_email: assignee.email,
                    assigned_photo: assignee.photo
                };
                if (io) io.emit("dashboard-update", { type: "task_added", projectId, task: taskWithDetails });
            }
        } catch (e) {
            console.error("Notif Error for Task:", e);
        }

        res.json(taskWithDetails);

    } catch (err) {
        console.error("AddTask Error:", err);
        res.status(500).json({ error: "Failed to add task" });
    }
};

// GET TASKS (For a specific project)
export const getProjectTasks = async (req, res) => {
    try {
        const { projectId } = req.params;
        const { company_name } = req.user;

        const result = await pool.query(
            `SELECT pt.*, e.employee_name as assigned_name, e.email as assigned_email, ep.photo as assigned_photo
       FROM project_tasks pt
       LEFT JOIN employees e ON pt.assigned_employee_id = e.employee_id
       LEFT JOIN employee_profiles ep ON LOWER(e.email) = LOWER(ep.email)
       WHERE pt.project_id = $1 AND pt.company_name = $2
       ORDER BY pt.created_at ASC`,
            [projectId, company_name]
        );

        res.json(result.rows);

    } catch (err) {
        console.error("GetTasks Error:", err);
        res.status(500).json({ error: "Failed to fetch tasks" });
    }
};

// UPDATE TASK (Status, Details, etc.)
export const updateProjectTask = async (req, res) => {
    try {
        const { taskId } = req.params;
        const { status, add_update, task_name, assigned_employee_id } = req.body;
        // Normalize User Info
        const { company_name, id: userId, role, email } = req.user;
        const isAdmin = role === 'admin';
        // For employees, req.user.id IS the employee_id (from authController)
        const actorId = userId;
        const actorRole = isAdmin ? 'admin' : 'employee';

        // 1. Find Task & Verify Company
        const tRes = await pool.query(`SELECT * FROM project_tasks WHERE id=$1 AND company_name=$2`, [taskId, company_name]);
        if (tRes.rowCount === 0) return res.status(404).json({ error: "Task not found" });
        const task = tRes.rows[0];

        // 2. Fetch Project (for TL check)
        const pRes = await pool.query(`SELECT team_leader_id, team_leader_email FROM projects WHERE id=$1`, [task.project_id]);
        const project = pRes.rows[0];

        const isTeamLead = project && (
            (project.team_leader_id && String(project.team_leader_id) === String(actorId) && actorRole === 'employee') ||
            (project.team_leader_email && project.team_leader_email === email)
        );
        const canManage = isAdmin || isTeamLead;
        const isAssignee = String(task.assigned_employee_id) === String(actorId) && actorRole === 'employee';

        // 3. Logic Branching
        let updated = false;

        // --- STATUS UPDATE (Mark Done / Undo) ---
        if (status) {
            if (status === 'Completed') {
                // PERMISSION: Admin, TL, or Assignee
                if (!canManage && !isAssignee) {
                    return res.status(403).json({ error: "You are not authorized to mark this task as done." });
                }

                await pool.query(
                    `UPDATE project_tasks 
                     SET status='Completed', 
                         completed_by=$1, 
                         completed_by_role=$2, 
                         completed_at=NOW(), 
                         previous_status=$3 
                     WHERE id=$4`,
                    [actorId, actorRole, task.status, taskId]
                );
                updated = true;

            } else if (status === 'Pending' || status === 'In Progress') {
                // UNDO LOGIC
                // PERMISSION: Admin/TL always; Assignee only if they marked it.
                if (canManage) {
                    // Allowed
                } else {
                    // Strict Undo Logic for Members
                    const markerId = task.completed_by;
                    const markerRole = task.completed_by_role;

                    // If unknown marker (legacy), allow assignee if they are the assignee?
                    // Safe approach: Only allow if explicitly matched.
                    // If no marker data, deny? Or allow if Assignee? User said "Project Member... Can Undo ONLY if markedDoneBy === loggedInUserId".
                    // If markerId is null, Member cannot Undo? That seems strict but safe.
                    // Let's assume if null, treat as un-owned, so maybe Member can undo if they are assignee? 
                    // No, stick to "ONLY IF". If null, they can't match it.

                    if (!markerId || String(markerId) !== String(actorId) || markerRole !== actorRole) {
                        return res.status(403).json({ error: "You can only undo tasks that YOU marked as completed." });
                    }
                }

                // Apply Undo
                const targetStatus = task.previous_status || 'Pending'; // Default to Pending if null

                await pool.query(
                    `UPDATE project_tasks 
                     SET status=$1, 
                         completed_by=NULL, 
                         completed_by_role=NULL, 
                         completed_at=NULL, 
                         previous_status=NULL 
                     WHERE id=$2`,
                    [targetStatus, taskId]
                );
                updated = true;
            }
        }

        // --- DAILY UPDATE ---
        if (add_update) {
            if (!canManage && !isAssignee) return res.status(403).json({ error: "Not authorized" });
            // Count handled centrally below based on date
            // just mark updated
            updated = true;
            updated = true;
        }

        // --- DETAILS UPDATE (Name, Assignee) ---
        if (task_name || assigned_employee_id) {
            if (!canManage) return res.status(403).json({ error: "Only Team Leads or Admins can edit task details." });

            await pool.query(
                `UPDATE project_tasks 
                 SET task_name = COALESCE($1, task_name), 
                     assigned_employee_id = COALESCE($2, assigned_employee_id) 
                 WHERE id=$3`,
                [task_name, assigned_employee_id, taskId]
            );
            updated = true;
        }

        if (updated) {
            // Update timestamp and potentially increment daily_updates_count
            // Check if we need to increment based on DATE difference
            const lastUpdate = task.updated_at ? new Date(task.updated_at) : new Date(task.created_at);
            const now = new Date();

            // Check if status changed
            const isCompletion = status === 'Completed' && task.status !== 'Completed';
            const isUndo = (status === 'Pending' || status === 'In Progress') && task.status === 'Completed';

            // Check day difference (only if typical update)
            const isDifferentDay = lastUpdate.getDate() !== now.getDate() ||
                lastUpdate.getMonth() !== now.getMonth() ||
                lastUpdate.getFullYear() !== now.getFullYear();

            let increment = 0;

            if (isCompletion) {
                increment = 1;
            } else if (isUndo) {
                increment = -1;
            } else if (add_update) {
                increment = 1;
            } else if (isDifferentDay && (task_name || assigned_employee_id)) {
                // Only increment for details change if new day, but status change takes priority above
                increment = 1;
            }

            // Apply update to DB (timestamp + count)
            await pool.query(
                `UPDATE project_tasks 
                    SET updated_at=NOW(), 
                        daily_updates_count = GREATEST(COALESCE(daily_updates_count, 0) + $1, 0) 
                    WHERE id=$2`,
                [increment, taskId]
            );

            // Fetch updated
            const finalRes = await pool.query(
                `SELECT pt.*, e.employee_name as assigned_name, e.email as assigned_email, ep.photo as assigned_photo
                 FROM project_tasks pt
                 LEFT JOIN employees e ON pt.assigned_employee_id = e.employee_id
                 LEFT JOIN employee_profiles ep ON LOWER(e.email) = LOWER(ep.email)
                 WHERE pt.id = $1`,
                [taskId]
            );
            const finalTask = finalRes.rows[0];

            const io = req.app.get("io");
            if (io) io.emit("dashboard-update", { type: "task_updated", projectId: task.project_id, taskId, task: finalTask });

            return res.json({ message: "Task updated", task: finalTask });
        } else {
            return res.json({ message: "No changes made" });
        }

    } catch (err) {
        console.error("UpdateTask Error:", err);
        res.status(500).json({ error: "Failed to update task" });
    }
};

// Alias for route compatibility if needed, using the new function
export const updateTaskStatus = updateProjectTask;

// DELETE TASK (Admin and Team Lead Only)
export const deleteProjectTask = async (req, res) => {
    try {
        const { taskId } = req.params;
        const { company_name, role, id: userId, email } = req.user;
        const isAdmin = role === 'admin';

        // 1. Fetch task and verify company
        const taskRes = await pool.query(
            `SELECT pt.*, p.team_leader_id, p.team_leader_email 
             FROM project_tasks pt
             JOIN projects p ON pt.project_id = p.id
             WHERE pt.id=$1 AND pt.company_name=$2`,
            [taskId, company_name]
        );

        if (taskRes.rowCount === 0) {
            return res.status(404).json({ error: "Task not found" });
        }

        const task = taskRes.rows[0];
        const project = taskRes.rows[0];

        // 2. Check if user is Team Lead
        const isTeamLead = project && (
            (project.team_leader_id && String(project.team_leader_id) === String(userId) && role === 'employee') ||
            (project.team_leader_email && project.team_leader_email === email)
        );

        // 3. Permission Check: Only Admin or Team Lead can delete
        if (!isAdmin && !isTeamLead) {
            return res.status(403).json({ error: "Only Admin or Team Lead can delete tasks" });
        }

        // 4. Delete the task
        const result = await pool.query(
            `DELETE FROM project_tasks WHERE id=$1 AND company_name=$2 RETURNING project_id`,
            [taskId, company_name]
        );

        if (result.rowCount > 0) {
            const io = req.app.get("io");
            if (io) io.emit("dashboard-update", { type: "task_deleted", projectId: result.rows[0].project_id, taskId });
            res.json({ message: "Task deleted successfully" });
        } else {
            res.status(404).json({ error: "Task not found" });
        }
    } catch (err) {
        console.error("DeleteTask Error:", err);
        res.status(500).json({ error: "Failed to delete task" });
    }
}
