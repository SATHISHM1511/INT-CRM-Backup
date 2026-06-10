import pgPool from "../config/pgPool.js";

(async () => {
    try {
        console.log("Testing Projects Access...");

        // 1. Simple Select
        try {
            const res = await pgPool.query("SELECT * FROM projects LIMIT 1");
            console.log("Simple Select Success. Rows:", res.rows.length);
            if (res.rows.length > 0) console.log("Row 1:", res.rows[0]);
        } catch (e) {
            console.error("Simple Select Failed:", e.message);
        }

        // 2. Count Query
        try {
            const res = await pgPool.query(`
        SELECT 
          COUNT(*) as total,
          COUNT(CASE WHEN status = 'In Progress' THEN 1 END) as in_progress,
          COUNT(CASE WHEN status = 'Completed' THEN 1 END) as completed
        FROM projects
      `);
            console.log("Count Query Success:", res.rows[0]);
        } catch (e) {
            console.error("Count Query Failed:", e.message);
        }

        process.exit(0);
    } catch (err) {
        console.error("General Error:", err);
        process.exit(1);
    }
})();
