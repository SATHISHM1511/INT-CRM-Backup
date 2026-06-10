const pool = require('../config/db');

async function checkLocalDb() {
    try {
        const query = `
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name = 'system_logs'
        `;
        const res = await pool.query(query);
        console.log("Columns in system_logs:", res.rows.map(r => r.column_name));
        process.exit(0);
    } catch (err) {
        console.log("Error:", err.message);
        process.exit(1);
    }
}
checkLocalDb();
