const bcrypt = require('bcryptjs');
const { getDb } = require('../config/db');

async function createPatientAccount({ name, email, password, phone, dateOfBirth, address }) {
  const db = await getDb();

  if (!name || !email || !password) {
    throw new Error('Name, email, and password are required.');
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
      `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'patient')`,
      [name.trim(), email.trim().toLowerCase(), passwordHash]
    );

    await db.run(
      `
      INSERT INTO patients (user_id, phone, date_of_birth, address)
      VALUES (?, ?, ?, ?)
      `,
      [userResult.lastID, phone || null, dateOfBirth || null, address || null]
    );

    await db.exec('COMMIT');

    return userResult.lastID;
  } catch (error) {
    await db.exec('ROLLBACK').catch(() => {});
    throw error;
  }
}

module.exports = {
  createPatientAccount
};
