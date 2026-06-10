
const pool = require("../config/db");

const getLogs = async (req, res) => {
    const { category, search, page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;

    let queryText = "SELECT * FROM system_logs";
    const params = [];
    const conditions = [];

    if (category) {
        conditions.push(`category = $${params.length + 1}`);
        params.push(category);
    }

    if (search) {
        conditions.push(`(description ILIKE $${params.length + 1} OR actor ILIKE $${params.length + 1})`);
        params.push(`%${search}%`);
    }

    if (conditions.length > 0) {
        queryText += " WHERE " + conditions.join(" AND ");
    }

    queryText += ` ORDER BY timestamp DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    try {
        const result = await pool.query(queryText, params);
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server Error" });
    }
};

const createLog = async (data) => {
    // Internal helper
    const { category, action_type, description, actor, status, severity, company_id, admin_id } = data;
    try {
        await pool.query(
            "INSERT INTO system_logs (category, action_type, description, actor, status, severity, company_id, super_admin_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
            [category, action_type, description, actor || 'System', status || 'Success', severity || 'Info', company_id || null, admin_id || null]
        );
    } catch (err) {
        console.error("Log Error:", err);
    }
};

const getLoginHistory = async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM device_login_logs ORDER BY created_at DESC");
        res.json(result.rows);
    } catch (err) {
        console.error("Login History Error:", err);
        // If table doesn't exist, handle gracefully or let it error
        res.status(500).json({ message: "Failed to fetch login history" });
    }
};

module.exports = { getLogs, createLog, getLoginHistory };
