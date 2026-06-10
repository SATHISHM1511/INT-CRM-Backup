
const express = require('express');
const router = express.Router();
const { getAllUsers, updateUser, deleteUser, sendOtp, verifyOtpAndReset, createAdmin } = require('../controllers/userController');
const verifySuperAdmin = require('../middleware/authMiddleware');

router.get('/', verifySuperAdmin, getAllUsers);
router.put('/:id', verifySuperAdmin, updateUser);
router.delete('/:id', verifySuperAdmin, deleteUser);
router.post('/create-admin', verifySuperAdmin, createAdmin);
router.post('/reset-password/send-otp', verifySuperAdmin, sendOtp);
router.post('/reset-password/verify', verifySuperAdmin, verifyOtpAndReset);

module.exports = router;