const crmPool = require('../config/crmDb');

async function testConnection() {
    try {
        const logs = await crmPool.query('SELECT * FROM device_login_logs LIMIT 1');
        if (logs.rowCount > 0) {
            console.log("COLUMNS_START");
            console.log(JSON.stringify(Object.keys(logs.rows[0])));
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
