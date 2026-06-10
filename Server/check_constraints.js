import pool from './config/pgPool.js';
try {
    const res = await pool.query("SELECT column_name, is_nullable FROM information_schema.columns WHERE table_name = 'meeting_recordings'");
    console.log(JSON.stringify(res.rows, null, 2));
} catch (e) {
    console.error(e);
} finally {
    process.exit(0);
}
