import pgPool from "../config/pgPool.js";

const inspectTasksClean = async () => {
    try {
        const res = await pgPool.query(`SELECT * FROM tasks LIMIT 1`);
        if (res.rows.length > 0) {
            console.log("Task Columns:", Object.keys(res.rows[0]));
        } else {
            // If empty, check information schema
            const schemaRes = await pgPool.query(`
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name = 'tasks'
        `);
            console.log("Task Columns (Schema):", schemaRes.rows.map(r => r.column_name));
        }
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

inspectTasksClean();
