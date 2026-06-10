import pool from "./config/pgPool.js";

const addUpdatedAtColumn = async () => {
    try {
        console.log("🔧 Adding updated_at column to tasks table...");

        await pool.query(`
      ALTER TABLE tasks 
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW();
    `);

        console.log("✅ updated_at column added successfully!");

    } catch (err) {
        console.error("❌ Error adding updated_at column:", err);
    } finally {
        pool.end();
    }
};

addUpdatedAtColumn();
