
import pool from "../config/pgPool.js";

const addStatus = async () => {
    try {
        console.log("🔨 Adding status column to messages...");
        await pool.query(`ALTER TABLE messages ADD COLUMN IF NOT EXISTS status VARCHAR(50)`);
        console.log("✅ Status column added!");
    } catch (err) {
        console.error("❌ Error:", err);
    } finally {
        pool.end();
    }
};

addStatus();
