import pgPool from "../config/pgPool.js";

(async () => {
    try {
        console.log("Adding columns to employees table...");

        try {
            await pgPool.query("ALTER TABLE employees ADD COLUMN status VARCHAR(50) DEFAULT 'Permanent'");
            console.log("Added status");
        } catch (e) { console.log("Status error (maybe exists):", e.message); }

        try {
            await pgPool.query("ALTER TABLE employees ADD COLUMN personal_email VARCHAR(255)");
            console.log("Added personal_email");
        } catch (e) { console.log("Personal Email error (maybe exists):", e.message); }

        try {
            await pgPool.query("ALTER TABLE employees ADD COLUMN website_pass VARCHAR(255)");
            console.log("Added website_pass");
        } catch (e) { console.log("Website Pass error (maybe exists):", e.message); }

        try {
            await pgPool.query("ALTER TABLE employees ADD COLUMN company_email_password VARCHAR(255)");
            console.log("Added company_email_password");
        } catch (e) { console.log("Company Email Pass error (maybe exists):", e.message); }

        console.log("✅ Schema update finished.");
        process.exit(0);
    } catch (err) {
        console.error("Error adding columns:", err);
        process.exit(1);
    }
})();
