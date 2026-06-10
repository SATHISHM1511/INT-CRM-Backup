import express from "express";
import * as reportCtrl from "../controllers/reportController.js";

const router = express.Router();

router.get("/daily", reportCtrl.getDailySummary);
router.get("/weekly", reportCtrl.getWeeklySummary);
router.get("/monthly", reportCtrl.getMonthlySummary);

export default router;
