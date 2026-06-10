
import pgPool from "../config/pgPool.js";

const updateSchema = async () => {
    try {
        console.log("Updating Schema: Adding total_hours and work_type to time_logs...");
        const client = await pgPool.connect();

        await client.query(`
            ALTER TABLE time_logs 
            ADD COLUMN IF NOT EXISTS total_hours NUMERIC(5, 2),
            ADD COLUMN IF NOT EXISTS work_type VARCHAR(50);
        `);

        console.log("Columns added successfully.");
        client.release();
        process.exit(0);
    } catch (e) {
        console.error("Schema Update Error:", e);
        process.exit(1);
    }
};

updateSchema();
