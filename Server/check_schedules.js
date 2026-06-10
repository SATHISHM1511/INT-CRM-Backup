import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const { Pool } = pg;

// Manually map to correct env vars as seen in .env file
const pool = new Pool({
    user: process.env.PG_USER,       // "postgres"
    host: process.env.PG_HOST,       // "localhost"
    database: process.env.PG_DATABASE, // "Skandax_db"
    password: process.env.PG_PASSWORD, // "1234"
    port: process.env.PG_PORT,       // "1515"
});

async function checkSchedule() {
    try {
        const res = await pool.query(`
      SELECT s.id, s.employee_id, e.employee_name, s.scheduled_time 
      FROM screenshot_schedules s
      JOIN employees e ON s.employee_id = e.employee_id
      WHERE s.status = 'pending' AND s.scheduled_time > NOW()
      ORDER BY s.scheduled_time ASC
      LIMIT 10
    `);

        console.log("Upcoming Screenshots:");
        res.rows.forEach(row => {
            // Convert to IST for clarity
            const date = new Date(row.scheduled_time);
            const istTime = date.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' });
            console.log(`${row.employee_name} (ID: ${row.employee_id}): ${istTime}`);
        });

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkSchedule();
