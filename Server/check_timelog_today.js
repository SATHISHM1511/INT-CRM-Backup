
import pgPool from "./config/pgPool.js";

async function checkTimeLogs() {
    try {
        const res = await pgPool.query(`
            SELECT * FROM time_logs 
            WHERE date(created_at) = CURRENT_DATE
        `);
        console.table(res.rows);
    } catch (err) {
        console.error(err);
    } finally {
        process.exit();
    }
}

checkTimeLogs();
