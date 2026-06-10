import { Client } from 'pg';

const client = new Client({
    user: process.env.DB_USER || 'postgres',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'crm_db',
    password: process.env.DB_PASSWORD || 'password', // Assumes local standard, will just use pg pool if possible
    port: process.env.DB_PORT || 5432,
});

async function addColumns() {
    await client.connect();
    try {
        await client.query(`
      ALTER TABLE employee_leaves 
      ADD COLUMN IF NOT EXISTS auto_deducted BOOLEAN DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS deduction_type VARCHAR(255),
      ADD COLUMN IF NOT EXISTS deduction_amount FLOAT;
    `);
        console.log("Columns added successfully");
    } catch (err) {
        console.error("Error adding columns:", err);
    } finally {
        await client.end();
    }
}

addColumns();
