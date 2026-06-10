
import pool from "./config/pgPool.js";

const migrateDB = async () => {
    try {
        console.log("Truncating cmr_reports to clean slate...");
        await pool.query("TRUNCATE TABLE cmr_reports;");

        console.log("Adding company_name to cmr_reports...");
        await pool.query("ALTER TABLE cmr_reports ADD COLUMN IF NOT EXISTS company_name VARCHAR(255);");

        console.log("Dropping constraints...");
        const constraints = await pool.query(`
            SELECT conname
            FROM pg_constraint
            WHERE conrelid = 'cmr_reports'::regclass
            AND contype = 'u';
        `);

        for (const row of constraints.rows) {
            console.log(`Dropping constraint: ${row.conname}`);
            await pool.query(`ALTER TABLE cmr_reports DROP CONSTRAINT "${row.conname}" CASCADE`);
        }

        console.log("Adding new composite unique constraint (report_date, company_name)...");
        await pool.query("ALTER TABLE cmr_reports ADD CONSTRAINT unique_company_date UNIQUE (report_date, company_name);");

        console.log("✅ Migration complete.");
    } catch (e) {
        console.error("Migration failed:", e);
    } finally {
        pool.end();
    }
};

migrateDB();
