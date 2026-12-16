const { getDb } = require('../db');

function mapAnnouncement(row) {
  if (!row) return null;
  return {
    _id: row.id,
    title: row.title,
    type: row.type,
    content: row.content,
    level: row.level,
    pinned: Boolean(row.pinned),
    createdAt: row.created_at,
  };
}

function all() {
  return getDb().prepare('SELECT * FROM announcements ORDER BY pinned DESC, created_at DESC')
    .all()
    .map(mapAnnouncement);
}

function create({ title, content, type, level, pinned }) {
  const announcement = {
    _id: String(Date.now()),
    title,
    content,
    type: type || 'info',
    level: level || 'normal',
    pinned: Boolean(pinned),
    createdAt: new Date().toISOString(),
  };
  getDb().prepare(`
    INSERT INTO announcements (id, title, type, content, level, pinned, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    announcement._id,
    announcement.title,
    announcement.type,
    announcement.content,
    announcement.level,
    announcement.pinned ? 1 : 0,
    announcement.createdAt,
  );
  return announcement;
}

function remove(id) {
  return getDb().prepare('DELETE FROM announcements WHERE id = ?').run(String(id)).changes > 0;
}

module.exports = { all, create, remove };
