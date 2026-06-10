import express from "express";
import {
  universalLogin,
  forgotPassword,
  resetPassword,
  register
} from "../controllers/authController.js";

const router = express.Router();

// LOGIN (Admin + Employee)
router.post("/login", universalLogin);

// REGISTER (New Admin)
router.post("/register", register);

// FORGOT PASSWORD (Admin / Employee)
router.post("/forgot-password", forgotPassword);

// OTP VERIFY + RESET PASSWORD
router.post("/reset-password", resetPassword);

// LOGOUT
router.post("/logout", (req, res) => {
  res.cookie("authToken", "", {
    httpOnly: true,
    expires: new Date(0)
  });

  return res.json({ message: "Logged out successfully" });
});

export default router;
