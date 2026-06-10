
const pool = require("../config/db");

async function fixDates() {
    try {
        console.log("Fixing announcement dates...");

        // Active -> published_at
        await pool.query("UPDATE announcements SET published_at = created_at WHERE status = 'Active' AND published_at IS NULL");

        // Scheduled -> scheduled_at
        await pool.query("UPDATE announcements SET scheduled_at = created_at + INTERVAL '1 day' WHERE status = 'Scheduled' AND scheduled_at IS NULL");

        console.log("Dates fixed.");
    } catch (err) {
        console.error("Fix failed:", err);
    } finally {
        pool.end();
    }
}

fixDates();
