
import pgPool from "./config/pgPool.js";

async function migrate() {
    try {
        console.log("Migrating meetings and meeting_participants...");
        const client = await pgPool.connect();

        await client.query("ALTER TABLE meetings ADD COLUMN IF NOT EXISTS company_name VARCHAR(255);");
        await client.query("ALTER TABLE meeting_participants ADD COLUMN IF NOT EXISTS company_name VARCHAR(255);");

        console.log("✅ Migration successful!");
        client.release();
    } catch (err) {
        console.error("❌ Migration Error:", err);
    } finally {
        process.exit();
    }
}

migrate();
