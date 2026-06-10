
import pool from "./config/pgPool.js";

const runTest = async () => {
    console.log("🔄 Testing Company-Wise CMR Report Generation...");
    try {
        const todayStr = new Date().toISOString().split('T')[0];

        // 1. Get Distinct Companies
        const companiesRes = await pool.query("SELECT DISTINCT company_name FROM employees WHERE company_name IS NOT NULL");
        const companies = companiesRes.rows.map(r => r.company_name);
        console.log("Found companies:", companies);

        if (companies.length === 0) {
            console.log("ℹ️ No companies found.");
            return;
        }

        for (const company of companies) {
            console.log(`Processing company: ${company}`);

            // Calculate Stats PER COMPANY
            // Check count first
            const countRes = await pool.query(`
                SELECT count(*) FROM screenshot_schedules s
                JOIN employees e ON s.employee_id = e.employee_id
                WHERE DATE(s.scheduled_time) = CURRENT_DATE
                AND e.company_name = $1
             `, [company]);
            console.log(`  Today's schedules for ${company}: ${countRes.rows[0].count}`);

            // Calculate Stats PER COMPANY
            const statsRes = await pool.query(`
                SELECT 
                    COUNT(*) as total,
                    COUNT(CASE WHEN s.status = 'captured' THEN 1 END) as captured,
                    COUNT(CASE WHEN s.status = 'missed' THEN 1 END) as missed,
                    COUNT(CASE WHEN s.status = 'pending' THEN 1 END) as pending
                FROM screenshot_schedules s
                JOIN employees e ON s.employee_id = e.employee_id
                WHERE DATE(s.scheduled_time) = CURRENT_DATE
                AND e.company_name = $1
            `, [company]);

            const { total, captured, missed, pending } = statsRes.rows[0];
            const totalExpected = parseInt(total) || 0;
            const totalCaptured = parseInt(captured) || 0;
            const totalMissed = parseInt(missed) + parseInt(pending);

            const compliance = totalExpected > 0 ? ((totalCaptured / totalExpected) * 100).toFixed(2) : 0;

            console.log(`  Stats: Expected=${totalExpected}, Captured=${totalCaptured}, Missed=${totalMissed}, Compliance=${compliance}%`);

            // Generate JSON details PER COMPANY
            const detailsRes = await pool.query(`
                SELECT e.employee_name, 
                       COUNT(CASE WHEN s.status = 'captured' THEN 1 END) as captured, 
                       COUNT(*) as total
                FROM screenshot_schedules s
                JOIN employees e ON s.employee_id = e.employee_id
                WHERE DATE(s.scheduled_time) = CURRENT_DATE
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

            console.log(`✅ CMR Report generated/updated for ${company}.`);
        }

        // Verify insertion
        const verifyRes = await pool.query("SELECT * FROM cmr_reports WHERE report_date = CURRENT_DATE");
        console.log("\n--- CMR Reports Table ---");
        verifyRes.rows.forEach(r => {
            console.log(`Date: ${r.report_date}, Company: ${r.company_name}, Expected: ${r.total_expected}, Compliance: ${r.compliance_percentage}%`);
        });

    } catch (err) {
        console.error("❌ Error:", err);
    } finally {
        pool.end();
    }
};

runTest();
