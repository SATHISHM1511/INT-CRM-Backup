import pgPool from "../config/pgPool.js";

(async () => {
    try {
        const res = await pgPool.query("SELECT * FROM admins");
        console.log("Admins:", res.rows);
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
