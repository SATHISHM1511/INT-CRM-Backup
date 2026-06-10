import pool from "./config/pgPool.js";
import bcrypt from "bcryptjs";

const resetPass = async () => {
    try {
        const hash = await bcrypt.hash("admin123", 10);
        await pool.query("UPDATE admins SET password = $1 WHERE email = 'sathishsathish1511@gmail.com'", [hash]);
        console.log("Password updated to admin123");
        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

resetPass();
