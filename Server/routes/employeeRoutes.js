import express from "express";
import {
  employeeLogin,
  updatePassword,
  employeeOnboard
} from "../controllers/employeeController.js";

const router = express.Router();

router.post("/login", employeeLogin);
router.post("/update-password", updatePassword);
router.post("/onboard", employeeOnboard);

export default router;
