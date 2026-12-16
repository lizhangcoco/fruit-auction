const { getDb } = require('../db');

function mapCategory(row) {
  if (!row) return null;
  return {
    _id: row.id,
    name: row.name,
    description: row.description,
    createdAt: row.created_at,
  };
}

function all() {
  return getDb().prepare('SELECT * FROM categories ORDER BY rowid').all().map(mapCategory);
}

function findByName(name) {
  return mapCategory(getDb().prepare('SELECT * FROM categories WHERE name = ?').get(name));
}

function create({ name, description }) {
  const id = String(Date.now());
  const createdAt = new Date().toISOString();
  getDb().prepare('INSERT INTO categories (id, name, description, created_at) VALUES (?, ?, ?, ?)')
    .run(id, name, description || '', createdAt);
  return { _id: id, name, description: description || '', createdAt };
}

function remove(id) {
  return getDb().prepare('DELETE FROM categories WHERE id = ?').run(String(id)).changes > 0;
}

module.exports = { all, findByName, create, remove };
