import pool from "./config/pgPool.js";

const checkCommentsColumn = async () => {
    try {
        console.log("🔍 Checking comments column...");

        const result = await pool.query(`
      SELECT column_name, data_type, column_default
      FROM information_schema.columns 
      WHERE table_name = 'tasks' 
      AND column_name = 'comments';
    `);

        if (result.rows.length === 0) {
            console.log("❌ Comments column NOT found!");
        } else {
            console.log("✅ Comments column found:", result.rows[0]);
        }

        // Check a few rows to see if comments is null
        const rows = await pool.query(`SELECT id, comments FROM tasks LIMIT 5`);
        console.log("📋 Sample rows:", rows.rows);

    } catch (err) {
        console.error("❌ Error:", err);
    } finally {
        pool.end();
    }
};

checkCommentsColumn();
