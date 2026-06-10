import express from "express";
import { getAdminProfile, updateAdminProfile, getAllAdminProfiles } from "../controllers/adminProfileController.js";
import authMiddleware from "../middleware/auth.js";

const router = express.Router();

// Get current admin profile
router.get("/me", authMiddleware, getAdminProfile);

// Update admin profile
router.post("/update", authMiddleware, updateAdminProfile);

// Get all admin profiles
router.get("/all", getAllAdminProfiles);

export default router;
