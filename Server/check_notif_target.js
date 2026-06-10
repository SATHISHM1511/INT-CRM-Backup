
import pool from "./config/pgPool.js";

async function check() {
    try {
        const res = await pool.query(`
      SELECT id, notification_type, title, message, created_by_name, sender_name, employee_id, employee_email
      FROM notification_targets 
      ORDER BY created_at DESC 
      LIMIT 5
    `);

        console.log(JSON.stringify(res.rows, null, 2));

    } catch (err) {
        console.error(err);
    } finally {
        pool.end();
    }
}

check();
