const crmPool = require('../config/crmDb');

async function testConnection() {
    try {
        const res = await crmPool.query('SELECT * FROM employees LIMIT 1');
        if (res.rowCount > 0) {
            console.log("COLUMNS_START");
            console.log(JSON.stringify(Object.keys(res.rows[0])));
            console.log("COLUMNS_END");
        } else {
            console.log("EMPTY_TABLE");
        }
        process.exit(0);
    } catch (err) {
        console.log("ERROR:", err.message);
        process.exit(1);
    }
}
testConnection();
