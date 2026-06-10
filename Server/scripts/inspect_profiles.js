import pool from "../config/pgPool.js";

(async () => {
    try {
        console.log("Inspecting profile tables...");

        try {
            const resAdmin = await pool.query("SELECT * FROM admin_profiles LIMIT 0");
            console.log("Admin Profiles Columns:", resAdmin.fields.map(f => f.name).join(", "));
        } catch (e) {
            console.log("Error querying admin_profiles:", e.message);
        }

        try {
            const resEmp = await pool.query("SELECT * FROM employee_profiles LIMIT 0");
            console.log("Employee Profiles Columns:", resEmp.fields.map(f => f.name).join(", "));
        } catch (e) {
            console.log("Error querying employee_profiles:", e.message);
        }

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
