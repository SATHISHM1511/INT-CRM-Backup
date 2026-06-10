// routes/projects.js
import express from "express";
import {
    createProject,
    getProjects,
    updateProject,
    uploadProjectDocument,
    addReply,
    deleteProject,
    deleteProjectDocument,
    markProjectRead
} from "../controllers/projectController.js";
import {
    addProjectTask,
    getProjectTasks,
    updateTaskStatus,
    deleteProjectTask
} from "../controllers/projectTaskController.js";
import { authMiddleware } from "../middleware/auth.js";
import { upload } from "../middleware/uploadMiddleware.js";

const router = express.Router();

// Projects
router.post("/create", authMiddleware, createProject);
router.get("/", authMiddleware, getProjects);
router.put("/:id", authMiddleware, updateProject);
router.delete("/:id", authMiddleware, deleteProject);

// Documents
router.post("/:id/upload", authMiddleware, upload.single("file"), uploadProjectDocument);
router.delete("/:id/documents/:docId", authMiddleware, deleteProjectDocument);

// Replies
// Replies
router.post("/:id/reply", authMiddleware, addReply);
router.put("/:id/read", authMiddleware, markProjectRead);

// Tasks (NEW)
router.post("/:projectId/tasks", authMiddleware, addProjectTask);
router.get("/:projectId/tasks", authMiddleware, getProjectTasks);
router.put("/tasks/:taskId", authMiddleware, updateTaskStatus);
router.delete("/tasks/:taskId", authMiddleware, deleteProjectTask);

export default router;
