
const express = require('express');
const router = express.Router();
const { getSettings, updateSettings } = require('../controllers/settingsController');
const verifySuperAdmin = require('../middleware/authMiddleware');

router.get('/', verifySuperAdmin, getSettings);
router.post('/', verifySuperAdmin, updateSettings);

module.exports = router;