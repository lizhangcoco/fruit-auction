const { getDb } = require('../db');

function list() {
  return getDb().prepare('SELECT payload FROM market_data ORDER BY id').all()
    .map((row) => {
      try {
        return JSON.parse(row.payload);
      } catch (e) {
        return null;
      }
    })
    .filter(Boolean);
}

function add(payload) {
  getDb().prepare('INSERT INTO market_data (payload) VALUES (?)').run(JSON.stringify(payload));
  return payload;
}

module.exports = { list, add };
