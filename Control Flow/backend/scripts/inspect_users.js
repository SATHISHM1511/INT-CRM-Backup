
const pool = require('../config/db');

async function inspectUsers() {
    try {
        console.log("Checking super_admin table...");
        const res = await pool.query('SELECT * FROM super_admin LIMIT 5');
        console.log(JSON.stringify(res.rows, null, 2));
        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

inspectUsers();
