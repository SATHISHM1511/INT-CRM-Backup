// routes/announcementRoutes.js
import express from "express";
import { createAnnouncement, getAnnouncements, notifySuperAdmin, updateAnnouncement } from "../controllers/announcementController.js";
import { authMiddleware, requireAdmin } from "../middleware/auth.js";

const router = express.Router();

// Only admins can create announcements
router.post("/create", authMiddleware, requireAdmin, createAnnouncement);

// Get all announcements (THIS IS MISSING IN YOUR CODE)
router.get("/all", authMiddleware, getAnnouncements);

// All logged users can view announcements
router.get("/", authMiddleware, getAnnouncements);

// Notify Super Admin
router.post("/notify", authMiddleware, notifySuperAdmin);

// Update Announcement
router.post("/update/:id", authMiddleware, requireAdmin, updateAnnouncement);

export default router;
