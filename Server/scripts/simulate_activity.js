import pgPool from "../config/pgPool.js";

(async () => {
    try {
        console.log("Simulating activity for today...");

        // 1. Get an employee
        const empRes = await pgPool.query("SELECT * FROM employees LIMIT 1");
        if (empRes.rows.length === 0) {
            console.log("No employees found.");
            process.exit(0);
        }
        const emp = empRes.rows[0];
        console.log(`Using employee: ${emp.name} (${emp.email})`);

        // 2. Insert Time Log (Login)
        // Added created_at and updated_at
        await pgPool.query(`
      INSERT INTO time_logs (employee_id, employee_name, login_time, created_at, updated_at)
      VALUES ($1, $2, NOW(), NOW(), NOW())
    `, [emp.employee_id, emp.name]);
        console.log("✅ Inserted Time Log (Login)");

        // 3. Insert Task
        // Removed assigned_to, ensure employee_email is set
        await pgPool.query(`
      INSERT INTO tasks (title, description, status, priority, employee_email, deadline, created_at, updated_at)
      VALUES ('Simulated Task', 'This is a test task for today', 'Pending', 'High', $1, CURRENT_DATE + INTERVAL '1 day', NOW(), NOW())
    `, [emp.email]);
        console.log("✅ Inserted Task");

        // 4. Insert EOD Report
        // Used work_description instead of specific fields
        await pgPool.query(`
      INSERT INTO eod_reports (employee_id, employee_name, employee_email, work_description, status, created_at)
      VALUES ($1, $2, $3, 'Simulated EOD: Completed testing', 'Submitted', NOW())
    `, [emp.employee_id, emp.name, emp.email]);
        console.log("✅ Inserted EOD Report");

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
