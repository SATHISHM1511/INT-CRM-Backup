import pool from './config/pgPool.js';
try {
    const res = await pool.query(
        `INSERT INTO meeting_recordings 
          (meeting_id, file_path, file_name, uploaded_by, company_name, transcript_text, captions_text, uploaded_at)
         VALUES ($1, 'N/A', $2, $3, $4, 'N/A', 'Test Caption', NOW()) RETURNING id`,
        [null, 'test_insertion.txt', 'test@example.com', 'Insolvency']
    );
    console.log("Success! Inserted row ID:", res.rows[0].id);
    await pool.query("DELETE FROM meeting_recordings WHERE id = $1", [res.rows[0].id]);
    console.log("Cleanup: Deleted test row.");
} catch (e) {
    console.error("Insertion failed:", e);
} finally {
    process.exit(0);
}
