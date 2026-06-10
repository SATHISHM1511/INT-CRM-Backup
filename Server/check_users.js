import pool from './config/pgPool.js';

async function checkUsers() {
    try {
        const admins = await pool.query("SELECT id, name, email FROM admins");
        const employees = await pool.query("SELECT employee_id, employee_name, email FROM employees");
        console.log("ADMINS:", JSON.stringify(admins.rows, null, 2));
        console.log("EMPLOYEES:", JSON.stringify(employees.rows, null, 2));
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkUsers();
