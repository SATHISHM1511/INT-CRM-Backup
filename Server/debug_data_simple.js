
import pool from "./config/pgPool.js";

const check = async () => {
    try {
        const res = await pool.query("SELECT employee_id, employee_name, company_name FROM employees WHERE employee_id IN (1, 2, 6)");
        console.log(JSON.stringify(res.rows, null, 2));
    } catch (e) {
        console.error(e);
    } finally {
        pool.end();
    }
};

check();
