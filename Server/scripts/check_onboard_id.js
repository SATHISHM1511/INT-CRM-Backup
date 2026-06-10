import pgPool from "../config/pgPool.js";

(async () => {
    try {
        const email = "developer4@madeit.com";

        const onboardRes = await pgPool.query("SELECT id, email FROM employee_onboard WHERE email = $1", [email]);
        const empRes = await pgPool.query("SELECT employee_id, email FROM employees WHERE email = $1", [email]);

        console.log("Onboard:", onboardRes.rows[0]);
        console.log("Employee:", empRes.rows[0]);

        if (onboardRes.rows[0].id == empRes.rows[0].employee_id) {
            console.log("✅ IDs MATCH!");
        } else {
            console.log("❌ IDs DO NOT MATCH!");
        }

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
