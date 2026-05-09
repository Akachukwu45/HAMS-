const bcrypt = require('bcryptjs');
const { getDb } = require('../config/db');

async function createDoctor({ name, email, password, specialization, department, phone }) {
  const db = await getDb();

  if (!name || !email || !password || !specialization) {
    throw new Error('Name, email, password, and specialization are required.');
  }

  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const existingUser = await db.get(
    `SELECT id FROM users WHERE email = ?`,
    [email.trim().toLowerCase()]
  );

  if (existingUser) {
    throw new Error('Email address already exists.');
  }

  try {
    await db.exec('BEGIN IMMEDIATE TRANSACTION');

    const passwordHash = await bcrypt.hash(password, 10);

    const userResult = await db.run(
      `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'doctor')`,
      [name.trim(), email.trim().toLowerCase(), passwordHash]
    );

    await db.run(
      `
      INSERT INTO doctors (user_id, specialization, department, phone)
      VALUES (?, ?, ?, ?)
      `,
      [userResult.lastID, specialization.trim(), department || null, phone || null]
    );

    await db.exec('COMMIT');

    return userResult.lastID;
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }
}

async function getAdminReport() {
  const db = await getDb();

  const summary = {
    doctors: await db.get(`SELECT COUNT(*) AS total FROM doctors`),
    patients: await db.get(`SELECT COUNT(*) AS total FROM patients`),
    appointments: await db.get(`SELECT COUNT(*) AS total FROM appointments`),
    availableSlots: await db.get(`SELECT COUNT(*) AS total FROM doctor_availabilities WHERE status = 'available'`),
    pendingAppointments: await db.get(`SELECT COUNT(*) AS total FROM appointments WHERE status = 'pending'`),
    confirmedAppointments: await db.get(`SELECT COUNT(*) AS total FROM appointments WHERE status = 'confirmed'`)
  };

  const doctors = await db.all(
    `
    SELECT
      d.id,
      u.name,
      u.email,
      d.specialization,
      d.department,
      d.phone,
      COUNT(a.id) AS appointment_count
    FROM doctors d
    JOIN users u ON u.id = d.user_id
    LEFT JOIN appointments a ON a.doctor_id = d.id
    GROUP BY d.id, u.name, u.email, d.specialization, d.department, d.phone
    ORDER BY u.name ASC
    `
  );

  const patients = await db.all(
    `
    SELECT
      p.id,
      u.name,
      u.email,
      p.phone,
      p.date_of_birth,
      p.address,
      COUNT(a.id) AS appointment_count
    FROM patients p
    JOIN users u ON u.id = p.user_id
    LEFT JOIN appointments a ON a.patient_id = p.id
    GROUP BY p.id, u.name, u.email, p.phone, p.date_of_birth, p.address
    ORDER BY u.name ASC
    `
  );

  const appointments = await db.all(
    `
    SELECT
      a.id,
      a.appointment_date,
      a.appointment_time,
      a.appointment_end_time,
      a.duration_minutes,
      a.reason,
      a.status,
      patientUser.name AS patient_name,
      doctorUser.name AS doctor_name,
      d.specialization
    FROM appointments a
    JOIN patients p ON p.id = a.patient_id
    JOIN users patientUser ON patientUser.id = p.user_id
    JOIN doctors d ON d.id = a.doctor_id
    JOIN users doctorUser ON doctorUser.id = d.user_id
    ORDER BY a.appointment_date DESC, a.appointment_time DESC
    `
  );

  return {
    summary,
    doctors,
    patients,
    appointments
  };
}

module.exports = {
  createDoctor,
  getAdminReport
};
