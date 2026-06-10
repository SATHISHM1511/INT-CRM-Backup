import pool from "./config/pgPool.js";

async function checkSchema() {
  try {
    const res = await pool.query(`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns 
      WHERE table_name = 'notification_targets';
    `);
    console.log("=== NOTIFICATION TARGETS SCHEMA ===");
    res.rows.forEach(r => console.log(`${r.column_name}: ${r.data_type} (Null: ${r.is_nullable}, Def: ${r.column_default})`));

    // Also check projects just in case
    const taRes = await pool.query(`
        SELECT column_name, data_type, is_nullable, column_default
        FROM information_schema.columns 
        WHERE table_name = 'task_assignees';
    `);
    console.log("\n=== TASK ASSIGNEES SCHEMA ===");
    taRes.rows.forEach(r => console.log(`${r.column_name}: ${r.data_type} (Null: ${r.is_nullable}, Def: ${r.column_default})`));

    const tRes = await pool.query(`
        SELECT column_name, data_type, is_nullable, column_default
        FROM information_schema.columns 
        WHERE table_name = 'tasks';
    `);
    console.log("\n=== TASKS SCHEMA ===");
    tRes.rows.forEach(r => console.log(`${r.column_name}: ${r.data_type} (Null: ${r.is_nullable}, Def: ${r.column_default})`));

    process.exit();
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

checkSchema();
