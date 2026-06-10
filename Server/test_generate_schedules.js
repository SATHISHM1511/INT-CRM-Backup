
import pool from "./config/pgPool.js";

const getRandomTime = (dateStr, startHour, endHour) => {
    const date = new Date(dateStr);
    const startMs = new Date(date).setHours(startHour, 0, 0, 0);
    const endMs = new Date(date).setHours(endHour, 0, 0, 0);
    const randomMs = Math.floor(Math.random() * (endMs - startMs + 1)) + startMs;
    return new Date(randomMs);
};

const run = async () => {
    console.log("Generating dummy schedules...");
    try {
        const empRes = await pool.query("SELECT employee_id, company_name FROM employees WHERE status = 'Active' OR status = 'Permanent'");
        const employees = empRes.rows;
        const todayStr = new Date().toISOString().split('T')[0];

        const blocks = [
            { start: 9, end: 11.25 },
            { start: 11.25, end: 13.5 },
            { start: 13.5, end: 15.75 },
            { start: 15.75, end: 18 }
        ];

        let count = 0;
        for (const emp of employees) {
            const check = await pool.query(`
                SELECT id FROM screenshot_schedules 
                WHERE employee_id = $1 AND DATE(scheduled_time) = $2
            `, [emp.employee_id, todayStr]);

            if (check.rows.length > 0) {
                console.log(`Skipping emp ${emp.employee_id}, already has schedules.`);
                continue;
            }

            for (const block of blocks) {
                const time = getRandomTime(todayStr, Math.floor(block.start), Math.floor(block.end));
                await pool.query(
                    `INSERT INTO screenshot_schedules 
                    (employee_id, scheduled_time, status, "createdAt", "updatedAt") 
                    VALUES ($1, $2, 'pending', NOW(), NOW())`,
                    [emp.employee_id, time]
                );
                count++;
            }
        }
        console.log(`✅ Generated ${count} schedules.`);
    } catch (e) {
        console.error(e);
    } finally {
        pool.end();
    }
};

run();
