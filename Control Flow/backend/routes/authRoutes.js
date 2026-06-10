const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const verifySuperAdmin = require("../middleware/authMiddleware");

// =======================
// LOGIN (Fallback)
// =======================
// Ideally login happens via CRM, but if we need a direct API:
router.post("/login", async (req, res) => {
    const { email, password } = req.body;
    try {
        const result = await pool.query("SELECT * FROM super_admin WHERE email = $1", [email]);
        if (result.rows.length === 0) return res.status(404).json({ message: "User not found" });

        const user = result.rows[0];
        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) return res.status(400).json({ message: "Invalid credentials" });

        const token = jwt.sign({ id: user.id, role: "super_admin" }, process.env.JWT_SECRET, { expiresIn: "1d" });

        res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
    } catch (err) {
        res.status(500).json({ message: "Server error" });
    }
});

// =======================
// ME (Validate Token)
// =======================
router.get("/me", verifySuperAdmin, async (req, res) => {
    try {
        const result = await pool.query("SELECT id, name, email FROM super_admin WHERE id = $1", [req.user.id]);
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ message: "Server error" });
    }
});

// =======================
// LOGOUT
// =======================
router.post("/logout", (req, res) => {
    // Stateless JWT: Just acknowledge. 
    // Client must discard token.
    res.json({ message: "Logged out successfully" });
});

module.exports = router;
