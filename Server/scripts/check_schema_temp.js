
import pool from '../config/pgPool.js';

async function checkSchema() {
    try {
        const res = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'notifications';
    `);
        console.log("Notifications Table Columns:", res.rows);

        const res2 = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'notification_targets';
    `);
        console.log("Notification Targets Table Columns:", res2.rows);

        pool.end();
    } catch (err) {
        console.error(err);
    }
}

checkSchema();
