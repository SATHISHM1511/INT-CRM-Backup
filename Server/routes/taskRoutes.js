import express from "express";
import { authMiddleware } from "../middleware/auth.js";
import {
  createTask,
  getAllTasks,
  addComment,
  markTaskAsRead,
  updateTaskStatus,
  deleteTask
} from "../controllers/taskController.js";

const router = express.Router();

router.post("/create", authMiddleware, createTask);
router.get("/all", authMiddleware, getAllTasks);
router.post("/:id/comment", authMiddleware, addComment);
router.put("/:id/read", authMiddleware, markTaskAsRead);
router.put("/:id/status", authMiddleware, updateTaskStatus);
router.delete("/:id", authMiddleware, deleteTask);

export default router;
