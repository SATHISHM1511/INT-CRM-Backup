import pool from "./config/pgPool.js";

const createChatTables = async () => {
    try {
        console.log("🔨 Creating chat tables...");

        // Messages Table
        await pool.query(`
      CREATE TABLE IF NOT EXISTS messages (
        id SERIAL PRIMARY KEY,
        sender_id INT NOT NULL,
        recipient_id INT, -- Nullable for group chats
        group_id INT,     -- Nullable for private chats
        content TEXT,
        file_url TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

        // Chat Groups Table
        await pool.query(`
      CREATE TABLE IF NOT EXISTS chat_groups (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        creator_id INT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

        // Group Members Table
        await pool.query(`
      CREATE TABLE IF NOT EXISTS group_members (
        group_id INT NOT NULL,
        user_id INT NOT NULL,
        joined_at TIMESTAMP DEFAULT NOW(),
        PRIMARY KEY (group_id, user_id),
        FOREIGN KEY (group_id) REFERENCES chat_groups(id) ON DELETE CASCADE
      );
    `);

        console.log("✅ Chat tables created successfully!");
    } catch (err) {
        console.error("❌ Error creating chat tables:", err);
    } finally {
        pool.end();
    }
};

createChatTables();
