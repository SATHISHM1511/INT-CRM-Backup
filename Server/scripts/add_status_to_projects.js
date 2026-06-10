import pgPool from "../config/pgPool.js";

(async () => {
    try {
        await pgPool.query(`
      ALTER TABLE projects 
      ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'In Progress'
    `);
        console.log("✅ Added 'status' column to projects table");
        process.exit(0);
    } catch (err) {
        console.error("❌ Error adding column:", err);
        process.exit(1);
    }
})();
