const { getDb } = require('../db');
const { hashPassword, verifyPassword, needsUpgrade } = require('../utils/password');

function mapUser(row) {
  if (!row) return null;
  return {
    _id: row.id,
    username: row.username,
    passwordHash: row.password_hash,
    email: row.email,
    role: row.role,
    companyName: row.company_name,
    warehouse: row.warehouse,
  };
}

function findById(id) {
  return mapUser(getDb().prepare('SELECT * FROM users WHERE id = ?').get(String(id)));
}

function findByUsername(username) {
  return mapUser(getDb().prepare('SELECT * FROM users WHERE username = ?').get(username));
}

function all() {
  return getDb().prepare('SELECT * FROM users ORDER BY rowid').all().map(mapUser);
}

function create({ username, password, email, role, companyName }) {
  const id = String(Date.now());
  getDb().prepare(`
    INSERT INTO users (id, username, password_hash, email, role, company_name, warehouse)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, username, hashPassword(password), email || '', role, companyName || '', null);
  return findById(id);
}

function updateProfile(id, { email, companyName }) {
  const user = findById(id);
  if (!user) return null;
  const nextEmail = email ? email : user.email;
  const nextCompany = companyName ? companyName : user.companyName;
  getDb().prepare('UPDATE users SET email = ?, company_name = ? WHERE id = ?')
    .run(nextEmail, nextCompany, String(id));
  return findById(id);
}

function verifyCredentials(username, password) {
  const user = findByUsername(username);
  if (!user || !verifyPassword(password, user.passwordHash)) return null;
  if (needsUpgrade(user.passwordHash)) {
    getDb().prepare('UPDATE users SET password_hash = ? WHERE id = ?')
      .run(hashPassword(password), user._id);
  }
  return user;
}

module.exports = { findById, findByUsername, all, create, updateProfile, verifyCredentials };
