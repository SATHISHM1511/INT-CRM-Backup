import pool from "./config/pgPool.js";

const verifyUsers = async () => {
    try {
        // Simulate getAllUsers logic
        const admins = await pool.query("SELECT id, name, email, 'admin' as role FROM admins");
        const employees = await pool.query("SELECT employee_id as id, employee_name as name, email, 'employee' as role FROM employees");

        console.log(`Admins found: ${admins.rows.length}`);
        console.log(`Employees found: ${employees.rows.length}`);

        if (employees.rows.length > 0) {
            console.log("Sample Employee:", employees.rows[0]);
            if (employees.rows[0].id) {
                console.log("✅ Employee ID is present and aliased correctly.");
            } else {
                console.log("❌ Employee ID is MISSING.");
            }
        }

        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

verifyUsers();
