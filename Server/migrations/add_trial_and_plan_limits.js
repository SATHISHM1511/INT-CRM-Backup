// migrations/add_trial_and_plan_limits.js
// Run this ONCE to add trial and plan limit columns to the admins table.
// Existing rows are NOT affected (columns default to NULL so old companies skip all trial logic).

import pgPool from "../config/pgPool.js";

const db = pgPool;

async function runMigration() {
    const client = await db.connect();
    try {
        await client.query("BEGIN");

        // ────────────────────────────────────────────────
        // 1. Add trial tracking columns to admins table
        // ────────────────────────────────────────────────
        const alterAdmins = `
      ALTER TABLE admins
        ADD COLUMN IF NOT EXISTS company_created_at   TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS trial_ends_at        TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS plan_status          VARCHAR(20) DEFAULT NULL,
        ADD COLUMN IF NOT EXISTS max_admins           INTEGER     DEFAULT NULL,
        ADD COLUMN IF NOT EXISTS max_employees        INTEGER     DEFAULT NULL;
    `;
        await client.query(alterAdmins);
        console.log("✅ Altered admins table – trial & plan limit cols added.");

        await client.query("COMMIT");
        console.log("✅ Migration complete.");
    } catch (err) {
        await client.query("ROLLBACK");
        console.error("❌ Migration failed:", err.message);
        throw err;
    } finally {
        client.release();
        process.exit(0);
    }
}

runMigration();
