import pgPool from "../config/pgPool.js";

const inspectTasks = async () => {
    try {
        const table = 'tasks';
        console.log(`\n--- ${table} ---`);
        const res = await pgPool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = '${table}'
    `);
        res.rows.forEach(r => console.log(`${r.column_name} (${r.data_type})`));

        const sample = await pgPool.query(`SELECT * FROM "${table}" LIMIT 1`);
        console.log("Sample:", sample.rows[0]);

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

inspectTasks();
