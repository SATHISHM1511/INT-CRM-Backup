import express from "express";
import { createEOD, getEODs, getAdminEODStats, getMySchedule, uploadScreenshot, deleteScreenshot, updateEODStatus, deleteEOD, getEodEmailSetting, toggleEodEmailSetting } from "../controllers/eodController.js";
import { authMiddleware } from "../middleware/auth.js";
import multer from "multer";
import path from "path";
import fs from "fs";

const router = express.Router();

// Configure Multer for EOD Screenshots
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = "./uploads";
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir);
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
        cb(null, "eod-" + uniqueSuffix + path.extname(file.originalname));
    },
});
const upload = multer({ storage: storage });

// Existing Routes
router.post("/", authMiddleware, createEOD);
router.get("/", authMiddleware, getEODs);
router.patch("/:id/status", authMiddleware, updateEODStatus);
router.delete("/:id", authMiddleware, deleteEOD);

// New Monitoring Routes
router.get("/admin/stats", authMiddleware, getAdminEODStats);
router.get("/admin/email-setting", authMiddleware, getEodEmailSetting);
router.patch("/admin/email-setting", authMiddleware, toggleEodEmailSetting);
router.get("/my-schedule", authMiddleware, getMySchedule);
router.post("/upload-screenshot", authMiddleware, upload.single("file"), uploadScreenshot);
router.delete("/screenshot/:id", authMiddleware, deleteScreenshot);

export default router;
