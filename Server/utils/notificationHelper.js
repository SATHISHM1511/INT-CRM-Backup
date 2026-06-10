import pool from "../config/pgPool.js";

/**
 * Create a notification in DB and emit via Socket.IO
 * 
 * @param {Object} params
 * @param {string} params.title
 * @param {string} params.message
 * @param {string} params.type - e.g. 'project', 'task', 'login'
 * @param {Object} params.user - { id, email, name } (Target user)
 * @param {string} params.created_by_name - Name of actor
 * @param {Object} params.io - Socket.IO instance
 * @param {string|number} [params.projectId] - Related Project ID
 * @param {string} [params.redirectUrl] - URL to redirect on click
 */
export const createNotification = async ({
    title,
    message,
    type,
    user,
    created_by_name,
    created_by_email, // New Param
    io,
    projectId = null,
    redirectUrl = null
}) => {
    try {
        // 1. Insert into notifications (Global Record)
        // We store 'type' here as well for easier filtering
        const notifQ = await pool.query(
            `INSERT INTO notifications(type, title, message, created_by, created_at, project_id, redirect_url)
       VALUES($1, $2, $3, $4, NOW(), $5, $6)
       RETURNING id, created_at`,
            [type, title, message, created_by_email || created_by_name, projectId, redirectUrl] // Use email if avail, fallback to name
        );
        const notifData = notifQ.rows[0];

        // 2. Insert into notification_targets (Recipient Specific)
        await pool.query(
            `INSERT INTO notification_targets
       (notification_id, employee_email, employee_name, employee_id, is_read, notification_type, title, message, created_by_name, project_id, redirect_url)
       VALUES($1, $2, $3, $4, false, $5, $6, $7, $8, $9, $10)`,
            [
                notifData.id,
                user.email,
                user.name,
                user.id || user.employee_id, // Handle both id formats
                type,
                title,
                message,
                created_by_name,
                projectId,
                redirectUrl
            ]
        );

        // 3. Real-time Emit
        if (io) {
            const payload = {
                id: notifData.id,
                title,
                message,
                created_by_name,
                created_at: notifData.created_at,
                type,
                projectId,
                redirect_url: redirectUrl,
                is_read: false
            };

            // Emit to email room
            if (user.email) io.to(`emp_${user.email}`).emit("message:new", payload);
            // Emit to id room
            if (user.id || user.employee_id) io.to(`emp_${user.id || user.employee_id}`).emit("message:new", payload);
        }

        return notifData;
    } catch (e) {
        console.error("Notification Helper Error:", e);
    }
};
