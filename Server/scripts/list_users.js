import pgPool from "../config/pgPool.js";

(async () => {
    try {
        console.log("--- EMPLOYEES IN ONBOARD TABLE ---");
        const res = await pgPool.query("SELECT id, name, email, role FROM employee_onboard");
        res.rows.forEach(r => console.log(`${r.id}: ${r.name} (${r.email}) - ${r.role}`));

        console.log("\n--- EMPLOYEES IN EMPLOYEES TABLE ---");
        const res2 = await pgPool.query("SELECT id, name, email, role FROM employees");
        res2.rows.forEach(r => console.log(`${r.id}: ${r.name} (${r.email}) - ${r.role}`));

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
