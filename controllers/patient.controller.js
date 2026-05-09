const {
  getPatientByUserId,
  getAvailableSlots,
  getPatientAppointments,
  requestAppointment
} = require('../services/appointment.service');

async function showAppointmentsPage(req, res) {
  const patient = await getPatientByUserId(req.session.user.id);
  const availableSlots = await getAvailableSlots();
  const appointments = await getPatientAppointments(patient.id);

  return res.render('patient/appointments', {
    title: 'Patient Appointments',
    availableSlots,
    availableSlotsJson: JSON.stringify(availableSlots),
    appointments
  });
}

async function storeAppointment(req, res) {
  const { doctorAvailabilityId, startTime, durationMinutes, reason } = req.body;
  const patient = await getPatientByUserId(req.session.user.id);

  try {
    const result = await requestAppointment({
      patientId: patient.id,
      doctorAvailabilityId,
      startTime,
      durationMinutes,
      reason
    });

    if (!result.requested) {
      if (result.suggestedSlot) {
        req.flash(
          'info',
          `${result.message} Suggested availability: ${result.suggestedSlot.doctor_name}, ${result.suggestedSlot.specialization}, ${result.suggestedSlot.available_date} from ${result.suggestedSlot.start_time} to ${result.suggestedSlot.end_time}.`
        );
      } else {
        req.flash('error', `${result.message} No alternative availability was found.`);
      }

      return res.redirect('/patient/appointments');
    }

    req.flash('success', 'Appointment request submitted. Waiting for doctor approval.');
    return res.redirect('/patient/appointments');
  } catch (error) {
    req.flash('error', error.message || 'Could not request appointment.');
    return res.redirect('/patient/appointments');
  }
}

module.exports = {
  showAppointmentsPage,
  storeAppointment
};
