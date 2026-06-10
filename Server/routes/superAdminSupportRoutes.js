
import express from "express";
import { getSuperAdminTickets, updateTicketStatus } from "../controllers/helpController.js";

const router = express.Router();

// GET all tickets for Super Admin
router.get("/tickets", getSuperAdminTickets);

// PATCH ticket status
router.patch("/tickets/:id", updateTicketStatus);

export default router;
