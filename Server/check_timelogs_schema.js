
import pool from "./config/pgPool.js";

async function checkTimeLogsSchema() {
    try {
        const res = await pool.query(`
      SELECT column_name
      FROM information_schema.columns 
      WHERE table_name = 'time_logs'
    `);
        console.log("Columns in time_logs:", res.rows.map(r => r.column_name));
    } catch (err) {
        console.error(err);
    } finally {
        pool.end();
    }
}

checkTimeLogsSchema();
