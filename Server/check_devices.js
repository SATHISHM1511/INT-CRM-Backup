
import pgPool from "./config/pgPool.js";
import dotenv from "dotenv";
dotenv.config();

const checkSchema = async () => {
    try {
        const res = await pgPool.query(`SELECT * FROM devices LIMIT 1`);
        console.log("DEVICES ROW:", res.rows[0]);
        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

checkSchema();
