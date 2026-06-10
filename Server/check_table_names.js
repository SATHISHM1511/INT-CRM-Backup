
import pool from "./config/pgPool.js";

const check = async () => {
    try {
        try {
            const res1 = await pool.query("SELECT count(*) FROM screenshot_schedule");
            console.log(`screenshot_schedule count: ${res1.rows[0].count}`);
        } catch (e) { console.log("screenshot_schedule error: " + e.message); }

        try {
            const res2 = await pool.query("SELECT count(*) FROM screenshot_schedules");
            console.log(`screenshot_schedules count: ${res2.rows[0].count}`);
        } catch (e) { console.log("screenshot_schedules error: " + e.message); }

    } catch (e) {
        console.error(e);
    } finally {
        pool.end();
    }
};

check();
