import pool from './config/pgPool.js';

async function checkStatus() {
    try {
        const res = await pool.query("SELECT * FROM user_module_statuses WHERE user_id = 1");
        console.log("DB DATA for User 1:", JSON.stringify(res.rows, null, 2));
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkStatus();
