import express from "express";
import {
  universalLogin,
  forgotPassword,
  resetPassword
} from "../controllers/authController.js";
import { authMiddleware as verifyToken, requireAdmin } from "../middleware/auth.js";

import {
  createEmployee,
  getDashboardStats,
  getAllEmployees,
  updateEmployee,
  deleteEmployee,
  createAdmin,
  getAllAdmins,
  updateAdmin,
  deleteAdmin
} from "../controllers/adminController.js";   // <-- MUST ADD THIS

const router = express.Router();

// LOGIN (Admin + Employee)
router.post("/login", universalLogin);

// FORGOT PASSWORD
router.post("/forgot-password", forgotPassword);

// RESET PASSWORD
router.post("/reset-password", resetPassword);

// CREATE EMPLOYEE (Admin Only)
router.post("/create-employee", verifyToken, requireAdmin, createEmployee);

// CREATE ADMIN (Admin Only)
router.post("/create-admin", verifyToken, requireAdmin, createAdmin);

// GET ALL ADMINS
router.get("/admins", verifyToken, requireAdmin, getAllAdmins);
router.put("/admins/:id", verifyToken, requireAdmin, updateAdmin);
router.delete("/admins/:id", verifyToken, requireAdmin, deleteAdmin);

// EMPLOYEE CRUD
router.get("/employees", verifyToken, requireAdmin, getAllEmployees);
router.put("/employees/:id", verifyToken, requireAdmin, updateEmployee);
router.delete("/employees/:id", verifyToken, requireAdmin, deleteEmployee);

// DASHBOARD STATS
router.get("/dashboard-stats", verifyToken, requireAdmin, getDashboardStats);

export default router;
