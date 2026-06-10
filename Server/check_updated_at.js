import pool from "./config/pgPool.js";

const checkUpdatedAt = async () => {
    try {
        console.log("🔍 Checking updated_at column...");

        const result = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'tasks' 
      AND column_name = 'updated_at';
    `);

        if (result.rows.length === 0) {
            console.log("❌ updated_at column NOT found!");
        } else {
            console.log("✅ updated_at column found!");
        }

    } catch (err) {
        console.error("❌ Error:", err);
    } finally {
        pool.end();
    }
};

checkUpdatedAt();
