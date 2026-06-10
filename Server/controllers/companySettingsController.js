
import pgPool from "../config/pgPool.js";

// GET Settings
export const getSettings = async (req, res) => {
    try {
        const { company_name } = req.user;
        if (!company_name) return res.status(400).json({ error: "Company not found in user session" });

        const result = await pgPool.query(
            "SELECT * FROM company_settings WHERE company_name = $1",
            [company_name]
        );

        if (result.rows.length === 0) {
            // Return defaults (matching DB defaults usually, but explicitly here)
            return res.json({
                idle_timeout_minutes: 15,
                morning_break_start: "11:00:00",
                morning_break_end: "11:15:00",
                lunch_break_start: "13:00:00",
                lunch_break_end: "13:45:00",
                evening_break_start: "16:15:00",
                evening_break_end: "16:30:00"
            });
        }

        res.json(result.rows[0]);

    } catch (err) {
        console.error("Get Settings Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};

// UPDATE Settings
export const updateSettings = async (req, res) => {
    try {
        const { company_name, role } = req.user;
        if (role !== "admin") return res.status(403).json({ error: "Unauthorized" });

        const {
            idle_timeout_minutes,
            morning_break_start,
            morning_break_end,
            lunch_break_start,
            lunch_break_end,
            evening_break_start,
            evening_break_end
        } = req.body;

        // Check if exists
        const check = await pgPool.query("SELECT id FROM company_settings WHERE company_name = $1", [company_name]);

        if (check.rows.length > 0) {
            await pgPool.query(
                `UPDATE company_settings SET
                    idle_timeout_minutes = $1,
                    morning_break_start = $2,
                    morning_break_end = $3,
                    lunch_break_start = $4,
                    lunch_break_end = $5,
                    evening_break_start = $6,
                    evening_break_end = $7,
                    updated_at = NOW()
                 WHERE company_name = $8`,
                [
                    idle_timeout_minutes,
                    morning_break_start, morning_break_end,
                    lunch_break_start, lunch_break_end,
                    evening_break_start, evening_break_end,
                    company_name
                ]
            );
        } else {
            await pgPool.query(
                `INSERT INTO company_settings (
                    company_name, 
                    idle_timeout_minutes,
                    morning_break_start, morning_break_end,
                    lunch_break_start, lunch_break_end,
                    evening_break_start, evening_break_end
                 ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                [
                    company_name,
                    idle_timeout_minutes,
                    morning_break_start, morning_break_end,
                    lunch_break_start, lunch_break_end,
                    evening_break_start, evening_break_end
                ]
            );
        }

        res.json({ message: "Settings updated successfully" });

    } catch (err) {
        console.error("Update Settings Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};
