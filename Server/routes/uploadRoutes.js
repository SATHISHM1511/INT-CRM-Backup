import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import ScreenshotSchedule from '../models/screenshotSchedule.model.js';

const router = express.Router();

// Configure Multer Storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = "./uploads";
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir);
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        // Unique filename: fieldname-timestamp.ext
        const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
        cb(null, file.fieldname + "-" + uniqueSuffix + path.extname(file.originalname));
    },
});

const upload = multer({ storage: storage });

// POST /api/upload
router.post("/", upload.single("file"), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: "No file uploaded" });
        }

        // Return the URL path (relative to server root)
        const fileUrl = `/uploads/${req.file.filename}`;
        res.json({ url: fileUrl });
    } catch (err) {
        console.error("Upload Error:", err);
        res.status(500).json({ error: "File upload failed" });
    }
});

// POST /api/upload-agent-screenshot
// Dedicated endpoint for Agent (no JWT, uses Secret)
router.post("/agent-screenshot", upload.single("file"), async (req, res) => {
    try {
        const agentSecret = req.headers['x-agent-secret'];
        if (agentSecret !== 'your-internal-secret-key-12345') {
            return res.status(401).json({ error: "Unauthorized Agent" });
        }

        if (!req.file) return res.status(400).json({ error: "No file uploaded" });

        const { scheduleId } = req.body;
        const fileUrl = `/uploads/${req.file.filename}`;

        // Update Schedule Status
        if (scheduleId) {
            const schedule = await ScreenshotSchedule.findByPk(scheduleId);
            if (schedule) {
                schedule.status = 'captured';
                schedule.image_url = fileUrl;
                schedule.captured_at = new Date();
                await schedule.save();

                // Emit Socket
                const io = req.app.get("io");
                if (io) {
                    io.to("admins").emit("eod:screenshotCaptured", {
                        employee_id: schedule.employee_id,
                        schedule_id: schedule.id,
                        image_url: fileUrl,
                        captured_at: new Date()
                    });
                }
            }
        }

        res.json({ url: fileUrl });
    } catch (err) {
        console.error("Agent Upload Error:", err);
        res.status(500).json({ error: "Upload failed" });
    }
});

export default router;
