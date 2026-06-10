
const pool = require("../config/db");
const { createLog } = require("./systemActivityController");

// Get all companies
const getAllCompanies = async (req, res) => {
    try {
        const result = await pool.query("SELECT * FROM companies ORDER BY joined_at DESC");
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server Error" });
    }
};

// Create Company
const createCompany = async (req, res) => {
    const { name, email, plan, status, industry } = req.body;

    // Validation
    if (!name || !email) {
        return res.status(400).json({ message: "Company Name and Admin Email are required." });
    }

    try {
        // Check for duplicate email
        const existingEmail = await pool.query("SELECT id FROM companies WHERE email = $1", [email]);
        if (existingEmail.rows.length > 0) {
            return res.status(400).json({ message: "Company with this email already exists." });
        }

        // Insert into DB
        const result = await pool.query(
            "INSERT INTO companies (name, email, plan, status, industry) VALUES ($1, $2, $3, $4, $5) RETURNING *",
            [
                name,
                email,
                plan || 'Basic',
                status || 'Active',
                industry || null
            ]
        );

        const newCompany = result.rows[0];

        // Emit Socket Event
        const io = req.app.get("io");
        if (io) {
            io.emit("company_added", newCompany);
        }

        // System Log
        await createLog({
            category: 'Company',
            action_type: 'Create Company',
            description: `Created new company: ${newCompany.name} (${newCompany.plan})`,
            actor: 'Super Admin', // Role Only
            status: 'Success',
            severity: 'Info',
            company_id: newCompany.id,
            admin_id: req.user?.id
        });

        res.status(201).json(newCompany);
    } catch (err) {
        console.error("Create Company Error:", err);
        res.status(500).json({ message: "Server Error", error: err.message });
    }
};

// Update Company
const updateCompany = async (req, res) => {
    const { id } = req.params;
    const { name, plan, status, industry } = req.body;
    try {
        const result = await pool.query(
            "UPDATE companies SET name = COALESCE($1, name), plan = COALESCE($2, plan), status = COALESCE($3, status), industry = COALESCE($4, industry) WHERE id = $5 RETURNING *",
            [name, plan, status, industry, id]
        );
        if (result.rows.length === 0) return res.status(404).json({ message: "Company not found" });

        const updatedCompany = result.rows[0];

        const io = req.app.get("io");
        if (io) {
            io.emit("company_updated", updatedCompany);
        }

        // System Log
        await createLog({
            category: 'Company',
            action_type: 'Update Company',
            description: `Updated company ${updatedCompany.name}. Status: ${updatedCompany.status}, Plan: ${updatedCompany.plan}`,
            actor: 'Super Admin', // Role Only
            status: 'Success',
            severity: 'Medium',
            company_id: updatedCompany.id,
            admin_id: req.user?.id
        });

        res.json(updatedCompany);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server Error" });
    }
};

// Delete Company
const deleteCompany = async (req, res) => {
    const { id } = req.params;
    try {
        // Fetch name before delete for log
        const checkRes = await pool.query("SELECT name FROM companies WHERE id = $1", [id]);
        if (checkRes.rows.length === 0) return res.status(404).json({ message: "Company not found" });

        const companyName = checkRes.rows[0]?.name || "Unknown Company";

        await pool.query("DELETE FROM companies WHERE id = $1", [id]);

        const io = req.app.get("io");
        if (io) {
            io.emit("company_deleted", id);
        }

        // System Log
        await createLog({
            category: 'Company',
            action_type: 'Delete Company',
            description: `Deleted company: ${companyName} (ID: ${id})`,
            actor: 'Super Admin', // Role Only
            status: 'Success',
            severity: 'High',
            company_id: id,
            admin_id: req.user?.id
        });

        res.json({ message: "Company deleted" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server Error" });
    }
};

module.exports = { getAllCompanies, createCompany, updateCompany, deleteCompany };
