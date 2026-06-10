import express from "express";
import { authMiddleware } from "../middleware/auth.js";
import {
    requestAttendanceOverride,
    getOverrideRequests,
    getMyOverrideRequests,
    approveOverrideRequest,
    cancelOverrideRequest
} from "../controllers/attendanceOverrideController.js";

const router = express.Router();

// Employee routes
router.post("/request-override", authMiddleware, requestAttendanceOverride);
router.get("/my-override-requests", authMiddleware, getMyOverrideRequests);
router.delete("/cancel-override/:requestId", authMiddleware, cancelOverrideRequest);

// Admin routes
router.get("/override-requests", authMiddleware, getOverrideRequests);
router.post("/approve-override/:requestId", authMiddleware, approveOverrideRequest);

export default router;
