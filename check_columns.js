
const crmPool = require("./Control Flow/backend/config/crmDb.js");

(async () => {
    try {
        const res = await crmPool.query(`
            SELECT column_name, data_type 
            FROM information_schema.columns 
            WHERE table_name = 'super_admin_announcements';
        `);
        console.log("Columns in super_admin_announcements:");
        console.table(res.rows);
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
