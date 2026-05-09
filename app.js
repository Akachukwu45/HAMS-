const express = require('express');
const session = require('express-session');
const flash = require('connect-flash');
const path = require('path');

const { initDb } = require('./config/db');

const authRoutes = require('./routes/auth.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const doctorRoutes = require('./routes/doctor.routes');
const patientRoutes = require('./routes/patient.routes');
const adminRoutes = require('./routes/admin.routes');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'hams_dev_secret_change_me',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax'
    }
  })
);

app.use(flash());

app.use((req, res, next) => {
  res.locals.currentUser = req.session.user || null;
  res.locals.success = req.flash('success');
  res.locals.error = req.flash('error');
  res.locals.info = req.flash('info');
  next();
});

app.get('/', (req, res) => {
  if (req.session.user) return res.redirect('/dashboard');
  return res.render('index', { title: 'Healthcare Appointment Management System' });
});

app.use('/', authRoutes);
app.use('/dashboard', dashboardRoutes);
app.use('/doctor', doctorRoutes);
app.use('/patient', patientRoutes);
app.use('/admin', adminRoutes);

app.use((req, res) => {
  res.status(404).render('errors', {
    title: 'Page Not Found',
    message: 'The page you are looking for does not exist.'
  });
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`HAMS running at http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error('Failed to start HAMS:', error);
    process.exit(1);
  });
