
import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { authMiddleware, requireAdmin } from "../middleware/auth.js";
import { createRequest, getAllRequests, createLoginRequest, addReply, markAsRead, deleteRequest, updatePriority } from "../controllers/helpController.js";

const router = express.Router();

// Configure Multer Storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadPath = "uploads/help/";
        if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
        }
        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
        cb(null, uniqueSuffix + "-" + file.originalname);
    },
});

const upload = multer({ storage });

// POST /api/help - Create Request (Employee)
router.post("/", authMiddleware, upload.single("file"), createRequest);

// POST /api/help/public - Create Request (Login Page - Public)
router.post("/public", createLoginRequest);

// POST /api/help/:id/reply - Add Reply (Employee/Admin)
router.post("/:id/reply", authMiddleware, addReply);

// GET /api/help - Get All Requests (Admin)
router.get("/", authMiddleware, getAllRequests);

// PATCH /api/help/:id/mark-read - Mark as Read
router.patch("/:id/mark-read", authMiddleware, markAsRead);

// DELETE /api/help/:id - Delete Request (Admin only)
router.delete("/:id", authMiddleware, deleteRequest);

// PUT /api/help/:id/priority - Update Priority
router.put("/:id/priority", authMiddleware, updatePriority);

export default router;
