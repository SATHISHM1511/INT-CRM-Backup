
import pool from "./config/pgPool.js";

async function testAdminQuery() {
    console.log("--- ADMIN QUERY ---");
    const query = `
        SELECT
            n.id AS notification_id,
            'announcement' AS type,
            n.title,
            n.message AS description,
            n.message,
            false AS is_read,
            n.created_at AS timestamp,
            n.created_at,
            n.project_id,
            n.created_by_name AS sender,
            n.created_by_name,
            n.redirect_url,
            n.priority,
            n.audience_type,
            NULL::json as audience_users,
            CASE
                WHEN n.audience_type = 'private'
                THEN COALESCE(t.user_count, 0)
                ELSE NULL
            END AS target_count
        FROM notifications n
        LEFT JOIN (
            SELECT
                notification_id,
                COUNT(*) AS user_count
            FROM notification_targets
            WHERE notification_type = 'announcement'
            GROUP BY notification_id
        ) t ON t.notification_id = n.id
        WHERE n.type = 'announcement'

        UNION ALL

        SELECT
            nt.notification_id AS notification_id,
            nt.notification_type,
            nt.title,
            nt.message AS description,
            nt.message,
            nt.is_read,
            nt.created_at AS timestamp,
            nt.created_at,
            NULL AS project_id,
            COALESCE(nt.sender_name, nt.created_by_name) AS sender,
            nt.sender_name AS created_by_name,
            nt.redirect_url,
            'general' AS priority,
            'private' AS audience_type,
            NULL::json as audience_users,
            0 AS target_count
        FROM notification_targets nt
        WHERE nt.notification_type != 'announcement'

        ORDER BY timestamp DESC
        LIMIT 5
      `;
    try {
        const { rows } = await pool.query(query);
        console.log(JSON.stringify(rows, null, 2));
    } catch (err) {
        console.error(err);
    }
}

async function testEmployeeQuery(userId) {
    console.log("\n--- EMPLOYEE QUERY (User ID: " + userId + ") ---");
    const query = `
        -- 1. PUBLIC ANNOUNCEMENTS
        SELECT
            n.id AS notification_id,
            n.type,
            n.title,
            n.message AS description,
            n.message,
            false AS is_read,
            n.created_at AS timestamp,
            n.created_at,
            n.project_id,
            n.created_by_name AS sender,
            n.created_by_name,
            n.redirect_url,
            n.priority,
            n.audience_type,
            'public' as visibility
        FROM notifications n
        WHERE n.audience_type = 'all' AND n.type = 'announcement'

        UNION ALL

        -- 2. TARGETED (Private Announcements + Tasks + Others)
        SELECT
            nt.notification_id,
            nt.notification_type AS type,
            nt.title,
            nt.message AS description,
            nt.message,
            nt.is_read,
            nt.created_at AS timestamp,
            nt.created_at,
            nt.project_id,
            COALESCE(nt.sender_name, nt.created_by_name) AS sender,
            nt.sender_name AS created_by_name,
            nt.redirect_url,
            'general' AS priority, -- Default for targets if not joined
            'private' AS audience_type,
            'private' as visibility
        FROM notification_targets nt
        WHERE nt.employee_id = $1 -- Strictly my notifications

        ORDER BY timestamp DESC
        LIMIT 5
      `;
    try {
        const { rows } = await pool.query(query, [userId]);
        console.log(JSON.stringify(rows, null, 2));
    } catch (err) {
        console.error(err);
    }
}

async function run() {
    await testAdminQuery();
    await testEmployeeQuery(1);
    pool.end();
}

run();
