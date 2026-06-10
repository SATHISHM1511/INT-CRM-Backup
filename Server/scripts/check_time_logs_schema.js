import pgPool from "../config/pgPool.js";

const checkSchema = async () => {
    try {
        const res = await pgPool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'time_logs';
    `);
        console.log("--- SCHEMA START ---");
        res.rows.forEach(r => console.log(`${r.column_name} (${r.data_type})`));
        console.log("--- SCHEMA END ---");
    } catch (err) {
        console.error("Error checking schema:", err);
    } finally {
        process.exit();
    }
};

checkSchema();
