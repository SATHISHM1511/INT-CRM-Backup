import pgPool from "../config/pgPool.js";
import bcrypt from "bcryptjs";

(async () => {
    try {
        const hashedPassword = await bcrypt.hash("admin123", 10);
        await pgPool.query("UPDATE admins SET password = $1 WHERE email = 'admin@example.com'", [hashedPassword]);
        console.log("✅ Admin password reset to 'admin123'");
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
