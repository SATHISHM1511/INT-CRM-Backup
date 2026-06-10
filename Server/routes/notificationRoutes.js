// routes/notificationRoutes.js
import express from "express";
import { getNotifications, markAsRead, createAnnouncement, deleteNotification } from "../controllers/notificationController.js";
import { authMiddleware, requireAdmin } from "../middleware/auth.js";

const router = express.Router();
router.get("/", authMiddleware, getNotifications);
router.post("/", authMiddleware, requireAdmin, createAnnouncement);
router.put("/read/:id", authMiddleware, markAsRead);
router.delete("/:type/:id", authMiddleware, deleteNotification);
export default router;
