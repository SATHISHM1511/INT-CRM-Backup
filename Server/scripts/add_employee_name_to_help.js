
import pgPool from "../config/pgPool.js";

const addColumn = async () => {
    try {
        const client = await pgPool.connect();
        console.log("Connected to DB");

        await client.query(`
      ALTER TABLE help_requests 
      ADD COLUMN IF NOT EXISTS employee_name VARCHAR(255);
    `);

        console.log("✅ Column 'employee_name' added successfully!");
        client.release();
        process.exit(0);
    } catch (err) {
        console.error("❌ Error adding column:", err);
        process.exit(1);
    }
};

addColumn();
