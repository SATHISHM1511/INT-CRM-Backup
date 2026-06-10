import express from "express";
import { createMeeting, getAllMeetings, getMeetingUsers, getMeetingById, upload, uploadMeetingRecording, getMeetingRecordings, startVideoStream, deleteMeetingRecording, downloadRecordingFile } from "../controllers/meetingController.js";
import { authMiddleware } from "../middleware/auth.js";

const router = express.Router();

// Create Meeting (Admin / Employee after login)
router.post("/create", authMiddleware, createMeeting);

// Get All Meetings
router.get("/all", authMiddleware, getAllMeetings);

// Get Meeting Users (Admins + Employees)
router.get("/users", authMiddleware, getMeetingUsers);

// Get Meeting By ID
router.get("/:id", authMiddleware, getMeetingById);

// Recording Routes
router.post("/recording/upload", authMiddleware, upload.single('file'), uploadMeetingRecording);
router.get("/recording/list", authMiddleware, getMeetingRecordings);
router.get("/recording/stream/:id", authMiddleware, startVideoStream);
router.get("/recording/download/:id/:type", authMiddleware, downloadRecordingFile);
router.delete("/recording/:id", authMiddleware, deleteMeetingRecording);

export default router;
