import cron from "node-cron";
import TimeLog from "../models/timelog.model.js";
import Employee from "../models/employee.model.js";
import Admin from "../models/Admin.model.js";
import { Op } from "sequelize";
import sequelize from "../config/db.js";

/**
 * 🔥 AUTO CLOCK-OUT CRON (EMPLOYEES & ADMINS)
 * Runs daily at 11:59:59 PM.
 * Automatically closes any open attendance sessions for the same working day.
 * Strictly adheres to company isolation by processing each company independently.
 */
const startAutoClockOutCron = () => {
    // Schedule: 11:59:59 PM Daily
    cron.schedule("59 23 * * *", async () => {
        console.log("⏰ [AutoClockOut] Running Auto Clock-Out for today's open sessions (Employees & Admins)...");

        try {
            const today = new Date();
            const dateStr = today.toISOString().split("T")[0]; // YYYY-MM-DD
            const startOfDay = new Date(dateStr + "T00:00:00.000Z");
            const endOfDay = new Date(dateStr + "T23:59:59.999Z");

            // 1. Get All Unique Company Names from both Employees and Admins to ensure full coverage
            const employeeCompanies = await Employee.findAll({
                attributes: [[sequelize.fn('DISTINCT', sequelize.col('company_name')), 'company_name']],
                where: { company_name: { [Op.ne]: null } },
                raw: true
            });

            const adminCompanies = await Admin.findAll({
                attributes: [[sequelize.fn('DISTINCT', sequelize.col('company_name')), 'company_name']],
                where: { company_name: { [Op.ne]: null } },
                raw: true
            });

            // Merge and deduplicate company names
            const allCompaniesSet = new Set([
                ...employeeCompanies.map(c => c.company_name),
                ...adminCompanies.map(c => c.company_name)
            ]);
            const companies = Array.from(allCompaniesSet);

            console.log(`[AutoClockOut] Identified ${companies.length} companies to process.`);

            for (const company_name of companies) {
                console.log(`[AutoClockOut] 🏢 Processing Company: ${company_name}...`);

                // 2. Fetch all open sessions for THIS company TODAY
                // Since Admins have shadow records in the Employee table for attendance, 
                // indexing by Employee and filtering by company covers both.
                const openLogs = await TimeLog.findAll({
                    where: {
                        logout_time: null,
                        login_time: {
                            [Op.gte]: startOfDay,
                            [Op.lte]: endOfDay
                        }
                    },
                    include: [{
                        model: Employee,
                        where: { company_name: company_name },
                        required: true,
                        attributes: ['employee_name', 'company_name', 'role']
                    }]
                });

                if (openLogs.length === 0) {
                    console.log(`[AutoClockOut] No open sessions for ${company_name}.`);
                    continue;
                }

                console.log(`[AutoClockOut] >> Found ${openLogs.length} open sessions in ${company_name}. Processing...`);

                for (const log of openLogs) {
                    try {
                        const loginTime = new Date(log.login_time);
                        const userRole = log.Employee?.role || 'user';
                        const userName = log.Employee?.employee_name || log.employee_name;

                        // Strict Logout Time: 23:59:59 of the working day
                        const logoutTime = new Date(loginTime);
                        logoutTime.setHours(23, 59, 59, 0);

                        // Calculate Duration (Hours)
                        const durationMs = logoutTime - loginTime;
                        const durationHours = Math.max(0, durationMs / (1000 * 60 * 60));

                        // Determine Work Type logic (Matches timeController.js)
                        let workType = 'Full Day';
                        if (durationHours < 4) {
                            workType = 'Leave';
                        } else if (durationHours < 8) {
                            workType = 'Half-Day Leave';
                        }

                        // Update Record
                        await log.update({
                            logout_time: logoutTime,
                            total_hours: parseFloat(durationHours.toFixed(2)),
                            work_type: workType,
                            status: 'Auto Clocked Out',
                            updated_at: new Date()
                        });

                        console.log(`   ✅ [Auto] [${userRole.toUpperCase()}] ID: ${log.log_id} | ${userName} | ${durationHours.toFixed(2)} hrs`);
                    } catch (updateErr) {
                        console.error(`   ❌ [Auto] Failed update for log ${log.log_id}:`, updateErr);
                    }
                }
            }

            console.log("🏁 [AutoClockOut] Full Process Completed Successfully.");

        } catch (err) {
            console.error("❌ [AutoClockOut] Critical Error:", err);
        }
    });
};

export { startAutoClockOutCron };
