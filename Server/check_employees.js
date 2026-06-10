
import pgPool from "./config/pgPool.js";

async function checkEmployees() {
    try {
        const res = await pgPool.query(`
      SELECT column_name, is_nullable, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'employees'
    `);
        console.table(res.rows);
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}
checkEmployees();
