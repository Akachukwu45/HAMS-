const { getDb } = require('../config/db');

async function getDoctorByUserId(userId) {
  const db = await getDb();

  return db.get(
    `
    SELECT d.*, u.name AS doctor_name
    FROM doctors d
    JOIN users u ON u.id = d.user_id
    WHERE d.user_id = ?
    `,
    [userId]
  );
}

async function getDoctorAvailability(doctorId) {
  const db = await getDb();

  return db.all(
    `
    SELECT *
    FROM doctor_availabilities
    WHERE doctor_id = ?
    ORDER BY available_date ASC, start_time ASC
    `,
    [doctorId]
  );
}

async function createAvailability({ doctorId, availableDate, startTime, endTime }) {
  const db = await getDb();

  if (!availableDate || !startTime || !endTime) {
    throw new Error('Date, start time, and end time are required.');
  }

  if (startTime >= endTime) {
    throw new Error('Start time must be earlier than end time.');
  }

  const overlappingSlot = await db.get(
    `
    SELECT id
    FROM doctor_availabilities
    WHERE doctor_id = ?
      AND available_date = ?
      AND (? < end_time AND ? > start_time)
    `,
    [doctorId, availableDate, startTime, endTime]
  );

  if (overlappingSlot) {
    throw new Error('This availability overlaps with an existing slot.');
  }

  await db.run(
    `
    INSERT INTO doctor_availabilities
      (doctor_id, available_date, start_time, end_time, status)
    VALUES (?, ?, ?, ?, 'available')
    `,
    [doctorId, availableDate, startTime, endTime]
  );
}

module.exports = {
  getDoctorByUserId,
  getDoctorAvailability,
  createAvailability
};
