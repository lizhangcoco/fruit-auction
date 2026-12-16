const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const config = require('../config');
const seedData = require('./seed-data.json');

let db = null;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  email TEXT,
  role TEXT NOT NULL,
  company_name TEXT,
  warehouse TEXT
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS fruits (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT,
  price REAL,
  unit TEXT,
  origin TEXT,
  quality TEXT,
  description TEXT,
  stock INTEGER DEFAULT 0,
  sold INTEGER DEFAULT 0,
  rating REAL,
  seller TEXT,
  status TEXT,
  emoji TEXT,
  bg_color TEXT,
  image TEXT,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_no TEXT,
  buyer TEXT,
  seller TEXT,
  items TEXT NOT NULL,
  total_amount REAL,
  status TEXT,
  shipping_address TEXT,
  seller_warehouse TEXT,
  logistics TEXT,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  title TEXT,
  type TEXT,
  content TEXT,
  level TEXT,
  pinned INTEGER DEFAULT 0,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS auctions (
  id TEXT PRIMARY KEY,
  name TEXT,
  description TEXT,
  image TEXT,
  category TEXT,
  seller TEXT,
  start_price REAL,
  current_price REAL,
  bid_increment REAL,
  total_quantity INTEGER,
  unit TEXT,
  end_time TEXT,
  status TEXT,
  bids TEXT NOT NULL,
  bid_count INTEGER DEFAULT 0,
  winner TEXT,
  winner_name TEXT,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS market_data (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  payload TEXT NOT NULL
);
`;

function insertSeed(db) {
  const insertUser = db.prepare(`
    INSERT INTO users (id, username, password_hash, email, role, company_name, warehouse)
    VALUES (@id, @username, @password_hash, @email, @role, @company_name, @warehouse)
  `);
  const insertCategory = db.prepare(`
    INSERT INTO categories (id, name, description, created_at)
    VALUES (@id, @name, @description, @created_at)
  `);
  const insertFruit = db.prepare(`
    INSERT INTO fruits (id, name, category, price, unit, origin, quality, description, stock, sold, rating, seller, status, emoji, bg_color, image, created_at)
    VALUES (@id, @name, @category, @price, @unit, @origin, @quality, @description, @stock, @sold, @rating, @seller, @status, @emoji, @bg_color, @image, @created_at)
  `);
  const insertOrder = db.prepare(`
    INSERT INTO orders (id, order_no, buyer, seller, items, total_amount, status, shipping_address, seller_warehouse, logistics, created_at)
    VALUES (@id, @order_no, @buyer, @seller, @items, @total_amount, @status, @shipping_address, @seller_warehouse, @logistics, @created_at)
  `);
  const insertAnnouncement = db.prepare(`
    INSERT INTO announcements (id, title, type, content, level, pinned, created_at)
    VALUES (@id, @title, @type, @content, @level, @pinned, @created_at)
  `);
  const insertAuction = db.prepare(`
    INSERT INTO auctions (id, name, description, image, category, seller, start_price, current_price, bid_increment, total_quantity, unit, end_time, status, bids, bid_count, winner, winner_name, created_at)
    VALUES (@id, @name, @description, @image, @category, @seller, @start_price, @current_price, @bid_increment, @total_quantity, @unit, @end_time, @status, @bids, @bid_count, @winner, @winner_name, @created_at)
  `);
  const insertMarket = db.prepare('INSERT INTO market_data (payload) VALUES (?)');

  const tx = db.transaction(() => {
    for (const u of seedData.users) {
      insertUser.run({
        id: u._id,
        username: u.username,
        password_hash: u.passwordHash,
        email: u.email || '',
        role: u.role,
        company_name: u.companyName || '',
        warehouse: u.warehouse || null,
      });
    }
    for (const c of seedData.categories) {
      insertCategory.run({
        id: c._id,
        name: c.name,
        description: c.description || '',
        created_at: c.createdAt || new Date().toISOString(),
      });
    }
    for (const f of seedData.fruits) {
      insertFruit.run({
        id: f._id,
        name: f.name,
        category: f.category || '',
        price: f.price,
        unit: f.unit || '',
        origin: f.origin || '',
        quality: f.quality || '',
        description: f.description || '',
        stock: f.stock || 0,
        sold: f.sold || 0,
        rating: f.rating || 0,
        seller: f.seller || '',
        status: f.status || 'approved',
        emoji: f.emoji || '',
        bg_color: f.bgColor || '',
        image: f.image || '',
        created_at: f.createdAt || new Date().toISOString(),
      });
    }
    for (const o of seedData.orders) {
      insertOrder.run({
        id: o._id,
        order_no: o.orderNo || '',
        buyer: o.buyer || '',
        seller: o.seller || '',
        items: JSON.stringify(o.items || []),
        total_amount: o.totalAmount || 0,
        status: o.status || 'pending',
        shipping_address: o.shippingAddress || '',
        seller_warehouse: o.sellerWarehouse || null,
        logistics: o.logistics ? JSON.stringify(o.logistics) : null,
        created_at: o.createdAt || new Date().toISOString(),
      });
    }
    for (const a of seedData.announcements) {
      insertAnnouncement.run({
        id: a._id,
        title: a.title,
        type: a.type || 'info',
        content: a.content,
        level: a.level || 'normal',
        pinned: a.pinned ? 1 : 0,
        created_at: a.createdAt || new Date().toISOString(),
      });
    }
    for (const a of seedData.auctions) {
      insertAuction.run({
        id: a._id,
        name: a.name,
        description: a.description || '',
        image: a.image || '',
        category: a.category || '',
        seller: a.seller || '',
        start_price: a.startPrice,
        current_price: a.currentPrice,
        bid_increment: a.bidIncrement,
        total_quantity: a.totalQuantity,
        unit: a.unit || '',
        end_time: a.endTime,
        status: a.status || 'active',
        bids: JSON.stringify(a.bids || []),
        bid_count: a.bidCount || 0,
        winner: a.winner || null,
        winner_name: a.winnerName || null,
        created_at: a.createdAt || new Date().toISOString(),
      });
    }
    for (const m of seedData.marketData) {
      insertMarket.run(JSON.stringify(m));
    }
  });
  tx();
}

function openDatabase() {
  if (db) return db;
  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
  db = new Database(config.dbPath);
  db.pragma('journal_mode = WAL');
  db.exec(SCHEMA);
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (count === 0) insertSeed(db);
  return db;
}

function getDb() {
  return db || openDatabase();
}

module.exports = { getDb, openDatabase };
