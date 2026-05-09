const express = require('express');
const { requireRole } = require('../middleware/auth');
const {
  showAppointmentsPage,
  storeAppointment
} = require('../controllers/patient.controller');

const router = express.Router();

router.use(requireRole('patient'));

router.get('/appointments', showAppointmentsPage);
router.post('/appointments', storeAppointment);

module.exports = router;
