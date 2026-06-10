
import pool from "./config/pgPool.js";

const migrateDB = async () => {
    try {
        console.log("Adding company_name to cmr_reports...");
        await pool.query("ALTER TABLE cmr_reports ADD COLUMN IF NOT EXISTS company_name VARCHAR(255);");

        console.log("Dropping old constraint on report_date...");
        // valid way to drop unique constraint if we don't know the name is to blindly try common names or query system catalog, 
        // but for now let's hope it's standard or just drop the index if it's an index.
        // The ON CONFLICT (report_date) relies on a unique index/constraint.
        // Let's find it.

        const constraints = await pool.query(`
            SELECT conname
            FROM pg_constraint
            WHERE conrelid = 'cmr_reports'::regclass
            AND contype = 'u';
        `);

        for (const row of constraints.rows) {
            console.log(`Dropping constraint: ${row.conname}`);
            await pool.query(`ALTER TABLE cmr_reports DROP CONSTRAINT "${row.conname}"`);
        }

        // Also check for unique indexes that aren't constraints (though ON CONFLICT usually works with either)
        const indexes = await pool.query(`
            SELECT indexname 
            FROM pg_indexes 
            WHERE tablename = 'cmr_reports' 
            AND indexdef LIKE '%UNIQUE%';
        `);

        for (const row of indexes.rows) {
            console.log(`Dropping unique index: ${row.indexname}`);
            await pool.query(`DROP INDEX IF EXISTS "${row.indexname}"`);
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
