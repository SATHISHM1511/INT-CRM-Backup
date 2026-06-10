const crmPool = require("./config/crmDb");
const pool = require("./config/db");

async function checkSchema() {
    try {
        console.log("--- ADMINS TABLE ---");
        const res1 = await crmPool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'admins'");
        res1.rows.forEach(r => console.log(`${r.column_name} (${r.data_type})`));

        console.log("\n--- EMPLOYEES TABLE ---");
        const res2 = await crmPool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'employees'");
        res2.rows.forEach(r => console.log(`${r.column_name} (${r.data_type})`));

        console.log("\n--- COMPANIES TABLE (Control Flow DB) ---");
        const res3 = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'companies'");
        res3.rows.forEach(r => console.log(`${r.column_name} (${r.data_type})`));

    } catch (e) {
        console.error(e);
    } finally {
        process.exit();
    }
}

checkSchema();
