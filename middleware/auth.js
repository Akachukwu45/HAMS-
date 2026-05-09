function requireAuth(req, res, next) {
  if (!req.session.user) {
    req.flash('error', 'Please login to continue.');
    return res.redirect('/login');
  }

  return next();
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.session.user) {
      req.flash('error', 'Please login to continue.');
      return res.redirect('/login');
    }

    if (req.session.user.role !== role) {
      return res.status(403).render('errors', {
        title: 'Access Denied',
        message: 'You are not allowed to access this page.'
      });
    }

    return next();
  };
}

module.exports = { requireAuth, requireRole };
