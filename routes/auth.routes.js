const express = require('express');
const {
  showLogin,
  showRegister,
  registerPatient,
  login,
  logout
} = require('../controllers/auth.controller');

const router = express.Router();

router.get('/login', showLogin);
router.post('/login', login);

router.get('/register', showRegister);
router.post('/register', registerPatient);

router.post('/logout', logout);

module.exports = router;
