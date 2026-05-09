const {
  getDoctorByUserId,
  getDoctorAvailability,
  createAvailability
} = require('../services/availability.service');

const { getDb } = require('../config/db');
const { hasConfirmedOverlap } = require('../services/appointment.service');

async function showAvailabilityPage(req, res) {
  const doctor = await getDoctorByUserId(req.session.user.id);
  const availabilities = await getDoctorAvailability(doctor.id);

  return res.render('doctor/availability', {
    title: 'Doctor Availability',
    doctor,
    availabilities
  });
}

async function storeAvailability(req, res) {
  const { availableDate, startTime, endTime } = req.body;
  const doctor = await getDoctorByUserId(req.session.user.id);

  try {
    await createAvailability({
      doctorId: doctor.id,
      availableDate,
      startTime,
      endTime
    });

    req.flash('success', 'Availability window created successfully.');
    return res.redirect('/doctor/availability');
  } catch (error) {
    req.flash('error', error.message);
    return res.redirect('/doctor/availability');
  }
}

async function showAppointmentsPage(req, res) {
  const db = await getDb();
  const doctor = await getDoctorByUserId(req.session.user.id);

  const appointments = await db.all(
    `
    SELECT
      a.*,
      patientUser.name AS patient_name,
      patientUser.email AS patient_email,
      p.phone AS patient_phone
    FROM appointments a
    JOIN patients p ON p.id = a.patient_id
    JOIN users patientUser ON patientUser.id = p.user_id
    WHERE a.doctor_id = ?
    ORDER BY
      CASE a.status
        WHEN 'pending' THEN 1
        WHEN 'confirmed' THEN 2
        ELSE 3
      END,
      a.appointment_date ASC,
      a.appointment_time ASC
    `,
    [doctor.id]
  );

  return res.render('doctor/appointments', {
    title: 'Doctor Appointments',
    appointments
  });
}

async function approveAppointment(req, res) {
  const db = await getDb();
  const doctor = await getDoctorByUserId(req.session.user.id);
  const appointmentId = req.params.id;

  const appointment = await db.get(
    `
    SELECT *
    FROM appointments
    WHERE id = ? AND doctor_id = ? AND status = 'pending'
    `,
    [appointmentId, doctor.id]
  );

  if (!appointment) {
    req.flash('error', 'Pending appointment request was not found.');
    return res.redirect('/doctor/appointments');
  }

  const overlapExists = await hasConfirmedOverlap({
    doctorId: doctor.id,
    date: appointment.appointment_date,
    startTime: appointment.appointment_time,
    endTime: appointment.appointment_end_time,
    excludeAppointmentId: appointment.id
  });

  if (overlapExists) {
    req.flash('error', 'This request conflicts with an already approved appointment.');
    return res.redirect('/doctor/appointments');
  }

  await db.run(
    `
    UPDATE appointments
    SET status = 'confirmed', updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    `,
    [appointment.id]
  );

  req.flash('success', 'Appointment approved successfully.');
  return res.redirect('/doctor/appointments');
}

async function rejectAppointment(req, res) {
  const db = await getDb();
  const doctor = await getDoctorByUserId(req.session.user.id);
  const appointmentId = req.params.id;

  const appointment = await db.get(
    `
    SELECT *
    FROM appointments
    WHERE id = ? AND doctor_id = ? AND status = 'pending'
    `,
    [appointmentId, doctor.id]
  );

  if (!appointment) {
    req.flash('error', 'Pending appointment request was not found.');
    return res.redirect('/doctor/appointments');
  }

  await db.run(
    `
    UPDATE appointments
    SET status = 'rejected', updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
    `,
    [appointment.id]
  );

  req.flash('success', 'Appointment request rejected.');
  return res.redirect('/doctor/appointments');
}

module.exports = {
  showAvailabilityPage,
  storeAvailability,
  showAppointmentsPage,
  approveAppointment,
  rejectAppointment
};
