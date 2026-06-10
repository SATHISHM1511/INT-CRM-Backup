
import pgPool from "./config/pgPool.js";
import dotenv from "dotenv";
dotenv.config();

const dumpColumns = async () => {
    try {
        const tables = ['devices', 'employee_device_binding', 'employees'];
        for (const table of tables) {
            const res = await pgPool.query(`
                SELECT column_name, data_type 
                FROM information_schema.columns 
                WHERE table_name = $1
            `, [table]);
            console.log(`\n--- TABLE: ${table} ---`);
            res.rows.forEach(r => console.log(`${r.column_name} (${r.data_type})`));
        }
        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

dumpColumns();
