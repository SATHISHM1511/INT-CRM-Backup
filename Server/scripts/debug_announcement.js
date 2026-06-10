
import pool from "../config/pgPool.js";

async function debug() {
    try {
        console.log("=== NOTIFICATIONS (Last 5) ===");
        const nRes = await pool.query("SELECT id, title, audience_type, created_at FROM notifications ORDER BY created_at DESC LIMIT 5");
        console.table(nRes.rows);

        if (nRes.rows.length === 0) {
            console.log("No notifications found.");
            process.exit();
        }

        const ids = nRes.rows.map(r => r.id);
        console.log("\n=== NOTIFICATION TARGETS ===");
        const tRes = await pool.query(`
        SELECT notification_id, employee_id, employee_name 
        FROM notification_targets 
        WHERE notification_id = ANY($1)
    `, [ids]);
        console.table(tRes.rows);

        process.exit();
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

debug();
