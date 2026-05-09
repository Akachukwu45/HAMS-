const express = require('express');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  const { role } = req.session.user;

  if (role === 'doctor') return res.redirect('/doctor/availability');
  if (role === 'patient') return res.redirect('/patient/appointments');
  if (role === 'admin') return res.redirect('/admin/dashboard');

  return res.redirect('/');
});

module.exports = router;
