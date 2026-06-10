import pgPool from "../config/pgPool.js";

(async () => {
    try {
        const res = await pgPool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'time_logs'
    `);
        console.log("Time Logs Columns:", res.rows);
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
