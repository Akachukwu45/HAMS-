const { getDb } = require('../config/db');

function timeToMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(totalMinutes) {
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const minutes = String(totalMinutes % 60).padStart(2, '0');
  return `${hours}:${minutes}`;
}

function calculateEndTime(startTime, durationMinutes) {
  return minutesToTime(timeToMinutes(startTime) + Number(durationMinutes));
}

function isWithinAvailability(slot, startTime, endTime) {
  return (
    timeToMinutes(startTime) >= timeToMinutes(slot.start_time) &&
    timeToMinutes(endTime) <= timeToMinutes(slot.end_time)
  );
}

async function getPatientByUserId(userId) {
  const db = await getDb();

  return db.get(
    `
    SELECT p.*, u.name AS patient_name
    FROM patients p
    JOIN users u ON u.id = p.user_id
    WHERE p.user_id = ?
    `,
    [userId]
  );
}

async function getAvailableSlots() {
  const db = await getDb();

  return db.all(
    `
    SELECT
      da.id,
      da.available_date,
      da.start_time,
      da.end_time,
      d.id AS doctor_id,
      u.name AS doctor_name,
      d.specialization
    FROM doctor_availabilities da
    JOIN doctors d ON d.id = da.doctor_id
    JOIN users u ON u.id = d.user_id
    WHERE da.status = 'available'
    ORDER BY da.available_date ASC, da.start_time ASC
    `
  );
}

async function getPatientAppointments(patientId) {
  const db = await getDb();

  return db.all(
    `
    SELECT
      a.id,
      a.appointment_date,
      a.appointment_time,
      a.appointment_end_time,
      a.duration_minutes,
      a.reason,
      a.status,
      u.name AS doctor_name,
      d.specialization
    FROM appointments a
    JOIN doctors d ON d.id = a.doctor_id
    JOIN users u ON u.id = d.user_id
    WHERE a.patient_id = ?
    ORDER BY a.appointment_date DESC, a.appointment_time DESC
    `,
    [patientId]
  );
}

async function suggestAvailableSlot(durationMinutes = 30) {
  const db = await getDb();

  const slots = await db.all(
    `
    SELECT
      da.id,
      da.available_date,
      da.start_time,
      da.end_time,
      u.name AS doctor_name,
      d.specialization
    FROM doctor_availabilities da
    JOIN doctors d ON d.id = da.doctor_id
    JOIN users u ON u.id = d.user_id
    WHERE da.status = 'available'
    ORDER BY da.available_date ASC, da.start_time ASC
    `
  );

  return slots.find((slot) => {
    return timeToMinutes(slot.end_time) - timeToMinutes(slot.start_time) >= Number(durationMinutes);
  }) || null;
}

async function hasConfirmedOverlap({ doctorId, date, startTime, endTime, excludeAppointmentId = null }) {
  const db = await getDb();

  const params = [doctorId, date, startTime, endTime];
  let excludeSql = '';

  if (excludeAppointmentId) {
    excludeSql = 'AND id != ?';
    params.push(excludeAppointmentId);
  }

  const overlappingAppointment = await db.get(
    `
    SELECT id
    FROM appointments
    WHERE doctor_id = ?
      AND appointment_date = ?
      AND status = 'confirmed'
      AND (? < appointment_end_time AND ? > appointment_time)
      ${excludeSql}
    LIMIT 1
    `,
    params
  );

  return Boolean(overlappingAppointment);
}

async function requestAppointment({ patientId, doctorAvailabilityId, startTime, durationMinutes, reason }) {
  const db = await getDb();

  if (!doctorAvailabilityId || !startTime || !durationMinutes) {
    throw new Error('Please select doctor availability, start time, and duration.');
  }

  const allowedDurations = [30, 60, 90, 120];
  const duration = Number(durationMinutes);

  if (!allowedDurations.includes(duration)) {
    throw new Error('Invalid duration selected.');
  }

  const endTime = calculateEndTime(startTime, duration);

  const slot = await db.get(
    `
    SELECT da.*, d.id AS doctor_id
    FROM doctor_availabilities da
    JOIN doctors d ON d.id = da.doctor_id
    WHERE da.id = ? AND da.status = 'available'
    `,
    [doctorAvailabilityId]
  );

  if (!slot) {
    const suggestedSlot = await suggestAvailableSlot(duration);
    return {
      requested: false,
      suggestedSlot,
      message: 'Selected doctor availability was not found.'
    };
  }

  if (!isWithinAvailability(slot, startTime, endTime)) {
    const suggestedSlot = await suggestAvailableSlot(duration);
    return {
      requested: false,
      suggestedSlot,
      message: 'Selected time and duration are outside the doctor availability window.'
    };
  }

  await db.run(
    `
    INSERT INTO appointments
      (
        patient_id,
        doctor_id,
        doctor_availability_id,
        appointment_date,
        appointment_time,
        appointment_end_time,
        duration_minutes,
        reason,
        status
      )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')
    `,
    [
      patientId,
      slot.doctor_id,
      slot.id,
      slot.available_date,
      startTime,
      endTime,
      duration,
      reason || null
    ]
  );

  return { requested: true };
}

module.exports = {
  getPatientByUserId,
  getAvailableSlots,
  getPatientAppointments,
  requestAppointment,
  hasConfirmedOverlap
};
