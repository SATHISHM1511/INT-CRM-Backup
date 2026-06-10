import pool from "./config/pgPool.js";

const updateChatTables = async () => {
  try {
    console.log("🔧 Updating chat tables for roles...");

    // Messages Table
    await pool.query(`
      ALTER TABLE messages 
      ADD COLUMN IF NOT EXISTS sender_role VARCHAR(50) DEFAULT 'employee',
      ADD COLUMN IF NOT EXISTS recipient_role VARCHAR(50);
    `);

    // Group Members Table
    await pool.query(`
      ALTER TABLE group_members 
      ADD COLUMN IF NOT EXISTS user_role VARCHAR(50) DEFAULT 'employee';
    `);

    // Drop existing PK and add role to PK for group_members
    await pool.query(`
      ALTER TABLE group_members DROP CONSTRAINT IF EXISTS group_members_pkey;
      ALTER TABLE group_members ADD PRIMARY KEY (group_id, user_id, user_role);
    `);

    console.log("✅ Chat tables updated successfully!");
  } catch (err) {
    console.error("❌ Error updating chat tables:", err);
  } finally {
    pool.end();
  }
};

updateChatTables();
