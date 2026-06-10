import express from "express";
import { getSchedule, updateStatus } from "../controllers/screenshotController.js";
import { authMiddleware } from "../middleware/auth.js";

const router = express.Router();

router.get("/schedule", authMiddleware, getSchedule);
router.put("/status", authMiddleware, updateStatus);

export default router;
