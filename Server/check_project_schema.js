import pgPool from "./config/pgPool.js";

const checkProjectSchema = async () => {
    try {
        console.log("Checking Project schema...");

        const res = await pgPool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'projects';
    `);
        console.log("=== PROJECTS TABLE COLUMNS ===");
        res.rows.forEach(r => console.log(`${r.column_name} (${r.data_type})`));

        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

checkProjectSchema();
