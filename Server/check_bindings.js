
import pgPool from "./config/pgPool.js";

async function checkBindings() {
    try {
        const res = await pgPool.query(`
            SELECT * FROM devices WHERE fingerprint LIKE '9b60e%'
        `);
        console.log("Found Device:", res.rows);
    } catch (err) {
        console.error(err);
    } finally {
        process.exit();
    }
}

checkBindings();
