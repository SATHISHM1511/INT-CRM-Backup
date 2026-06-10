import pgPool from "../config/pgPool.js";

(async () => {
    try {
        console.log("🔍 Searching for 'Sathish'...");

        // 1. Find Employee
        const empRes = await pgPool.query("SELECT * FROM employees WHERE employee_name ILIKE '%Sathish%'");
        if (empRes.rows.length === 0) {
            console.log("❌ Employee 'Sathish' not found in DB.");
            process.exit(0);
        }

        const emp = empRes.rows[0];
        console.log("✅ Found Employee:", { id: emp.employee_id, name: emp.employee_name, email: emp.email });

        const email = emp.email;

        // 2. Check Projects (via project_members)
        const pmRes = await pgPool.query("SELECT * FROM project_members WHERE employee_email = $1", [email]);
        console.log(`📊 Projects Assigned (project_members): ${pmRes.rows.length}`);
        if (pmRes.rows.length > 0) console.log(pmRes.rows);

        // 3. Check Tasks
        const taskRes = await pgPool.query("SELECT * FROM tasks WHERE employee_email = $1", [email]);
        console.log(`📋 Tasks Assigned: ${taskRes.rows.length}`);
        if (taskRes.rows.length > 0) console.log(taskRes.rows);

        // 4. Check Meetings
        const meetRes = await pgPool.query("SELECT * FROM meeting_participants WHERE employee_email = $1", [email]);
        console.log(`📅 Meetings Invited: ${meetRes.rows.length}`);
        if (meetRes.rows.length > 0) console.log(meetRes.rows);

        // 5. Check Attendance (Time Logs)
        const timeRes = await pgPool.query("SELECT * FROM time_logs WHERE employee_id = $1 AND login_time::date = CURRENT_DATE", [emp.employee_id]);
        console.log(`clock Attendance Today: ${timeRes.rows.length > 0 ? 'Present' : 'Absent'}`);

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
