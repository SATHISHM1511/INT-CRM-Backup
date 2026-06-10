
import pool from '../config/pgPool.js';

async function migrateName() {
    const client = await pool.connect();
    try {
        await client.query(`
      ALTER TABLE notifications 
      ADD COLUMN IF NOT EXISTS created_by_name VARCHAR(255);
    `);
        console.log("Added created_by_name to notifications.");
    } catch (err) {
        console.error("Migration failed:", err);
    } finally {
        client.release();
        pool.end();
    }
}

migrateName();
