import pgPool from "../config/pgPool.js";

(async () => {
    try {
        const tables = [
            "employees",
            "time_logs",
            "tasks",
            "projects",
            "meetings",
            "notifications",
            "messages",
            "eod_reports"
        ];

        console.log("--- Database Row Counts ---");
        for (const table of tables) {
            try {
                const res = await pgPool.query(`SELECT COUNT(*) FROM ${table}`);
                console.log(`${table}: ${res.rows[0].count}`);
            } catch (e) {
                console.log(`${table}: ERROR - ${e.message}`);
            }
        }
        console.log("---------------------------");
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
