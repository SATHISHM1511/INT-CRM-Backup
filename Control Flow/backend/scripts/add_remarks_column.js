const pool = require('../config/db');

const addColumn = async () => {
    try {
        await pool.query("ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS admin_remarks TEXT;");
        console.log("Successfully added admin_remarks column to support_tickets table.");
    } catch (err) {
        console.error("Error adding column:", err);
    } finally {
        pool.end();
    }
};

addColumn();
