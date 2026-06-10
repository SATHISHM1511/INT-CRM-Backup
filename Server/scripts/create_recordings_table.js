
import pool from '../config/pgPool.js';

const createTableQuery = `
CREATE TABLE IF NOT EXISTS meeting_recordings (
    id SERIAL PRIMARY KEY,
    meeting_id INTEGER REFERENCES meetings(id) ON DELETE CASCADE,
    file_path TEXT NOT NULL,
    file_name TEXT NOT NULL,
    transcript_text TEXT,
    company_name TEXT,
    uploaded_by TEXT, -- email or name
    uploaded_at TIMESTAMP DEFAULT NOW()
);
`;

const run = async () => {
    try {
        await pool.query(createTableQuery);
        console.log("meeting_recordings table created successfully.");
        process.exit(0);
    } catch (err) {
        console.error("Error creating table:", err);
        process.exit(1);
    }
};

run();
