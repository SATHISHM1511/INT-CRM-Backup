import pgPool from "./config/pgPool.js";

const checkTasksSchema = async () => {
    try {
        console.log("Checking Tasks schema...");

        const res = await pgPool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'tasks';
    `);
        console.log("=== TASKS TABLE COLUMNS ===");
        res.rows.forEach(r => console.log(`${r.column_name} (${r.data_type})`));

        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

checkTasksSchema();
