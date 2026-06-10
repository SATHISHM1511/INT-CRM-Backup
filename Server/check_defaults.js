
import pgPool from "./config/pgPool.js";

async function checkDefaults() {
    try {
        const res = await pgPool.query(`
      SELECT column_name, column_default 
      FROM information_schema.columns 
      WHERE table_name = 'employees' AND column_name = 'employee_id'
    `);
        console.log(JSON.stringify(res.rows, null, 2));
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}
checkDefaults();
