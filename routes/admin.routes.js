const express = require('express');
const { requireRole } = require('../middleware/auth');
const {
  showDashboard,
  showCreateDoctor,
  storeDoctor
} = require('../controllers/admin.controller');

const router = express.Router();

router.use(requireRole('admin'));

router.get('/dashboard', showDashboard);
router.get('/doctors/create', showCreateDoctor);
router.post('/doctors', storeDoctor);

module.exports = router;
