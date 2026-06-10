
import pgPool from "./config/pgPool.js";

async function runQuery() {
    try {
        console.log("Connecting to DB...");
        const client = await pgPool.connect();

        console.log("Running getAllEmployees query...");
        const result = await client.query(`
            SELECT 
                employee_id as id, 
                employee_name as name, 
                email as company_email, 
                email,
                role, 
                status,
                personal_email,
                website_pass,
                company_name,
                company_email_password
            FROM employees 
            ORDER BY created_at DESC
        `);

        console.log(`Query Success! Found ${result.rows.length} rows.`);
        if (result.rows.length > 0) {
            console.log("Sample Data:", result.rows[0]);
        }

        client.release();
    } catch (err) {
        console.error("❌ Query FAILED:", err.message);
        console.error("Details:", err.detail || "No details");
        console.error("Code:", err.code);
    } finally {
        process.exit();
    }
}

runQuery();
