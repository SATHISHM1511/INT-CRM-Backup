const express = require('express');
const router = express.Router();
const { getTickets, createTicket, updateTicket, getMessages, addReply } = require('../controllers/supportController');
const verifySuperAdmin = require('../middleware/authMiddleware');

// Matches /api/support/tickets
router.get('/tickets', verifySuperAdmin, getTickets);
router.post('/tickets', verifySuperAdmin, createTicket);
router.put('/tickets/:id', verifySuperAdmin, updateTicket);

// Matches /api/support/tickets/:id/messages
router.get('/tickets/:id/messages', verifySuperAdmin, getMessages);
router.post('/tickets/:id/messages', verifySuperAdmin, addReply);

module.exports = router;