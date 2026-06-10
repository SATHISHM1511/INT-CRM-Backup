import pool from "../config/pgPool.js";

const addColumn = async () => {
    try {
        console.log("Adding file_name column to messages table...");
        await pool.query("ALTER TABLE messages ADD COLUMN IF NOT EXISTS file_name TEXT;");
        console.log("✅ Added file_name column to messages table.");
    } catch (err) {
        console.error("❌ Error adding column:", err);
    } finally {
        process.exit();
    }
};

addColumn();
