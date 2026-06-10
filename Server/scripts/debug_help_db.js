import HelpRequest from "../models/HelpRequest.model.js";
import Employee from "../models/employee.model.js";
import EmployeeProfile from "../models/EmployeeProfile.model.js"; // Import all models involved in associations if needed, or just ensure associations.js handles it.
import sequelize from "../config/db.js";
import fs from "fs";
import applyAssociations from "../models/associations.js";

const debugHelp = async () => {
    const results = {};
    try {
        await sequelize.authenticate();
        applyAssociations(); // <--- APPLY ASSOCIATIONS
        results.status = "DB Connected & Associations Applied";

        const requests = await HelpRequest.findAll({ raw: true });
        results.rawCount = requests.length;
        results.firstRaw = requests.length > 0 ? requests[0] : null;

        const joined = await HelpRequest.findAll({
            include: [{ model: Employee, required: false }]
        });

        results.joinedCount = joined.length;
        if (joined.length > 0) {
            results.firstJoined = JSON.parse(JSON.stringify(joined[0]));
            results.firstEmployee = joined[0].Employee;
        }

        fs.writeFileSync("debug_result.json", JSON.stringify(results, null, 2));

    } catch (err) {
        console.error("Error:", err);
        fs.writeFileSync("debug_result.json", JSON.stringify({ error: err.message }, null, 2));
    } finally {
        await sequelize.close();
    }
};

debugHelp();
