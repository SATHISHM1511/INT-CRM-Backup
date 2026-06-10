
import dotenv from "dotenv";
dotenv.config();

import pgPool from "./config/pgPool.js";
import Employee from "./models/employee.model.js";
import EmployeeLeave from "./models/EmployeeLeave.model.js";
import sequelize from "./config/db.js";

async function check() {
    try {
        await sequelize.authenticate();
        console.log("DB Connected");

        // Check Employee
        const email = "sathishm1517@gmail.com";
        const res = await pgPool.query("SELECT * FROM employees WHERE email = $1", [email]);

        if (res.rows.length === 0) {
            console.log("Employee not found in PG employees table");
        } else {
            const emp = res.rows[0];
            console.log("PG Employee ID:", emp.employee_id);
            console.log("PG Employee Name:", emp.employee_name);
            console.log("PG Company Name:", emp.company_name);

            // Check Leaves via Sequelize
            const leaves = await EmployeeLeave.findAll({
                where: { employee_id: emp.employee_id }
            });
            console.log(`Found ${leaves.length} leaves for ID ${emp.employee_id}`);

            // Check Sequelize Association
            const leavesWithAssoc = await EmployeeLeave.findAll({
                where: { employee_id: emp.employee_id },
                include: [{
                    model: Employee,
                    attributes: ['employee_name', 'company_name']
                }]
            });

            if (leavesWithAssoc.length > 0) {
                const l = leavesWithAssoc[0];
                console.log("Leaf 0 Employee:", l.Employee ? l.Employee.toJSON() : "NULL");
            }

        }

    } catch (e) {
        console.error("ERROR:", e);
    } finally {
        process.exit();
    }
}

check();
