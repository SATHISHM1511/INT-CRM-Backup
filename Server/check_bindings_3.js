
import pgPool from "./config/pgPool.js";

async function checkBindings() {
    try {
        const res = await pgPool.query(`
            SELECT e.employee_id, e.employee_name, d.fingerprint, edb.active
            FROM employees e
            LEFT JOIN employee_device_binding edb ON e.employee_id = edb.employee_id
            LEFT JOIN devices d ON edb.device_id = d.id
        `);
        console.log(JSON.stringify(res.rows, null, 2));
    } catch (err) {
        console.error(err);
    } finally {
        process.exit();
    }
}

checkBindings();
