
import pool from "./config/pgPool.js";

const fix = async () => {
    try {
        console.log("Fixing DB Schema...");

        // 1. notification_targets
        console.log("Fixing notification_targets...");
        await pool.query(`CREATE SEQUENCE IF NOT EXISTS notification_targets_id_seq;`);

        // Check if default exists first? Or just force set.
        await pool.query(`
            ALTER TABLE notification_targets 
            ALTER COLUMN id SET DEFAULT nextval('notification_targets_id_seq');
        `);
        console.log("Fixed notification_targets.id default.");

        // Sync sequence
        await pool.query(`SELECT setval('notification_targets_id_seq', (SELECT COALESCE(MAX(id), 0) + 1 FROM notification_targets));`);

        // 2. task_assignees
        console.log("Fixing task_assignees...");
        await pool.query(`CREATE SEQUENCE IF NOT EXISTS task_assignees_id_seq;`);
        await pool.query(`
            ALTER TABLE task_assignees 
            ALTER COLUMN id SET DEFAULT nextval('task_assignees_id_seq');
        `);
        console.log("Fixed task_assignees.id default.");

        // Sync sequence
        await pool.query(`SELECT setval('task_assignees_id_seq', (SELECT COALESCE(MAX(id), 0) + 1 FROM task_assignees));`);

        console.log("✅ Sequences synced and defaults set.");

    } catch (e) {
        console.error("❌ Fix Error:", e);
    } finally {
        pool.end();
    }
};

fix();
