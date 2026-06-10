
import pgPool from "./config/pgPool.js";

async function check() {
    console.log("Checking bindings for Emp 1...");
    const res = await pgPool.query(`
        SELECT edb.employee_id, edb.device_id, edb.active, d.id as dev_id, d.fingerprint, d.is_trusted
        FROM employee_device_binding edb
        JOIN devices d ON edb.device_id = d.id
        WHERE edb.employee_id = 1
    `);
    console.log(JSON.stringify(res.rows, null, 2));
    process.exit();
}
check();
