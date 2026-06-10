// routes/employees.js

import express from "express";
import Employee from "../models/employee.model.js";
import { getDashboardStats } from "../controllers/employeeController.js";
import { authMiddleware } from "../middleware/auth.js";

const router = express.Router();

// Dashboard Stats (Must be before /:id)
router.get("/dashboard-stats", authMiddleware, getDashboardStats);

import pool from "../config/pgPool.js";

// Get all employees (Filtered by Company)
router.get("/", authMiddleware, async (req, res) => {
  try {
    const { company_name } = req.user;

    const result = await pool.query(`
      SELECT e.*, COALESCE(ep.photo, ap.photo) as photo 
      FROM employees e
      LEFT JOIN employee_profiles ep ON LOWER(e.email) = LOWER(ep.email)
      LEFT JOIN admin_profiles ap ON LOWER(e.email) = LOWER(ap.email)
      WHERE e.company_name = $1
      ORDER BY e.employee_id ASC
    `, [company_name]);

    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Single employee
router.get("/:id", async (req, res) => {
  try {
    const emp = await Employee.findByPk(req.params.id);
    if (!emp) return res.status(404).json({ message: "Employee not found" });

    res.json(emp);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
