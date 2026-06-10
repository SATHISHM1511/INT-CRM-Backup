
import pgPool from "./config/pgPool.js";
import dotenv from "dotenv";
dotenv.config();

const checkColumns = async () => {
    try {
        const res = await pgPool.query(`
            SELECT column_name, data_type 
            FROM information_schema.columns 
            WHERE table_name = 'employees'
        `);
        console.log("COLUMNS:", res.rows);
        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

checkColumns();
