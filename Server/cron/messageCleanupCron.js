import cron from "node-cron";
import pool from "../config/pgPool.js";

/**
 * 🗑️ AUTO MESSAGE CLEANUP CRON
 * ─────────────────────────────────────────────────────────────
 * Runs DAILY at 01:00 AM.
 * Deletes notifications and EOD reports older than 7 days.
 *
 * COMPANY ISOLATION:
 *   - Processes each company independently.
 *   - Deletes only records that belong to that company's users.
 *   - A company's cleanup NEVER touches another company's data.
 *
 * TABLES CLEANED:
 *   1. notification_targets  — per-user notification rows (7-day TTL)
 *   2. notifications         — base notification records with no remaining targets
 *   3. eod_reports           — EOD report rows (7-day TTL)
 */
export const startMessageCleanupCron = () => {
    console.log("🗑️  Message Cleanup Cron Initialized (Runs Daily at 01:00 AM)");

    // Run every day at 01:00 AM
    cron.schedule("0 1 * * *", async () => {
        console.log("🗑️  [MessageCleanup] Starting 7-day message auto-deletion...");

        try {
            // ── Step 1: Fetch all distinct company names ──────────────────
            const companiesRes = await pool.query(`
                SELECT DISTINCT company_name FROM (
                    SELECT company_name FROM admins    WHERE company_name IS NOT NULL
                    UNION
                    SELECT company_name FROM employees WHERE company_name IS NOT NULL
                ) AS all_companies
                ORDER BY company_name
            `);

            const companies = companiesRes.rows.map(r => r.company_name);
            console.log(`[MessageCleanup] 🏢 Found ${companies.length} companies to process.`);

            for (const company_name of companies) {
                console.log(`[MessageCleanup] ── Processing company: "${company_name}" ──`);

                // ── Step 2: Delete old notification_targets for this company ──
                // A notification_target belongs to this company if it was created
                // by a user (admin/employee) of this company.
                const targetResult = await pool.query(
                    `DELETE FROM notification_targets nt
                     USING notifications n
                     WHERE nt.notification_id = n.id
                       AND nt.created_at < NOW() - INTERVAL '7 days'
                       AND n.created_by IN (
                           SELECT email FROM admins    WHERE company_name = $1
                           UNION
                           SELECT email FROM employees WHERE company_name = $1
                       )`,
                    [company_name]
                );

                if (targetResult.rowCount > 0) {
                    console.log(`   ✅ [${company_name}] Deleted ${targetResult.rowCount} old notification_targets.`);
                } else {
                    console.log(`   ℹ️  [${company_name}] No notification_targets older than 7 days.`);
                }

                // ── Step 3: Delete orphaned notifications (no targets left) ──
                // Also enforce a hard 7-day cap on the parent notification rows.
                const notifResult = await pool.query(
                    `DELETE FROM notifications n
                     WHERE n.created_at < NOW() - INTERVAL '7 days'
                       AND n.created_by IN (
                           SELECT email FROM admins    WHERE company_name = $1
                           UNION
                           SELECT email FROM employees WHERE company_name = $1
                       )
                       AND NOT EXISTS (
                           SELECT 1 FROM notification_targets nt
                           WHERE nt.notification_id = n.id
                       )`,
                    [company_name]
                );

                if (notifResult.rowCount > 0) {
                    console.log(`   ✅ [${company_name}] Deleted ${notifResult.rowCount} orphaned notifications.`);
                } else {
                    console.log(`   ℹ️  [${company_name}] No orphaned notifications to clean.`);
                }

                // ── Step 4: Delete old EOD reports for this company ──────────
                const eodResult = await pool.query(
                    `DELETE FROM eod_reports
                     WHERE created_at < NOW() - INTERVAL '7 days'
                       AND company_name = $1`,
                    [company_name]
                );

                if (eodResult.rowCount > 0) {
                    console.log(`   ✅ [${company_name}] Deleted ${eodResult.rowCount} old EOD reports.`);
                } else {
                    console.log(`   ℹ️  [${company_name}] No EOD reports older than 7 days.`);
                }
            }

            console.log("🏁 [MessageCleanup] Auto-deletion completed for all companies.");

        } catch (err) {
            console.error("❌ [MessageCleanup] Critical error during cleanup:", err);
        }
    });
};
