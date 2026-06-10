
import pool from './config/pgPool.js';

async function migrate() {
    try {
        console.log("Adding tracking columns to project_tasks...");
        await pool.query(`
            ALTER TABLE project_tasks 
            ADD COLUMN IF NOT EXISTS completed_by INTEGER,
            ADD COLUMN IF NOT EXISTS completed_by_role VARCHAR(50),
            ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP,
            ADD COLUMN IF NOT EXISTS previous_status VARCHAR(50) DEFAULT 'Pending';
        `);
        console.log("Migration successful!");
        process.exit(0);
    } catch (err) {
        console.error("Migration failed:", err);
        process.exit(1);
    }
}

migrate();
