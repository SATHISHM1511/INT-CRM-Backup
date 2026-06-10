
const express = require('express');
const router = express.Router();
const { getAllCompanies, createCompany, updateCompany, deleteCompany } = require('../controllers/companyController');
const verifySuperAdmin = require('../middleware/authMiddleware');

router.get('/', verifySuperAdmin, getAllCompanies);
router.post('/', verifySuperAdmin, createCompany);
router.put('/:id', verifySuperAdmin, updateCompany);
router.delete('/:id', verifySuperAdmin, deleteCompany);

module.exports = router;