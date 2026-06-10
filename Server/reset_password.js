import pool from "./config/pgPool.js";
import bcrypt from "bcryptjs";

const resetPasswords = async () => {
    try {
        // 1. Reset Admin Password
        const hashedPassword = await bcrypt.hash("123456", 10);
        await pool.query("UPDATE admins SET password = $1 WHERE email = $2", [hashedPassword, "admin@example.com"]);
        console.log("✅ Admin password reset to '123456'");

        // 2. Reset Employee Password
        await pool.query("UPDATE employee_onboard SET website_pass = $1 WHERE email = $2", ["123456", "developer4@madeit.com"]);
        console.log("✅ Employee password reset to '123456'");

    } catch (err) {
        console.error("Error resetting passwords:", err);
    } finally {
        process.exit();
    }
};

resetPasswords();
