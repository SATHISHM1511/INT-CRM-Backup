
import pgPool from "../config/pgPool.js";

const createCompanySettingsTable = async () => {
    try {
        await pgPool.connect();
        console.log("Connected to DB, creating table...");

        const query = `
            CREATE TABLE IF NOT EXISTS company_settings (
                id SERIAL PRIMARY KEY,
                company_name VARCHAR(255) UNIQUE NOT NULL,
                idle_timeout_minutes INTEGER DEFAULT 15,
                morning_break_start TIME DEFAULT '11:00:00',
                morning_break_end TIME DEFAULT '11:15:00',
                lunch_break_start TIME DEFAULT '13:00:00',
                lunch_break_end TIME DEFAULT '13:45:00',
                evening_break_start TIME DEFAULT '16:15:00',
                evening_break_end TIME DEFAULT '16:30:00',
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            );
        `;

        await pgPool.query(query);
        console.log("✅ company_settings table created successfully.");
        process.exit(0);
    } catch (err) {
        console.error("❌ Error creating table:", err);
        process.exit(1);
    }
};

createCompanySettingsTable();
