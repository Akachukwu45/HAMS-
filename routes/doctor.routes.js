const express = require('express');
const { requireRole } = require('../middleware/auth');
const {
  showAvailabilityPage,
  storeAvailability,
  showAppointmentsPage,
  approveAppointment,
  rejectAppointment
} = require('../controllers/doctor.controller');

const router = express.Router();

router.use(requireRole('doctor'));

router.get('/availability', showAvailabilityPage);
router.post('/availability', storeAvailability);

router.get('/appointments', showAppointmentsPage);
router.post('/appointments/:id/approve', approveAppointment);
router.post('/appointments/:id/reject', rejectAppointment);

module.exports = router;
