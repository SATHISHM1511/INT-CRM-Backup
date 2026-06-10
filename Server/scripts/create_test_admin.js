import pgPool from "../config/pgPool.js";
import bcrypt from "bcryptjs";

(async () => {
    try {
        const email = "testadmin@madeit.com";
        const password = "123456";
        const hash = await bcrypt.hash(password, 10);

        await pgPool.query(
            "INSERT INTO admins (name, email, password, created_at) VALUES ($1, $2, $3, NOW()) ON CONFLICT (email) DO UPDATE SET password = $3",
            ["Test Admin", email, hash]
        );

        console.log(`✅ Admin ${email} created/updated with password ${password}`);
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
