import pgPool from "../config/pgPool.js";

(async () => {
    try {
        console.log("Inspecting NON-EMAIL constraints for employees table...");
        const res = await pgPool.query(`
      SELECT conname, pg_get_constraintdef(c.oid)
      FROM pg_constraint c
      WHERE conrelid = 'employees'::regclass
      AND pg_get_constraintdef(c.oid) NOT LIKE '%(email)%'
    `);

        console.log(res.rows);

        console.log("Checking column lengths...");
        const res2 = await pgPool.query(`
        SELECT column_name, character_maximum_length 
        FROM information_schema.columns 
        WHERE table_name = 'employees';
    `);
        console.log(res2.rows);

        process.exit(0);
    } catch (err) {
        console.error("Error:", err);
        process.exit(1);
    }
})();
