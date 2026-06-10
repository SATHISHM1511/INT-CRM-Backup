import pool from './config/pgPool.js';
try {
    const res = await pool.query("SELECT * FROM meeting_recordings LIMIT 1");
    if (res.rows.length > 0) {
        console.log(Object.keys(res.rows[0]));
    } else {
        const cols = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'meeting_recordings'");
        console.log(cols.rows.map(r => r.column_name));
    }
} catch (e) {
    console.error(e);
} finally {
    process.exit(0);
}
