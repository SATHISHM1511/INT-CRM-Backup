import express from "express";
import { getDeviceStatus, registerDevice, getDevices, deleteDevice } from "../controllers/deviceController.js";
import { authMiddleware as verifyToken } from "../middleware/auth.js";

const router = express.Router();

router.get("/status", verifyToken, getDeviceStatus);
router.post("/register", verifyToken, registerDevice);
// router.post("/revoke", verifyToken, revokeDevice);
router.get("/list", verifyToken, getDevices);
router.delete("/:id", verifyToken, deleteDevice);

export default router;
