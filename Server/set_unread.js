import pool from './config/pgPool.js';

async function setUnread() {
    try {
        console.log("Setting projects unread to TRUE for user 1...");
        await pool.query(`
            UPDATE user_module_statuses 
            SET has_unread = TRUE, "updatedAt" = NOW() 
            WHERE user_id = 1 AND module = 'projects'
        `);
        console.log("Done.");
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

setUnread();
