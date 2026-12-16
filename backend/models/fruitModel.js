const { getDb } = require('../db');

function mapFruit(row) {
  if (!row) return null;
  return {
    _id: row.id,
    name: row.name,
    category: row.category,
    price: row.price,
    unit: row.unit,
    origin: row.origin,
    quality: row.quality,
    description: row.description,
    stock: row.stock,
    sold: row.sold,
    rating: row.rating,
    seller: row.seller,
    status: row.status,
    emoji: row.emoji,
    bgColor: row.bg_color,
    image: row.image,
    createdAt: row.created_at,
  };
}

function all() {
  return getDb().prepare('SELECT * FROM fruits ORDER BY rowid').all().map(mapFruit);
}

function findById(id) {
  return mapFruit(getDb().prepare('SELECT * FROM fruits WHERE id = ?').get(String(id)));
}

function create(fruit) {
  getDb().prepare(`
    INSERT INTO fruits (id, name, category, price, unit, origin, quality, description, stock, sold, rating, seller, status, emoji, bg_color, image, created_at)
    VALUES (@id, @name, @category, @price, @unit, @origin, @quality, @description, @stock, @sold, @rating, @seller, @status, @emoji, @bg_color, @image, @created_at)
  `).run({
    id: fruit._id,
    name: fruit.name,
    category: fruit.category || '',
    price: fruit.price,
    unit: fruit.unit || '',
    origin: fruit.origin || '',
    quality: fruit.quality || '',
    description: fruit.description || '',
    stock: fruit.stock || 0,
    sold: fruit.sold || 0,
    rating: fruit.rating || 0,
    seller: fruit.seller || '',
    status: fruit.status || 'approved',
    emoji: fruit.emoji || '',
    bg_color: fruit.bgColor || '',
    image: fruit.image || '',
    created_at: fruit.createdAt || new Date().toISOString(),
  });
  return findById(fruit._id);
}

function update(id, patch) {
  const current = findById(id);
  if (!current) return null;
  const merged = { ...current, ...patch };
  getDb().prepare(`
    UPDATE fruits SET id = @id, name = @name, category = @category, price = @price, unit = @unit,
      origin = @origin, quality = @quality, description = @description, stock = @stock, sold = @sold,
      rating = @rating, seller = @seller, status = @status, emoji = @emoji, bg_color = @bg_color,
      image = @image, created_at = @created_at
    WHERE id = @oldId
  `).run({
    id: merged._id,
    oldId: String(id),
    name: merged.name,
    category: merged.category || '',
    price: merged.price,
    unit: merged.unit || '',
    origin: merged.origin || '',
    quality: merged.quality || '',
    description: merged.description || '',
    stock: merged.stock || 0,
    sold: merged.sold || 0,
    rating: merged.rating || 0,
    seller: merged.seller || '',
    status: merged.status || '',
    emoji: merged.emoji || '',
    bg_color: merged.bgColor || '',
    image: merged.image || '',
    created_at: merged.createdAt || new Date().toISOString(),
  });
  return findById(merged._id);
}

function remove(id) {
  return getDb().prepare('DELETE FROM fruits WHERE id = ?').run(String(id)).changes > 0;
}

function adjustStock(id, stockDelta, soldDelta) {
  getDb().prepare('UPDATE fruits SET stock = stock + ?, sold = sold + ? WHERE id = ?')
    .run(stockDelta, soldDelta, String(id));
}

module.exports = { all, findById, create, update, remove, adjustStock };
