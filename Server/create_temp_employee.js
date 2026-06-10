
import pool from "./config/pgPool.js";

const createEmp = async () => {
    try {
        const plainPassword = "123456";

        // Check 
        const check = await pool.query("SELECT * FROM employee_onboard WHERE email = $1", ["testemp@example.com"]);
        if (check.rows.length > 0) {
            console.log("Employee Onboard already exists. Updating password.");
            await pool.query("UPDATE employee_onboard SET website_pass = $1 WHERE email = $2", [plainPassword, "testemp@example.com"]);
        } else {
            console.log("Creating employee onboarding user...");
            await pool.query(
                `INSERT INTO employee_onboard (name, email, website_pass, onboarded) 
                 VALUES ($1, $2, $3, false)`,
                ["Test Employee", "testemp@example.com", plainPassword]
            );
            console.log("✅ Employee onboard created.");
        }
    } catch (err) {
        console.error("Error creating emp onboard:", err);
    } finally {
        pool.end();
    }
};

createEmp();
