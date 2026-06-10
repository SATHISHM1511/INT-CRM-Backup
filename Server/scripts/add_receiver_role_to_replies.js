
import pool from "../config/pgPool.js";

const addReceiverRole = async () => {
    try {
        console.log("Checking project_replies schema...");

        // Check if column exists
        const res = await pool.query(`
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name='project_replies' AND column_name='receiver_role'
        `);

        if (res.rowCount === 0) {
            console.log("Adding receiver_role column...");
            await pool.query(`
                ALTER TABLE project_replies 
                ADD COLUMN receiver_role VARCHAR(50);
            `);
            console.log("✅ receiver_role column added successfully.");
        } else {
            console.log("ℹ️ receiver_role column already exists.");
        }

    } catch (err) {
        console.error("❌ Schema Update Error:", err);
    } finally {
        pool.end();
    }
};

addReceiverRole();
