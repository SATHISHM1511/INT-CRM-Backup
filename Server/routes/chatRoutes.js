import express from "express";
import { authMiddleware } from "../middleware/auth.js";
import {
    getAllUsers,
    getMessages,
    sendMessage,
    createGroup,
    getMyGroups,
    addGroupMembers,
    leaveGroup,
    removeGroupMember,
    deleteGroup,
    markChatAsRead
} from "../controllers/chatController.js";

import multer from "multer";
import path from "path";

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, "uploads/");
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});

const upload = multer({ storage });

const router = express.Router();

router.get("/users", authMiddleware, getAllUsers);
router.get("/groups", authMiddleware, getMyGroups);
router.post("/groups", authMiddleware, createGroup);
router.post("/groups/members", authMiddleware, addGroupMembers);
router.post("/groups/leave", authMiddleware, leaveGroup);
router.post("/groups/remove-member", authMiddleware, removeGroupMember);
router.delete("/groups/:groupId", authMiddleware, deleteGroup);
router.get("/messages", authMiddleware, getMessages);
router.post("/messages", authMiddleware, upload.single("file"), sendMessage);
router.post("/read-chat", authMiddleware, markChatAsRead);

export default router;
