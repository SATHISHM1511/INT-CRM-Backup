import pool from './config/pgPool.js';
try {
    const res = await pool.query("SELECT id, file_name, captions_text FROM meeting_recordings WHERE file_name LIKE 'live_captions_%'");
    console.log(JSON.stringify(res.rows, null, 2));
} catch (e) {
    console.error(e);
} finally {
    process.exit(0);
}
