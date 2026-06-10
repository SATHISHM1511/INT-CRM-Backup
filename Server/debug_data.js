
import pool from "./config/pgPool.js";

const check = async () => {
    try {
        const res = await pool.query("SELECT employee_id, employee_name, company_name FROM employees");
        console.log("Employees:");
        console.table(res.rows);

        const sched = await pool.query("SELECT * FROM screenshot_schedules WHERE DATE(scheduled_time) = CURRENT_DATE");
        console.log(`\nSchedules for today (${sched.rows.length}):`);
        console.table(sched.rows.map(r => ({ id: r.id, emp_id: r.employee_id, time: r.scheduled_time })));

    } catch (e) {
        console.error(e);
    } finally {
        pool.end();
    }
};

check();
