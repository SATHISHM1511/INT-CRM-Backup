
import dotenv from "dotenv";
import path from "path";
dotenv.config({ path: path.resolve("Server/.env") });

import sequelize from "../config/db.js";
import Employee from "../models/employee.model.js";
import EmployeeLeave from "../models/EmployeeLeave.model.js";
import applyAssociations from "../models/associations.js";

async function check() {
    try {
        await sequelize.authenticate();
        console.log("DB Connected");

        applyAssociations();
        console.log("Associations Applied");

        const leaves = await EmployeeLeave.findAll({
            include: [{
                model: Employee,
                attributes: ['employee_name', 'email', 'profile_picture']
            }],
            limit: 5,
            order: [["created_at", "DESC"]],
        });

        console.log(`Found ${leaves.length} leaves.`);
        if (leaves.length > 0) {
            console.log("Sample Leave 1:", JSON.stringify(leaves[0], null, 2));
            if (leaves[0].Employee) {
                console.log("✅ Association working! Employee data found.");
            } else {
                console.log("❌ Association FAILED or Employee is null.");
            }
        } else {
            console.log("No leaves found in DB.");
        }

    } catch (err) {
        console.error("Error:", err);
    } finally {
        await sequelize.close();
    }
}

check();
