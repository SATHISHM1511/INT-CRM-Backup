
import pgPool from "../config/pgPool.js";

const fixSchema = async () => {
    try {
        console.log("Fixing Schema: Adding created_at to notification_targets...");
        const client = await pgPool.connect();

        // 1. Add column
        await client.query(`
            ALTER TABLE notification_targets 
            ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW();
        `);
        console.log("Added 'created_at' column.");

        // 2. Backfill from notifications
        await client.query(`
            UPDATE notification_targets nt
            SET created_at = n.created_at
            FROM notifications n
            WHERE nt.notification_id = n.id
        `);
        console.log("Backfilled 'created_at' data.");

        client.release();
        console.log("Schema Fix Complete.");
        process.exit(0);
    } catch (e) {
        console.error("Schema Fix Error:", e);
        process.exit(1);
    }
};

fixSchema();
