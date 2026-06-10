import pool from "./config/pgPool.js";

async function createTable() {
    try {
        await pool.query(`
      CREATE TABLE IF NOT EXISTS project_documents (
        id SERIAL PRIMARY KEY,
        project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
        file_name VARCHAR(255) NOT NULL,
        file_path VARCHAR(500) NOT NULL,
        file_type VARCHAR(50),
        uploaded_by_name VARCHAR(100),
        uploaded_at TIMESTAMP DEFAULT NOW()
      );
    `);
        console.log("✅ project_documents table created!");
        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

createTable();
