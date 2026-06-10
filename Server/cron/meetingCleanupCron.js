
import cron from "node-cron";
import pool from "../config/pgPool.js";

/**
 * 🧹 AUTO-CLEANUP CRON
 * - Deletes meetings that ended more than 7 days ago.
 * - Assumes meeting duration is ~1 hour.
 * - Logic: Delete if start_time < (NOW - 7 days - 1 hour)
 */
export const startMeetingCleanupCron = () => {
    console.log("⏰ Meeting Cleanup Cron Initialized (Runs Daily at Midnight)");

    // Run every day at 00:00 (Midnight)
    cron.schedule("0 0 * * *", async () => {
        console.log("🧹 Running Daily Meeting Cleanup...");
        try {
            // Delete meetings started more than 7 days + 1 hour ago
            const result = await pool.query(`
                DELETE FROM meetings 
                WHERE meeting_time < NOW() - INTERVAL '7 days 1 hour'
            `);

            if (result.rowCount > 0) {
                console.log(`✅ Cleaned up ${result.rowCount} old meetings from database.`);
            } else {
                console.log("ℹ️ No old meetings found to cleanup.");
            }
        } catch (err) {
            console.error("❌ Error in Meeting Cleanup Cron:", err);
        }
    });
};
