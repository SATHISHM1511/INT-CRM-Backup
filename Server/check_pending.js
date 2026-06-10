
import pgPool from "./config/pgPool.js";

async function checkPending() {
    try {
        const res = await pgPool.query(`
            SELECT id, employee_id, scheduled_time, status 
            FROM screenshot_schedules 
            WHERE status = 'pending' 
            AND date(scheduled_time) = CURRENT_DATE
            ORDER BY scheduled_time ASC
        `);
        console.table(res.rows);
    } catch (err) {
        console.error(err);
    } finally {
        process.exit();
    }
}

checkPending();
