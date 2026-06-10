
const express = require('express');
const router = express.Router();
const { getLogs, getLoginHistory } = require('../controllers/systemActivityController');
const verifySuperAdmin = require('../middleware/authMiddleware');

router.get('/', verifySuperAdmin, getLogs);
router.get('/login-history', verifySuperAdmin, getLoginHistory);
// router.get('/export', verifySuperAdmin, exportLogs); // Future

module.exports = router;
