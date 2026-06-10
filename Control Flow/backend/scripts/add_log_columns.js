
const pool = require('../config/db');

async function migrate() {
    try {
        console.log("Adding company_id and admin_id columns to system_logs...");

        await pool.query(`
            ALTER TABLE system_logs
            ADD COLUMN IF NOT EXISTS company_id INTEGER REFERENCES companies(id),
            ADD COLUMN IF NOT EXISTS company_name VARCHAR(255),
            ADD COLUMN IF NOT EXISTS super_admin_id INTEGER REFERENCES super_admin(id),
            ADD COLUMN IF NOT EXISTS super_admin_name VARCHAR(255);
            
        `);

        console.log("Migration successful.");
        process.exit();
    } catch (err) {
        console.error("Migration failed:", err);
        process.exit(1);
    }
}

migrate();
