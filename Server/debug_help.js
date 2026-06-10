
import sequelize from "./config/db.js";
import HelpRequest from "./models/HelpRequest.model.js";
import Employee from "./models/employee.model.js";
import EmployeeProfile from "./models/EmployeeProfile.model.js";

// Load associations
import applyAssociations from "./models/associations.js";
applyAssociations();

async function checkHelpRequests() {
    try {
        await sequelize.authenticate();
        console.log("DB Connected.");

        // Force sync for this model to ensure table exists and schema matches
        await HelpRequest.sync({ alter: true });
        console.log("HelpRequest Synced");

        const requests = await HelpRequest.findAll({
            include: [
                {
                    model: Employee,
                    attributes: ["employee_name", "role", "email"],
                    required: false,
                    include: [
                        {
                            model: EmployeeProfile,
                            attributes: ["profile_picture"]
                        }
                    ]
                }
            ],
            order: [["createdAt", "DESC"]]
        });

        console.log("Total Requests Found:", requests.length);
        requests.forEach(r => {
            console.log("---------------------------------------------------");
            console.log(`ID: ${r.id}`);
            console.log(`Subject: ${r.subject}`);
            console.log(`Employee ID (FK): ${r.employee_id}`);
            console.log(`Admin ID: ${r.admin_id}`);
            console.log(`Employee Object:`, r.Employee ? r.Employee.toJSON() : "NULL");
        });

        process.exit();
    } catch (error) {
        console.error("Error:", error);
        process.exit(1);
    }
}

checkHelpRequests();
