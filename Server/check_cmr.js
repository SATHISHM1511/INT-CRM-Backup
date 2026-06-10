
import pool from "./config/pgPool.js";

const checkTable = async (table) => {
    try {
        const res = await pool.query(`
            SELECT column_name, data_type 
            FROM information_schema.columns 
            WHERE table_name = '${table}';
        `);
        console.log(`\n--- TABLE: ${table} ---`);
        res.rows.forEach(r => console.log(`${r.column_name} (${r.data_type})`));
    } catch (e) {
        console.error(e);
    }
};

(async () => {
    await checkTable('cmr_reports');
    process.exit();
})();
