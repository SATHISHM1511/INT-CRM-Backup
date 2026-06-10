
import pool from "../config/pgPool.js";

const migrate = async () => {
    try {
        console.log("Adding duration column to meeting_recordings...");
        await pool.query(`
            ALTER TABLE meeting_recordings 
            ADD COLUMN IF NOT EXISTS duration VARCHAR(20) DEFAULT '00:00:00';
        `);
        console.log("✅ Column 'duration' added successfully.");
        process.exit(0);
    } catch (err) {
        console.error("❌ Migration failed:", err);
        process.exit(1);
    }
};

migrate();
