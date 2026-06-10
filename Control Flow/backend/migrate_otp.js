const crmPool = require("./config/crmDb");

async function migrate() {
    try {
        console.log("Adding OTP columns...");

        // Admins
        await crmPool.query("ALTER TABLE admins ADD COLUMN IF NOT EXISTS reset_otp VARCHAR(10)");
        await crmPool.query("ALTER TABLE admins ADD COLUMN IF NOT EXISTS reset_otp_expiry BIGINT"); // timestamp

        // Employees
        await crmPool.query("ALTER TABLE employees ADD COLUMN IF NOT EXISTS reset_otp VARCHAR(10)");
        await crmPool.query("ALTER TABLE employees ADD COLUMN IF NOT EXISTS reset_otp_expiry BIGINT");

        console.log("Migration complete.");
    } catch (e) {
        console.error(e);
    }
    process.exit();
}
migrate();
