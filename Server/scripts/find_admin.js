import pgPool from "../config/pgPool.js";

(async () => {
    try {
        const res = await pgPool.query("SELECT email, password FROM admins LIMIT 5");
        console.log("Admins:", res.rows);
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
