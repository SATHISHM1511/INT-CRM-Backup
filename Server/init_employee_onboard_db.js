import pool from "./config/pgPool.js";

const createTableQuery = `
  CREATE TABLE IF NOT EXISTS employee_onboard (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    personal_email VARCHAR(255) NOT NULL,
    company_email_password VARCHAR(255) NOT NULL,
    website_pass VARCHAR(255) NOT NULL,
    onboarded BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
`;

const initDB = async () => {
    try {
        await pool.query(createTableQuery);
        console.log("✅ employee_onboard table created successfully");
    } catch (err) {
        console.error("❌ Error creating table:", err);
    } finally {
        pool.end();
    }
};

initDB();
