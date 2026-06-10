import express from "express";
import * as timeCtrl from "../controllers/timeController.js";
import { authMiddleware } from "../middleware/auth.js";

const router = express.Router();

router.post("/login", authMiddleware, timeCtrl.login);
router.post("/logout", authMiddleware, timeCtrl.logout);
router.get("/history", authMiddleware, timeCtrl.getHistory);
router.get("/status", authMiddleware, timeCtrl.getStatus);

export default router;
