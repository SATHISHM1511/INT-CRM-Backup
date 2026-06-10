const pool = require("../config/db");
const crmPool = require("../config/crmDb");

const getStats = async (req, res) => {
    try {
        // 1. Total Companies & Plan Distribution
        const companiesRes = await pool.query("SELECT plan, COUNT(*) as count FROM companies GROUP BY plan");

        let totalCompanies = 0;
        const plans = { Basic: 0, Pro: 0, Enterprise: 0 };

        companiesRes.rows.forEach(row => {
            const count = parseInt(row.count);
            totalCompanies += count;
            if (plans[row.plan] !== undefined) {
                plans[row.plan] = count;
            } else {
                // Handle unknown plans or case sensitivity
                const key = Object.keys(plans).find(k => k.toLowerCase() === row.plan.toLowerCase());
                if (key) plans[key] += count;
            }
        });

        // 2. Active Users (Remote CRM)
        let totalUsers = 0;
        let adminsCount = 0;
        let employeesCount = 0;
        try {
            const adminsRes = await crmPool.query("SELECT COUNT(*) FROM admins");
            const employeesRes = await crmPool.query("SELECT COUNT(*) FROM employees");
            adminsCount = parseInt(adminsRes.rows[0].count);
            employeesCount = parseInt(employeesRes.rows[0].count);
            totalUsers = adminsCount + employeesCount;
        } catch (err) {
            console.error("Error fetching users from CRM DB:", err.message);
        }

        // 3. Revenue Calculation (Estimated MRR)
        // Basic: $30, Pro: $75, Enterprise: $100
        const mrr = (plans.Basic * 30) + (plans.Pro * 75) + (plans.Enterprise * 100);
        const annualRevenue = mrr * 12;

        // 4. Recent Activities
        const activitiesRes = await pool.query("SELECT * FROM system_logs ORDER BY timestamp DESC LIMIT 5");
        const activities = activitiesRes.rows.map(row => ({
            id: row.id,
            action: row.description, // Mapping description -> action for frontend
            user: row.actor,
            time: row.timestamp, // Frontend should handle formatting
            icon: row.category // Frontend might map this string to an icon
        }));

        // 5. System Health (Mock logic based on errors)
        // If recent critical errors > 0, status Warning
        const errorRes = await pool.query("SELECT COUNT(*) FROM system_logs WHERE severity = 'Critical' AND timestamp > NOW() - INTERVAL '1 hour'");
        const errorCount = parseInt(errorRes.rows[0].count);

        const health = {
            status: errorCount > 0 ? 'Warning' : 'Healthy',
            uptime: '99.9%',
            latency: '24ms',
            errorRate: `${errorCount}%` // simplistic
        };

        const storageUsageGb = 124 + totalCompanies * 0.5; // slight dynamic

        res.json({
            total_companies: totalCompanies,
            active_users: totalUsers,
            total_users: totalUsers,
            storage_usage_gb: Math.round(storageUsageGb),
            revenue: { mrr, annual: annualRevenue },
            plans,
            activities,
            health
        });

    } catch (err) {
        console.error("Dashboard Stats Error:", err);
        res.status(500).json({ message: "Server Error" });
    }
};

module.exports = { getStats };
