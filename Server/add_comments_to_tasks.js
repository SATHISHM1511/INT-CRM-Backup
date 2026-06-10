import pool from "./config/pgPool.js";

const addCommentsColumn = async () => {
    try {
        console.log("🔧 Adding comments column to tasks table...");

        await pool.query(`
      ALTER TABLE tasks 
      ADD COLUMN IF NOT EXISTS comments JSONB DEFAULT '[]'::jsonb;
    `);

        console.log("✅ Comments column added successfully!");

        // Verify column exists
        const result = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'tasks' 
      AND column_name = 'comments';
    `);

        console.log("📋 Comments column in tasks table:", result.rows);

    } catch (err) {
        console.error("❌ Error adding comments column:", err);
    } finally {
        pool.end();
    }
};

addCommentsColumn();
