import pgPool from "../config/pgPool.js";

(async () => {
    try {
        const tasksRes = await pgPool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'tasks'
    `);
        console.log("Tasks Columns:", tasksRes.rows);

        const eodRes = await pgPool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'eod_reports'
    `);
        console.log("EOD Reports Columns:", eodRes.rows);

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
