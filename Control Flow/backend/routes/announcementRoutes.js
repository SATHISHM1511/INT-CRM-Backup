
const express = require('express');
const router = express.Router();
const { getAnnouncements, createAnnouncement, updateAnnouncement, deleteAnnouncement, incrementViews, notifySuperAdmin } = require('../controllers/announcementController');
const verifySuperAdmin = require('../middleware/authMiddleware');

router.get('/', verifySuperAdmin, getAnnouncements);
router.post('/', verifySuperAdmin, createAnnouncement);
router.put('/:id', verifySuperAdmin, updateAnnouncement);
// Route to increment views
router.post('/:id/views', verifySuperAdmin, incrementViews);
router.delete('/:id', verifySuperAdmin, deleteAnnouncement);

// Route for Admin to Notify Super Admin (No Super Admin Token required, or use API Key if needed, but keeping open for local flow as requested)
router.post('/notify', notifySuperAdmin);

module.exports = router;