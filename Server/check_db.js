
import pgPool from "./config/pgPool.js";
import dotenv from "dotenv";
dotenv.config();

const checkSchedules = async () => {
    try {
        const res = await pgPool.query(`
            SELECT id, employee_id, scheduled_time, status, image_url
            FROM screenshot_schedules
            WHERE status = 'pending'
            ORDER BY scheduled_time ASC
        `);
        console.log("PENDING SCHEDULES:", res.rows);

        const now = new Date();
        const actionable = res.rows.filter(s => new Date(s.scheduled_time) <= now);
        console.log("ACTIONABLE (<= NOW):", actionable);

        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

checkSchedules();
