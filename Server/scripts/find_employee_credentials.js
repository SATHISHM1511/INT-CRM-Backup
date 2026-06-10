import pgPool from "../config/pgPool.js";

(async () => {
    try {
        const res = await pgPool.query("SELECT email, website_pass FROM employee_onboard WHERE email = 'developer4@madeit.com'");
        if (res.rows.length > 0) {
            const email = res.rows[0].email;
            console.log(`Email: '${email}'`);
            console.log(`Password: '${res.rows[0].website_pass}'`);
        } else {
            console.log("No employees found with email developer4@madeit.com");
        }
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
