import pool from "./config/pgPool.js";
import bcrypt from "bcryptjs";

const createAdmin = async () => {
    try {
        const hashedPassword = await bcrypt.hash("123456", 10);

        // Check if exists first
        const check = await pool.query("SELECT * FROM admins WHERE email = $1", ["admin@example.com"]);
        if (check.rows.length > 0) {
            console.log("Admin already exists. Updating password.");
            await pool.query("UPDATE admins SET password = $1 WHERE email = $2", [hashedPassword, "admin@example.com"]);
        } else {
            console.log("Creating admin user...");
            await pool.query(
                "INSERT INTO admins (name, email, password, created_at) VALUES ($1, $2, $3, NOW())",
                ["Admin", "admin@example.com", hashedPassword]
            );
            console.log("✅ Admin user created.");
        }

    } catch (err) {
        console.error("Error creating admin:", err);
    } finally {
        await pool.end();
    }
};

createAdmin();
