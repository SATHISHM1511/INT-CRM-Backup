
import pgPool from "../config/pgPool.js";

const updateSchema = async () => {
    try {
        console.log("Updating Schema: Adding late_minutes and status to time_logs...");
        const client = await pgPool.connect();

        await client.query(`
            ALTER TABLE time_logs 
            ADD COLUMN IF NOT EXISTS late_minutes INTEGER DEFAULT 0,
            ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'On Time';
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
