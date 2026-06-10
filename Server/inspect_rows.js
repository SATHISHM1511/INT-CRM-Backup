import pool from './config/pgPool.js';
try {
    const res = await pool.query("SELECT * FROM meeting_recordings ORDER BY id DESC LIMIT 5");
    console.log(JSON.stringify(res.rows, null, 2));
} catch (e) {
    console.error(e);
} finally {
    process.exit(0);
}
