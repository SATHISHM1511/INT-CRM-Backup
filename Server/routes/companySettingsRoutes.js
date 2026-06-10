
import express from "express";
import { authMiddleware } from "../middleware/auth.js";
import { getSettings, updateSettings } from "../controllers/companySettingsController.js";

const router = express.Router();

router.get("/", authMiddleware, getSettings);
router.post("/", authMiddleware, updateSettings);

export default router;
