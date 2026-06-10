const crmPool = require('../config/crmDb');

async function listTables() {
    try {
        const query = `
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public'
        `;
        const res = await crmPool.query(query);
        console.log("Tables in Skandax_db:", res.rows.map(r => r.table_name));
        process.exit(0);
    } catch (err) {
        console.error("Error:", err.message);
        process.exit(1);
    }
}
listTables();
