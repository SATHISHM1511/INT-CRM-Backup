import pool from './config/pgPool.js';

const checkSchema = async () => {
    try {
        console.log("Checking UserModuleStatus schema...");

        // 1. Check if table exists
        const tableCheck = await pool.query(`
            SELECT EXISTS (
                SELECT FROM information_schema.tables 
                WHERE table_name = 'user_module_statuses'
            );
        `);

        if (!tableCheck.rows[0].exists) {
            console.log("Table 'user_module_statuses' does not exist. Creating it...");
            await pool.query(`
                CREATE TABLE user_module_statuses (
                    id SERIAL PRIMARY KEY,
                    user_id VARCHAR(255) NOT NULL,
                    role VARCHAR(50) NOT NULL,
                    module VARCHAR(100) NOT NULL,
                    has_unread BOOLEAN DEFAULT FALSE,
                    created_at TIMESTAMP DEFAULT NOW(),
                    updated_at TIMESTAMP DEFAULT NOW(),
                    UNIQUE(user_id, role, module)
                );
            `);
            console.log("Table created.");
        } else {
            console.log("Table 'user_module_statuses' exists.");
        }

        // 2. Check Tasks columns for unread flags
        console.log("Checking Tasks table columns...");
        const taskCols = await pool.query(`
            SELECT column_name FROM information_schema.columns 
            WHERE table_name = 'tasks' AND column_name IN ('unread_by_admin', 'unread_by_employee');
        `);
        console.log("Found task columns:", taskCols.rows.map(r => r.column_name));

        // 3. Check Notification Targets
        console.log("Checking Notification Targets table...");
        const notifCheck = await pool.query(`
             SELECT EXISTS (
                SELECT FROM information_schema.tables 
                WHERE table_name = 'notification_targets'
            );
        `);
        if (notifCheck.rows[0].exists) {
            console.log("Notification Targets table exists.");
            const notifCols = await pool.query(`
                SELECT column_name FROM information_schema.columns 
                WHERE table_name = 'notification_targets' AND column_name = 'is_read';
            `);
            console.log("Found notification_targets columns:", notifCols.rows.map(r => r.column_name));
        } else {
            console.log("WARNING: Notification Targets table MISSING!");
        }

        console.log("Schema Verification Complete.");
        process.exit(0);

    } catch (err) {
        console.error("Schema Verification Error:", err);
        process.exit(1);
    }
};

checkSchema();
