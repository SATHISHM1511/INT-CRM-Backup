import pgPool from "./config/pgPool.js";

const checkSchema = async () => {
    try {
        console.log("Checking schema...");

        const tables = ['notifications', 'meetings'];

        for (const t of tables) {
            const res = await pgPool.query(`
                SELECT column_name, data_type 
                FROM information_schema.columns 
                WHERE table_name = '${t}';
            `);
            console.log(`\n=== ${t.toUpperCase()} TABLE COLUMNS ===`);
            res.rows.forEach(r => console.log(`${r.column_name} (${r.data_type})`));
        }

        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

checkSchema();
