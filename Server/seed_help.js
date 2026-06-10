
import sequelize from "./config/db.js";
import HelpRequest from "./models/HelpRequest.model.js";
import Employee from "./models/employee.model.js";

async function seedRequest() {
    try {
        await sequelize.authenticate();
        console.log("DB Connected.");

        // Find an employee
        const emp = await Employee.findOne();
        if (!emp) {
            console.log("No employees found to attach request to.");
            process.exit(0);
        }

        // Create request
        const request = await HelpRequest.create({
            employee_id: emp.employee_id,
            category: "run_my_code_test",
            subject: "Test Employee Request",
            message: "This is a seeded request to verify the Admin view shows Employee requests.",
            status: "Pending"
        });

        console.log("Seeded Request ID:", request.id);

        process.exit();
    } catch (error) {
        console.error("Error:", error);
        process.exit(1);
    }
}

seedRequest();
