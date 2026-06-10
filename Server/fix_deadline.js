
import pool from "./config/pgPool.js";

const fixDeadline = async () => {
    try {
        console.log("Fixing tasks table schema...");

        // Allow NULL for deadline
        await pool.query(`ALTER TABLE tasks ALTER COLUMN deadline DROP NOT NULL;`);
        console.log("✅ tasks.deadline: DROP NOT NULL applied.");
    } catch (e) {
        console.error("❌ Fix Error:", e);
    } finally {
        pool.end();
    }
};

fixDeadline();
