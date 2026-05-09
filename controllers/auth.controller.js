const bcrypt = require('bcryptjs');
const { getDb } = require('../config/db');
const { createPatientAccount } = require('../services/auth.service');

function showLogin(req, res) {
  if (req.session.user) return res.redirect('/dashboard');
  return res.render('auth/login', { title: 'Login' });
}

function showRegister(req, res) {
  if (req.session.user) return res.redirect('/dashboard');
  return res.render('auth/register', { title: 'Create Patient Account' });
}

async function registerPatient(req, res) {
  try {
    await createPatientAccount(req.body);
    req.flash('success', 'Patient account created successfully. Please login.');
    return res.redirect('/login');
  } catch (error) {
    req.flash('error', error.message);
    return res.redirect('/register');
  }
}

async function login(req, res) {
  const { email, password } = req.body;
  const db = await getDb();

  if (!email || !password) {
    req.flash('error', 'Email and password are required.');
    return res.redirect('/login');
  }

  const user = await db.get(
    `SELECT id, name, email, password_hash, role FROM users WHERE email = ?`,
    [email.trim().toLowerCase()]
  );

  if (!user) {
    req.flash('error', 'Invalid email or password.');
    return res.redirect('/login');
  }

  const isPasswordValid = await bcrypt.compare(password, user.password_hash);

  if (!isPasswordValid) {
    req.flash('error', 'Invalid email or password.');
    return res.redirect('/login');
  }

  req.session.user = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role
  };

  req.flash('success', 'Login successful.');
  return res.redirect('/dashboard');
}

function logout(req, res) {
  req.session.destroy(() => {
    res.redirect('/login');
  });
}

module.exports = {
  showLogin,
  showRegister,
  registerPatient,
  login,
  logout
};
