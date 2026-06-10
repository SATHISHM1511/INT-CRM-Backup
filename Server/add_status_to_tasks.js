import pool from "./config/pgPool.js";

const addStatusColumn = async () => {
    try {
        console.log("🔧 Adding status column to tasks table...");

        await pool.query(`
      ALTER TABLE tasks 
      ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'Pending';
    `);

        console.log("✅ Status column added successfully!");

        // Verify column exists
        const result = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'tasks' 
      AND column_name = 'status';
    `);

        console.log("📋 Status column in tasks table:", result.rows);

    } catch (err) {
        console.error("❌ Error adding status column:", err);
    } finally {
        pool.end();
    }
};

addStatusColumn();
