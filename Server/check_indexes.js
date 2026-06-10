import pool from './config/pgPool.js';

async function checkIndexes() {
    try {
        const res = await pool.query(`
            SELECT indexname, indexdef 
            FROM pg_indexes 
            WHERE tablename = 'user_module_statuses'
        `);
        console.log("INDEXES:", JSON.stringify(res.rows, null, 2));
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkIndexes();
