import pool from "./config/pgPool.js";

async function runMigration() {
    try {
        console.log("Creating attendance_override_requests table...");

        await pool.query(`
      CREATE TABLE IF NOT EXISTS attendance_override_requests (
        id SERIAL PRIMARY KEY,
        employee_id INTEGER NOT NULL,
        employee_name VARCHAR(255) NOT NULL,
        company_name VARCHAR(255) NOT NULL,
        date DATE NOT NULL,
        reason TEXT,
        status VARCHAR(20) DEFAULT 'PENDING',
        requested_at TIMESTAMP DEFAULT NOW(),
        reviewed_by INTEGER,
        reviewed_by_name VARCHAR(255),
        reviewed_at TIMESTAMP
      );
    `);

        console.log("✅ Table created successfully!");

        console.log("Creating indexes...");

        await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_override_company_status 
      ON attendance_override_requests(company_name, status);
    `);

        await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_override_employee_date 
      ON attendance_override_requests(employee_id, date);
    `);

        console.log("✅ Indexes created successfully!");
        console.log("✅ Migration completed!");

        process.exit(0);
    } catch (err) {
        console.error("❌ Migration failed:", err);
        process.exit(1);
    }
}

runMigration();
