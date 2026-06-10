import pgPool from "../config/pgPool.js";

(async () => {
    try {
        const res = await pgPool.query("SELECT * FROM notifications LIMIT 1");
        if (res.rows.length > 0) {
            console.log("Columns:", Object.keys(res.rows[0]));
            console.log("Sample Row:", res.rows[0]);
        } else {
            console.log("Table is empty, checking columns via information_schema");
            const schemaRes = await pgPool.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'notifications'");
            console.log("Columns:", schemaRes.rows.map(r => r.column_name));
        }
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
