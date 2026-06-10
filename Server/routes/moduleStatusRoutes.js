import express from 'express';
import { getStatus, markAsRead, getUnreadModules, markReadModule } from '../controllers/moduleStatusController.js';
import { authMiddleware } from '../middleware/auth.js';

const router = express.Router();

router.get('/status', authMiddleware, getStatus);
router.post('/read', authMiddleware, markAsRead);

// NEW PROFESSIONAL ENDPOINTS
router.get('/unread-modules', authMiddleware, getUnreadModules);
router.put('/mark-read/:module', authMiddleware, markReadModule);

export default router;
