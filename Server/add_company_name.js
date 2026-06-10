
import pgPool from "./config/pgPool.js";

async function addCol() {
    try {
        console.log("Connecting to DB...");
        const client = await pgPool.connect();

        console.log("Adding 'company_name' column to 'employees' table...");
        await client.query("ALTER TABLE employees ADD COLUMN IF NOT EXISTS company_name VARCHAR(255);");

        console.log("✅ Column 'company_name' added successfully!");

        client.release();
    } catch (err) {
        console.error("❌ Migration Error:", err);
    } finally {
        process.exit();
    }
}

addCol();
