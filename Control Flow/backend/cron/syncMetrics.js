const cron = require("node-cron");
const pool = require("../config/db");
const crmService = require("../services/crmService");

const startMetricsSync = (io, pool) => {
    console.log("⏰ Metrics Sync Cron Job Started (Every 5 minutes)");

    cron.schedule("*/5 * * * *", async () => {
        console.log("🔄 Syncing CRM Metrics...");
        try {
            const stats = await crmService.getSystemStats();

            if (stats) {
                // 1. Save to DB
                const { total_users, active_users, total_companies, storage_usage_gb } = stats;
                const result = await pool.query(
                    `INSERT INTO crm_metrics_log (total_users, active_users, total_companies, storage_usage_gb) 
                     VALUES ($1, $2, $3, $4) RETURNING *`,
                    [total_users || 0, active_users || 0, total_companies || 0, storage_usage_gb || 0]
                );

                const newLog = result.rows[0];
                console.log("✅ Metrics Synced:", newLog.id);

                // 2. Emit Real-Time Update
                io.emit("dashboard-metrics-updated", newLog);
            }
        } catch (err) {
            console.error("❌ Metrics Sync Failed:", err.message);
        }
    });
};

module.exports = startMetricsSync;
