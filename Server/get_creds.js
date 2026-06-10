import pool from "./config/pgPool.js";

const getCredentials = async () => {
    try {
        console.log("🔍 Fetching employee credentials...");
        const result = await pool.query("SELECT email, website_pass FROM employee_onboard LIMIT 1");
        if (result.rows.length > 0) {
            console.log("Credentials:", result.rows[0]);
        } else {
            console.log("No employees found.");
        }
    } catch (err) {
        console.error("❌ Error fetching credentials:", err);
    } finally {
        pool.end();
    }
};

getCredentials();
