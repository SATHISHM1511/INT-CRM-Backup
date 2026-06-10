const pool = require("./config/crmDb");

async function checkSchema() {
    try {
        const res = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'admins'");
        console.log("Columns in admins table:");
        res.rows.forEach(r => console.log(`${r.column_name} (${r.data_type})`));
    } catch (e) {
        console.error(e);
    }
    process.exit();
}

checkSchema();
