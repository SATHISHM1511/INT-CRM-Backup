import express from "express";
import * as holidayCtrl from "../controllers/holidayController.js";
import { authMiddleware } from "../middleware/auth.js";

const router = express.Router();

// Get Holidays - Public to authenticated users (Employee + Admin)
router.get("/", authMiddleware, holidayCtrl.getHolidays);

// Add/Delete - Admin Only
// Using 'isAdmin' middleware if available, or just auth if roles checked differently.
// From Context: Server/server.js uses 'adminRoutes', etc. Usually 'isAdmin' is a middleware.
// I'll verify if 'isAdmin' exists in auth.js, otherwise I'll stick to authMiddleware and check role in controller or assume authMiddleware.
// Wait, looking at server.js: import { authMiddleware } from "./middleware/auth.js";
// I will check auth.js content if possible, but safe bet is:
// router.post("/", authMiddleware, (req, res, next) => { if(req.user.role !== 'admin') return res.sendStatus(403); next(); }, ...)

router.post("/", authMiddleware, (req, res, next) => {
    if (req.user && req.user.role === 'admin') next();
    else res.status(403).json({ message: "Admins only" });
}, holidayCtrl.addHoliday);

router.delete("/:id", authMiddleware, (req, res, next) => {
    if (req.user && req.user.role === 'admin') next();
    else res.status(403).json({ message: "Admins only" });
}, holidayCtrl.deleteHoliday);

export default router;
