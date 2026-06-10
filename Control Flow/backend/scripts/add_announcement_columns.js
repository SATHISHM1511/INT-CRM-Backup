
const pool = require('../config/db');

async function addColumns() {
    try {
        const client = await pool.connect();
        console.log("Connected to DB...");

        // Check if columns exist
        const checkQuery = `
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name = 'announcements' 
            AND column_name IN ('name', 'company_name');
        `;
        const res = await client.query(checkQuery);

        const existingColumns = res.rows.map(row => row.column_name);

        if (!existingColumns.includes('name')) {
            await client.query(`ALTER TABLE announcements ADD COLUMN name VARCHAR(255);`);
            console.log("Added 'name' column.");
        } else {
            console.log("'name' column already exists.");
        }

        if (!existingColumns.includes('company_name')) {
            await client.query(`ALTER TABLE announcements ADD COLUMN company_name VARCHAR(255);`);
            console.log("Added 'company_name' column.");
        } else {
            console.log("'company_name' column already exists.");
        }

        client.release();
        console.log("Schema update complete.");
        process.exit(0);

    } catch (err) {
        console.error("Error updating schema:", err);
        process.exit(1);
    }
}

addColumns();
