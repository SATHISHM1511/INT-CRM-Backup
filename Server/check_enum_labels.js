import pool from './config/pgPool.js';

async function checkEnumLabels() {
    try {
        const res = await pool.query(`
            SELECT enumlabel 
            FROM pg_enum 
            JOIN pg_type ON pg_enum.enumtypid = pg_type.oid 
            WHERE pg_type.typname = 'enum_user_module_statuses_role'
        `);
        console.log("ENUM LABELS:", JSON.stringify(res.rows.map(r => r.enumlabel), null, 2));
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkEnumLabels();
