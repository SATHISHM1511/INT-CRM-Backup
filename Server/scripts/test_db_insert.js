import pgPool from "../config/pgPool.js";

(async () => {
    try {
        console.log("Testing direct INSERT...");
        const email = `direct${Date.now()}@madeit.com`;
        console.log("Email:", email);

        const res = await pgPool.query(`
      INSERT INTO employees
      (employee_name, email, personal_email, company_email_password, website_pass, role, status, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
      RETURNING employee_id;
    `, [
            "Direct Insert",
            email,
            "personal@gmail.com",
            "pass",
            "pass",
            "Dev",
            "Active"
        ]);

        console.log("Insert success:", res.rows[0]);
        process.exit(0);
    } catch (err) {
        console.error("Insert failed:", err);
        process.exit(1);
    }
})();
