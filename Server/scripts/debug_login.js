import pgPool from "../config/pgPool.js";

(async () => {
    try {
        const email = "sathish.m@company.com";
        console.log(`Checking for email: '${email}'`);

        const res = await pgPool.query("SELECT * FROM employee_onboard WHERE email = $1", [email]);
        console.log("Rows found:", res.rows.length);
        if (res.rows.length > 0) {
            console.log("User found:", res.rows[0]);
        } else {
            console.log("User NOT found with exact match.");

            // Try ILIKE
            const res2 = await pgPool.query("SELECT * FROM employee_onboard WHERE email ILIKE $1", [email]);
            console.log("Rows found with ILIKE:", res2.rows.length);
        }
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
