import pool from "./config/pgPool.js";

const checkUsersSchema = async () => {
    try {
        console.log("🔍 Checking users table schema...");
        const result = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'users' AND column_name = 'id';
    `);
        console.log("Users ID type:", result.rows[0]);
    } catch (err) {
        console.error("❌ Error checking users schema:", err);
    } finally {
        pool.end();
    }
};

checkUsersSchema();
