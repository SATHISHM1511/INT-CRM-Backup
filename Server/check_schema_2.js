
import pgPool from "./config/pgPool.js";
import dotenv from "dotenv";
dotenv.config();

const checkSchema = async () => {
    try {
        const res1 = await pgPool.query(`SELECT * FROM employee_device_binding LIMIT 1`);
        console.log("BINDING ROW:", res1.rows[0]);

        const res2 = await pgPool.query(`SELECT * FROM employees LIMIT 1`);
        console.log("EMPLOYEE ROW:", res2.rows[0]);

        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

checkSchema();
