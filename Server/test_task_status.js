import pool from "./config/pgPool.js";

const testTaskStatus = async () => {
    try {
        console.log("🔍 Checking task status in database...\n");

        const result = await pool.query(`
      SELECT id, title, status, employee_name, created_at 
      FROM tasks 
      ORDER BY created_at DESC 
      LIMIT 5;
    `);

        if (result.rows.length === 0) {
            console.log("📋 No tasks found in database.");
        } else {
            console.log("📋 Recent tasks:");
            console.table(result.rows);
        }

        // Check if status column exists and its type
        const columnInfo = await pool.query(`
      SELECT column_name, data_type, character_maximum_length
      FROM information_schema.columns 
      WHERE table_name = 'tasks' AND column_name = 'status';
    `);

        console.log("\n📊 Status column info:");
        console.table(columnInfo.rows);

    } catch (err) {
        console.error("❌ Error:", err.message);
    } finally {
        pool.end();
    }
};

testTaskStatus();
