
import pool from "./config/pgPool.js";

const run = async () => {
    try {
        console.log("Adding updated_at column to project_tasks...");
        await pool.query("ALTER TABLE project_tasks ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW();");
        console.log("Column updated_at added or already exists.");
    } catch (err) {
        console.error("Error adding column:", err);
    } finally {
        process.exit();
    }
};

run();
