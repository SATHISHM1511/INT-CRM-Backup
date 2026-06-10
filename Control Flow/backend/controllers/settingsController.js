const pool = require("../config/db");
const { createLog } = require("./systemActivityController");

// Get All Settings
const getSettings = async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM settings");
        // Return raw rows (array of {setting_key, setting_value})
        // Frontend will map this to an object
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server Error" });
    }
};

// Update Specific Setting
const updateSettings = async (req, res) => {
    // Route: PUT /settings/:key
    const { key } = req.params;
    const { value } = req.body; // Expect { value: ... } structure or raw value? 
    // Frontend sends: body: JSON.stringify({ value: newValue })
    // So 'value' here is correct if bodyParser is used.

    if (!key || value === undefined) return res.status(400).json({ message: "Key and Value required" });

    try {
        const result = await pool.query(
            "INSERT INTO settings (setting_key, setting_value, updated_at) VALUES ($1, $2, NOW()) ON CONFLICT (setting_key) DO UPDATE SET setting_value = $2, updated_at = NOW() RETURNING *",
            [key, value]
        );

        const io = req.app.get("io");
        io.emit("settings_updated", result.rows[0]); // Emit updated row

        // System Log
        await createLog({
            category: 'System',
            action_type: 'Update Settings',
            description: `Updated setting: ${key}`,
            actor: 'Super Admin',
            status: 'Success',
            severity: 'High' // Settings changes are sensitive
        });

        res.json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server Error" });
    }
};

module.exports = { getSettings, updateSettings };
