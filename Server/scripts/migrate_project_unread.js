
import pool from "../config/pgPool.js";

const migrate = async () => {
    try {
        console.log("Started migration...");

        // Add columns if they don't exist
        await pool.query(`
      ALTER TABLE project_replies 
      ADD COLUMN IF NOT EXISTS unread_by_admin BOOLEAN DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS unread_by_employee BOOLEAN DEFAULT FALSE
    `);

        console.log("Added columns successfully.");
        process.exit(0);
    } catch (err) {
        console.error("Migration failed:", err);
        process.exit(1);
    }
};

migrate();
