
import pgPool from "../config/pgPool.js";

async function createTable() {
    try {
        console.log("Connecting to DB...");
        // Ensure connection
        try {
            await pgPool.query('SELECT NOW()');
        } catch (e) {
            console.log("Reconnecting...", e.message);
            // pgPool should auto connect but let's be safe
        }

        const createQuery = `
            CREATE TABLE IF NOT EXISTS super_admin_announcements (
                id SERIAL PRIMARY KEY,
                announcement_title TEXT NOT NULL,
                message TEXT NOT NULL,
                name TEXT NOT NULL,
                company_name TEXT NOT NULL,
                audience TEXT DEFAULT 'ALL',
                status VARCHAR(50) DEFAULT 'Active',
                priority VARCHAR(50) DEFAULT 'Info',
                views INTEGER DEFAULT 0,
                created_by_admin_id INTEGER,
                created_at TIMESTAMP DEFAULT NOW(),
                scheduled_at TIMESTAMP
            );
        `;

        await pgPool.query(createQuery);
        console.log("✅ Table 'super_admin_announcements' created successfully in Skandax_db.");
        process.exit(0);

    } catch (err) {
        console.error("❌ Error creating table:", err);
        process.exit(1);
    }
}

createTable();
