const { createDoctor, getAdminReport } = require('../services/admin.service');

async function showDashboard(req, res) {
  const report = await getAdminReport();

  return res.render('admin/dashboard', {
    title: 'Admin Dashboard',
    report
  });
}

function showCreateDoctor(req, res) {
  return res.render('admin/create-doctor', {
    title: 'Create Doctor'
  });
}

async function storeDoctor(req, res) {
  try {
    await createDoctor(req.body);
    req.flash('success', 'Doctor account created successfully.');
    return res.redirect('/admin/dashboard');
  } catch (error) {
    req.flash('error', error.message);
    return res.redirect('/admin/doctors/create');
  }
}

module.exports = {
  showDashboard,
  showCreateDoctor,
  storeDoctor
};
