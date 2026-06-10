import pgPool from "../config/pgPool.js";

const checkToday = async () => {
    try {
        console.log("Checking data for TODAY (CURRENT_DATE)...");

        // Time Logs
        const logs = await pgPool.query(`
      SELECT COUNT(*) FROM time_logs WHERE login_time::date = CURRENT_DATE
    `);
        console.log(`TimeLogs Today: ${logs.rows[0].count}`);

        // Tasks
        const tasks = await pgPool.query(`
      SELECT COUNT(*) FROM tasks WHERE created_at::date = CURRENT_DATE
    `);
        console.log(`Tasks Created Today: ${tasks.rows[0].count}`);

        // Projects (Total)
        const projects = await pgPool.query(`SELECT COUNT(*) FROM projects`);
        console.log(`Total Projects: ${projects.rows[0].count}`);

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

checkToday();
