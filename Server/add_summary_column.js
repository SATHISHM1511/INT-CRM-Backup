
import pool from './config/pgPool.js';

const addSummaryColumn = async () => {
    try {
        console.log("Checking for summary_text column in meeting_recordings table...");
        const checkRes = await pool.query(`
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name='meeting_recordings' AND column_name='summary_text';
        `);

        if (checkRes.rows.length === 0) {
            console.log("Adding summary_text column...");
            await pool.query(`ALTER TABLE meeting_recordings ADD COLUMN summary_text TEXT;`);
            console.log("Column added successfully.");
        } else {
            console.log("Column summary_text already exists.");
        }
        process.exit(0);
    } catch (err) {
        console.error("Error adding column:", err);
        process.exit(1);
    }
};

addSummaryColumn();
