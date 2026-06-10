import pool from "./config/pgPool.js";
import fs from "fs";

const getAdmin = async () => {
    try {
        const res = await pool.query("SELECT email, password FROM admins LIMIT 1");
        const content = `EMAIL: ${res.rows[0].email}\nPASSWORD: ${res.rows[0].password}`;
        fs.writeFileSync("admin_creds.txt", content);
        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

getAdmin();
