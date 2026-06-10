import pgPool from "../config/pgPool.js";

const inspectTables = async () => {
    try {
        const tables = ['notifications', 'messages', 'eod_reports', 'announcements']; // Check announcements again just in case

        for (const table of tables) {
            console.log(`\n--- ${table} ---`);
            try {
                const res = await pgPool.query(`
          SELECT column_name, data_type 
          FROM information_schema.columns 
          WHERE table_name = '${table}'
        `);
                if (res.rows.length === 0) {
                    console.log("Table not found.");
                } else {
                    res.rows.forEach(r => console.log(`${r.column_name} (${r.data_type})`));

                    // Show sample data
                    const sample = await pgPool.query(`SELECT * FROM "${table}" LIMIT 1`);
                    console.log("Sample:", sample.rows[0]);
                }
            } catch (e) {
                console.log("Error:", e.message);
            }
        }
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

inspectTables();
