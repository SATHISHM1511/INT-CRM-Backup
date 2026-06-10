
import pool from "./config/pgPool.js";

async function migrate() {
    try {
        console.log("Migrating employee_leaves table...");

        // Add admin_id if not exists
        await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='employee_leaves' AND column_name='admin_id') THEN
          ALTER TABLE employee_leaves ADD COLUMN admin_id VARCHAR(255);
        END IF;
      END
      $$;
    `);

        // Add admin_name if not exists
        await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='employee_leaves' AND column_name='admin_name') THEN
          ALTER TABLE employee_leaves ADD COLUMN admin_name VARCHAR(255);
        END IF;
      END
      $$;
    `);

        // Add company_name if not exists
        await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='employee_leaves' AND column_name='company_name') THEN
          ALTER TABLE employee_leaves ADD COLUMN company_name VARCHAR(255);
        END IF;
      END
      $$;
    `);

        console.log("Migration complete.");
    } catch (err) {
        console.error("Migration failed:", err);
    } finally {
        pool.end();
    }
}

migrate();
