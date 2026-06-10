const express = require('express');
const router = express.Router();
const pool = require("../config/db");
const verifySuperAdmin = require("../middleware/authMiddleware");

// Get Billing Plans
router.get('/plans', verifySuperAdmin, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM billing_plans ORDER BY price ASC");
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch plans' });
  }
});

// Get Invoices
router.get('/invoices', verifySuperAdmin, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM billing_invoices ORDER BY created_at DESC LIMIT 50");
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch invoices' });
  }
});

module.exports = router;