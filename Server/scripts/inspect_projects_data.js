import pgPool from "../config/pgPool.js";

(async () => {
    try {
        const res = await pgPool.query(`SELECT id, title, status FROM projects LIMIT 10`);
        console.log("Projects Sample:", res.rows);

        const count = await pgPool.query(`
      SELECT 
        COUNT(*) as total,
        COUNT(CASE WHEN status = 'In Progress' THEN 1 END) as in_progress,
        COUNT(CASE WHEN status = 'Completed' THEN 1 END) as completed
      FROM projects
    `);
        console.log("Project Stats:", count.rows[0]);

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
