import pool from "./config/pgPool.js";

async function checkSchema() {
    try {
        const res = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'messages';
    `);
        console.log("=== MESSAGES SCHEMA ===");
        res.rows.forEach(r => console.log(`${r.column_name}: ${r.data_type}`));
        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkSchema();
