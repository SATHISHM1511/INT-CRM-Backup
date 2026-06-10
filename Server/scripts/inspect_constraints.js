import pgPool from "../config/pgPool.js";

(async () => {
    try {
        console.log("Inspecting constraints for employees table...");
        const res = await pgPool.query(`
      SELECT conname, pg_get_constraintdef(c.oid)
      FROM pg_constraint c
      JOIN pg_namespace n ON n.oid = c.connamespace
      WHERE conrelid = 'employees'::regclass
    `);

        console.log(res.rows);
        process.exit(0);
    } catch (err) {
        console.error("Error:", err);
        process.exit(1);
    }
})();
