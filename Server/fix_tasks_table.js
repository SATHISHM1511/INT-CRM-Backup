import pool from "./config/pgPool.js";

const fixTasksTable = async () => {
    try {
        console.log("🔧 Checking and fixing tasks table schema...\n");

        // First, check current columns
        const currentColumns = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'tasks';
    `);

        console.log("📋 Current columns:", currentColumns.rows.map(r => r.column_name));

        // Add missing columns if they don't exist
        console.log("\n🔨 Adding missing columns...");

        await pool.query(`
      ALTER TABLE tasks 
      ADD COLUMN IF NOT EXISTS employee_name VARCHAR(255),
      ADD COLUMN IF NOT EXISTS employee_email VARCHAR(255),
      ADD COLUMN IF NOT EXISTS assigned_by VARCHAR(255),
      ADD COLUMN IF NOT EXISTS created_by_name VARCHAR(255);
    `);

        console.log("✅ Missing columns added!");

        // Verify final schema
        const finalColumns = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'tasks'
      ORDER BY ordinal_position;
    `);

        console.log("\n📋 Final tasks table schema:");
        finalColumns.rows.forEach(col => {
            console.log(`  - ${col.column_name} (${col.data_type})`);
        });

    } catch (err) {
        console.error("❌ Error:", err.message);
    } finally {
        pool.end();
    }
};

fixTasksTable();
