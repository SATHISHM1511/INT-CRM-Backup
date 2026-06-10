// Script to add date columns to projects table
import pool from "./config/pgPool.js";

const addDateColumns = async () => {
    try {
        console.log("🔧 Adding start_date and deadline columns to projects table...");

        await pool.query(`
      ALTER TABLE projects 
      ADD COLUMN IF NOT EXISTS start_date DATE,
      ADD COLUMN IF NOT EXISTS deadline DATE;
    `);

        console.log("✅ Columns added successfully!");

        // Verify columns exist
        const result = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'projects' 
      AND column_name IN ('start_date', 'deadline');
    `);

        console.log("📋 Date columns in projects table:", result.rows);

    } catch (err) {
        console.error("❌ Error adding columns:", err);
    } finally {
        pool.end();
    }
};

addDateColumns();
