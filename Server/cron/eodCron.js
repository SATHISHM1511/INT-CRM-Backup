
import cron from "node-cron";
import pool from "../config/pgPool.js";
import sendMail from "../utils/sendMail.js";

// Helper to generate random time within a range (startHour, endHour)
const getRandomTime = (dateStr, startHour, endHour) => {
    const date = new Date(dateStr);
    const startMs = new Date(date).setHours(startHour, 0, 0, 0);
    const endMs = new Date(date).setHours(endHour, 0, 0, 0);
    const randomMs = Math.floor(Math.random() * (endMs - startMs + 1)) + startMs;
    return new Date(randomMs);
};

export const startEODCron = () => {
    console.log("⏰ EOD Monitoring Cron Jobs Initialized");

    // ==========================================
    // 1. GENERATE SCHEDULES (REMOVED - Now handled by Clock-In)
    // ==========================================
    // Note: Old fixed-block logic removed as per new requirements.
    // Schedules are now generated dynamically when an employee clocks in via timeController.js


    // ==========================================
    // 2. MARK MISSED (18:30 PM Daily)
    // ==========================================
    cron.schedule("30 18 * * *", async () => {
        console.log("🔄 Marking Missed Screenshots...");
        try {
            const result = await pool.query(`
                UPDATE screenshot_schedules 
                SET status = 'missed', "updatedAt" = NOW()
                WHERE status = 'pending' 
                AND DATE(scheduled_time) = CURRENT_DATE 
                AND scheduled_time < NOW()
            `);
            console.log(`✅ Marked ${result.rowCount} pending screenshots as missed.`);
        } catch (err) {
            console.error("❌ Error marking missed screenshots:", err);
        }
    });

    // ==========================================
    // 3. GENERATE COMPANY-WISE REPORT (19:00 PM Daily)
    // ==========================================
    cron.schedule("0 19 * * *", async () => {
        console.log("🔄 Generating Daily Company-Wise CMR Reports...");
        try {
            const todayStr = new Date().toISOString().split('T')[0];

            // 1. Get Distinct Companies
            const companiesRes = await pool.query("SELECT DISTINCT company_name FROM employees WHERE company_name IS NOT NULL");
            const companies = companiesRes.rows.map(r => r.company_name);

            if (companies.length === 0) {
                console.log("ℹ️ No companies found to generate reports for.");
                return;
            }

            for (const company of companies) {
                // Calculate Stats PER COMPANY
                // Using screenshot_schedules
                const statsRes = await pool.query(`
                    SELECT 
                        COUNT(*) as total,
                        COUNT(CASE WHEN s.status = 'captured' THEN 1 END) as captured,
                        COUNT(CASE WHEN s.status = 'missed' THEN 1 END) as missed,
                        COUNT(CASE WHEN s.status = 'pending' THEN 1 END) as pending
                    FROM screenshot_schedules s
                    JOIN employees e ON s.employee_id = e.employee_id
                    WHERE DATE(s.scheduled_time) = CURRENT_DATE
                    AND s.scheduled_time <= NOW()
                    AND e.company_name = $1
                `, [company]);

                const { total, captured, missed, pending } = statsRes.rows[0];
                const totalExpected = parseInt(total) || 0;
                const totalCaptured = parseInt(captured) || 0;
                const totalMissed = parseInt(missed) + parseInt(pending);

                const compliance = totalExpected > 0 ? ((totalCaptured / totalExpected) * 100).toFixed(2) : 0;

                // Generate JSON details PER COMPANY
                const detailsRes = await pool.query(`
                    SELECT e.employee_name, 
                           COUNT(CASE WHEN s.status = 'captured' THEN 1 END) as captured, 
                           COUNT(*) as total
                    FROM screenshot_schedules s
                    JOIN employees e ON s.employee_id = e.employee_id
                    WHERE DATE(s.scheduled_time) = CURRENT_DATE
                    AND s.scheduled_time <= NOW()
                    AND e.company_name = $1
                    GROUP BY e.employee_name
                `, [company]);
                const details = detailsRes.rows;

                // Upsert Report with company_name
                await pool.query(`
                    INSERT INTO cmr_reports (report_date, company_name, total_expected, total_captured, total_missed, compliance_percentage, details_json)
                    VALUES ($1, $2, $3, $4, $5, $6, $7)
                    ON CONFLICT (report_date, company_name) 
                    DO UPDATE SET 
                        total_expected = EXCLUDED.total_expected,
                        total_captured = EXCLUDED.total_captured,
                        total_missed = EXCLUDED.total_missed,
                        compliance_percentage = EXCLUDED.compliance_percentage,
                        details_json = EXCLUDED.details_json,
                        created_at = NOW();
                `, [todayStr, company, totalExpected, totalCaptured, totalMissed, compliance, JSON.stringify(details)]);

                console.log(`✅ CMR Report generated for ${company} on ${todayStr}. Compliance: ${compliance}%`);
            }

        } catch (err) {
            console.error("❌ Error generating CMR Reports:", err);
        }
    });

    // ==========================================
    // 4. EMAIL REPORT TO COMPANY ADMINS (19:05 PM Daily)
    // ==========================================
    cron.schedule("5 19 * * *", async () => {
        console.log("📧 Sending CMR Report Emails...");
        try {
            // Check Date - DO NOT RUN ON SUNDAYS
            const today = new Date();
            if (today.getDay() === 0) {
                console.log("ℹ️ Today is Sunday. CRM Report Email will not be sent.");
                return;
            }

            // Fetch all reports for today
            const reportRes = await pool.query("SELECT * FROM cmr_reports WHERE report_date = CURRENT_DATE");
            if (reportRes.rows.length === 0) {
                console.log("⚠️ No reports found for today to email.");
                return;
            }

            for (const report of reportRes.rows) {
                const company = report.company_name;
                // Safely format date
                const dateVal = new Date(report.report_date);
                const dateStr = !isNaN(dateVal) ? dateVal.toISOString().split('T')[0] : new Date().toISOString().split('T')[0];

                if (!company) continue;

                // Build Email Content
                const html = `
                    <div style="font-family: Arial, sans-serif; padding: 20px;">
                        <h2 style="color: #0056b3;">📊 Daily Compliance Monitoring Report (CRM)</h2>
                        <h3 style="color: #555;">${company}</h3>
                        <p><strong>Date:</strong> ${dateStr}</p>
                        <table border="1" cellpadding="10" cellspacing="0" style="border-collapse: collapse; width: 100%; max-width: 600px;">
                            <tr>
                                <th style="background-color: #f2f2f2;">Metric</th>
                                <th style="background-color: #f2f2f2;">Value</th>
                            </tr>
                            <tr><td>Expected Screenshots</td><td>${report.total_expected}</td></tr>
                            <tr><td>Captured</td><td style="color: green;">${report.total_captured}</td></tr>
                            <tr><td>Missed</td><td style="color: red;">${report.total_missed}</td></tr>
                            <tr><td><strong>Compliance Status</strong></td><td><strong>${report.compliance_percentage}%</strong></td></tr>
                        </table>
                        <br/>
                        <p>Please check the Admin Dashboard for detailed employee breakdown.</p>
                    </div>
                `;

                // Find Active Admins for THIS Company who have crm_email_enabled on an individual level
                const adminRes = await pool.query(
                    "SELECT email FROM admins WHERE company_name = $1 AND crm_email_enabled = true AND subscription_status = 'active'",
                    [company]
                );

                if (adminRes.rows.length === 0) {
                    console.log(`⚠️ No admin found for company: ${company} or email disabled. Skipping email.`);
                    continue;
                }

                for (const admin of adminRes.rows) {
                    await sendMail(
                        admin.email,
                        `CRM Report - ${company} - ${dateStr}`,
                        html,
                        `Date: ${dateStr}, Company: ${company}, Compliance: ${report.compliance_percentage}%`
                    );
                    console.log(`✅ CRM Email sent to ${admin.email} (${company})`);
                }
            }

        } catch (err) {
            console.error("❌ Error sending CMR Emails:", err);
        }
    });
};
