import pool from "./config/pgPool.js";

const addCompOffDateColumn = async () => {
    try {
        console.log("🔧 Adding comp_off_date column to employee_leaves table...");

        await pool.query(`
      ALTER TABLE employee_leaves 
      ADD COLUMN IF NOT EXISTS comp_off_date DATE;
    `);

        console.log("✅ comp_off_date column added successfully!");

        // Verify column exists
        const result = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'employee_leaves' 
      AND column_name = 'comp_off_date';
    `);

        console.log("📋 Column verification:", result.rows);

    } catch (err) {
        console.error("❌ Error adding comp_off_date column:", err);
    } finally {
        pool.end();
    }
};

addCompOffDateColumn();
