
import pgPool from "../config/pgPool.js";

const updateSchema = async () => {
    try {
        console.log("Checking Schema...");
        const client = await pgPool.connect();

        // 1. Add columns to notifications table
        await client.query(`
            ALTER TABLE notifications 
            ADD COLUMN IF NOT EXISTS project_id INTEGER,
            ADD COLUMN IF NOT EXISTS chat_id INTEGER,
            ADD COLUMN IF NOT EXISTS chat_type VARCHAR(50);
        `);
        console.log("Updated 'notifications' table.");

        // 2. Add columns to notification_targets table
        await client.query(`
            ALTER TABLE notification_targets 
            ADD COLUMN IF NOT EXISTS project_id INTEGER,
            ADD COLUMN IF NOT EXISTS chat_id INTEGER,
            ADD COLUMN IF NOT EXISTS chat_type VARCHAR(50);
        `);
        console.log("Updated 'notification_targets' table.");

        client.release();
        console.log("Schema Update Complete.");
        process.exit(0);
    } catch (e) {
        console.error("Schema Update Error:", e);
        process.exit(1);
    }
};

updateSchema();
