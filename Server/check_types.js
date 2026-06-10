import pool from './config/pgPool.js';

async function checkTypes() {
    try {
        const res = await pool.query(`
            SELECT typname 
            FROM pg_type 
            JOIN pg_namespace ON pg_type.typnamespace = pg_namespace.oid 
            WHERE nspname = 'public' AND typtype = 'e'
        `);
        console.log("USER TYPES:", JSON.stringify(res.rows.map(r => r.typname), null, 2));
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkTypes();
