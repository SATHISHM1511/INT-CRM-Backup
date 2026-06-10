
import pgPool from "./config/pgPool.js";

async function run() {
    try {
        console.log("--- INSERTING TEST MEETING ---");
        // Create a meeting for tomorrow
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const meetingTime = tomorrow.toISOString().replace("T", " ").substring(0, 19);

        const res = await pgPool.query(
            `INSERT INTO meetings (title, description, meeting_time, created_by, created_at)
             VALUES ($1, $2, $3, $4, NOW()) RETURNING id`,
            ["Test Meeting " + Date.now(), "Debug meeting", meetingTime, "Admin"]
        );
        const mid = res.rows[0].id;
        console.log(`Created Meeting ID: ${mid} at ${meetingTime}`);

        // Add participants
        // Get an employee
        const emp = await pgPool.query("SELECT * FROM employees LIMIT 1");
        if (emp.rows.length > 0) {
            const e = emp.rows[0];
            await pgPool.query(
                `INSERT INTO meeting_participants (meeting_id, employee_email, employee_name, employee_id)
                 VALUES ($1, $2, $3, $4)`,
                [mid, e.email, e.employee_name, e.employee_id]
            );
            console.log(`Added participant: ${e.email}`);
        }

        // Add Admin (Organizer) if needed? 
        // Admin Dashboard queries meetings directly.

        console.log("Done.");
    } catch (e) { console.error(e); }
    process.exit();
}
run();
