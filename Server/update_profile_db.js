import pool from "./config/pgPool.js";

const updateQuery = `
ALTER TABLE employee_profiles ADD COLUMN IF NOT EXISTS location VARCHAR(255);
ALTER TABLE employee_profiles ADD COLUMN IF NOT EXISTS skills TEXT;
`;

const run = async () => {
    try {
        await pool.query(updateQuery);
        console.log("✅ employee_profiles table updated successfully!");
    } catch (err) {
        console.error("❌ Error updating table:", err);
    } finally {
        pool.end();
    }
};

run();
