
import pool from "./config/pgPool.js";

const fixData = async () => {
    try {
        console.log("Updating employees to company 'IBM'...");
        await pool.query("UPDATE employees SET company_name = 'IBM' WHERE employee_id IN (1, 2, 6)");

        console.log("Updating admins to company 'IBM'...");
        // Update admin 2 (from user metadata, user 2 was active?)
        // Let's just update all test admins to IBM for simplicity in this dev environment test
        await pool.query("UPDATE admins SET company_name = 'IBM' WHERE company_name IS NULL");

        console.log("✅ Data fixed.");
    } catch (e) {
        console.error(e);
    } finally {
        pool.end();
    }
};

fixData();
