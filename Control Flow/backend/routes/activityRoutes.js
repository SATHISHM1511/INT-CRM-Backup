const express = require('express');
const router = express.Router();
const { getLogs } = require("../controllers/systemActivityController");
const verifySuperAdmin = require("../middleware/authMiddleware");

// Frontend calls /api/system-activity?category=...
router.get('/', verifySuperAdmin, getLogs);

module.exports = router;