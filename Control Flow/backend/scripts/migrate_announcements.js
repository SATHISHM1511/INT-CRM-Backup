
const pool = require("../config/db");

async function migrate() {
    try {
        console.log("Migrating announcements table...");

        // Add scheduled_at
        await pool.query("ALTER TABLE announcements ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMP");

        // Add published_at
        await pool.query("ALTER TABLE announcements ADD COLUMN IF NOT EXISTS published_at TIMESTAMP");

        console.log("Migration complete.");
    } catch (err) {
        console.error("Migration failed:", err);
    } finally {
        pool.end(); // Close connection
    }
}

migrate();
