
const pool = require('../config/db');

async function inspectTable() {
    try {
        console.log("Checking system_logs columns...");
        const res = await pool.query(`
            SELECT column_name, data_type 
            FROM information_schema.columns 
            WHERE table_name = 'system_logs';
        `);
        console.table(res.rows);

        console.log("\nChecking first 3 rows of system_logs...");
        const rows = await pool.query('SELECT * FROM system_logs LIMIT 3');
        console.log(JSON.stringify(rows.rows, null, 2));

        console.log("\nChecking companies table...");
        const companiesCount = await pool.query('SELECT COUNT(*) FROM companies');
        console.log("Companies count:", companiesCount.rows[0].count);

        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

inspectTable();
