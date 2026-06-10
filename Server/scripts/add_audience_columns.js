
import pool from '../config/pgPool.js';

async function migrate() {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // 1. Ensure audience_type exists in notifications
        await client.query(`
      ALTER TABLE notifications 
      ADD COLUMN IF NOT EXISTS audience_type VARCHAR(50) DEFAULT 'all';
    `);

        // 2. Ensure notification_targets has necessary columns
        // We stick to existing 'employee_id' as receiver_id to minimize breakage, 
        // but ensure it exists.
        // Also check for sender_id if we want to be strict, but created_by (email) or name exists.
        // User requested: sender_id, created_by_name, receiver_id, employee_name.

        // Check if sender_id exists, if not add it
        await client.query(`
      ALTER TABLE notification_targets 
      ADD COLUMN IF NOT EXISTS sender_id INTEGER,
      ADD COLUMN IF NOT EXISTS sender_name VARCHAR(255);
    `);

        // 'receiver_id' logic: usage of employee_id is standard here.
        // 'employee_name' is standard here.

        await client.query('COMMIT');
        console.log("Migration completed successfully.");
    } catch (err) {
        await client.query('ROLLBACK');
        console.error("Migration failed:", err);
    } finally {
        client.release();
        pool.end();
    }
}

migrate();
