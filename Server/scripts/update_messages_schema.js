
import pool from "../config/pgPool.js";

const updateSchema = async () => {
    try {
        console.log("🔨 Updating messages table schema...");

        await pool.query(`
            ALTER TABLE messages 
            ADD COLUMN IF NOT EXISTS type VARCHAR(50) DEFAULT 'message',
            ADD COLUMN IF NOT EXISTS sub_type VARCHAR(50),
            ADD COLUMN IF NOT EXISTS visible_to VARCHAR(50);
        `);

        console.log("✅ Messages table updated successfully!");
    } catch (err) {
        console.error("❌ Error updating schema:", err);
    } finally {
        pool.end();
    }
};

updateSchema();
