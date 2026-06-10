
const express = require('express');
const router = express.Router();
const { getStats } = require('../controllers/dashboardController');
const verifySuperAdmin = require('../middleware/authMiddleware');

router.get('/stats', verifySuperAdmin, getStats);

module.exports = router;
