
import pgPool from "./config/pgPool.js";
import dotenv from "dotenv";
dotenv.config();

const updateSchedules = async () => {
    try {
        const empId = 1;
        // Set one schedule to 1 minute ago (actionable)
        const res = await pgPool.query(`
            UPDATE screenshot_schedules
            SET scheduled_time = NOW() - INTERVAL '1 minute', status = 'pending'
            WHERE id = (
                SELECT id FROM screenshot_schedules 
                WHERE employee_id = $1
                ORDER BY scheduled_time DESC
                LIMIT 1
            )
            RETURNING id, scheduled_time
        `, [empId]);

        console.log("UPDATED SCHEDULE:", res.rows);
        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

updateSchedules();
