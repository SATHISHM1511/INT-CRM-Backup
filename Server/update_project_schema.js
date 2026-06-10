
import pool from "./config/pgPool.js";

const updateSchema = async () => {
    try {
        console.log("Checking schema...");

        // 1. Project Documents (Should exist, but verify)
        await pool.query(`
      CREATE TABLE IF NOT EXISTS project_documents (
        id SERIAL PRIMARY KEY,
        project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
        file_name VARCHAR(255),
        file_path TEXT,
        file_type VARCHAR(100),
        uploaded_by_name VARCHAR(100),
        uploaded_at TIMESTAMP DEFAULT NOW()
      );
    `);
        console.log("Verified project_documents table.");

        // 2. Project Replies (Discussion)
        // - Visible to all members.
        // - Postable by Admin & Team Lead.
        await pool.query(`
        CREATE TABLE IF NOT EXISTS project_replies (
            id SERIAL PRIMARY KEY,
            project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
            user_id INTEGER, 
            user_name VARCHAR(100),
            role VARCHAR(50), -- 'admin', 'employee' (TL?)
            message TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT NOW()
        );
    `);
        console.log("Created/Verified project_replies table.");

    } catch (err) {
        console.error("Schema Update Error:", err);
    } finally {
        pool.end();
    }
};

updateSchema();
