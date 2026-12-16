const { getDb } = require('../db');

function parseJSON(value) {
  if (value === null || value === undefined || value === '') return null;
  try {
    return JSON.parse(value);
  } catch (e) {
    return null;
  }
}

function mapOrder(row) {
  if (!row) return null;
  return {
    _id: row.id,
    orderNo: row.order_no,
    buyer: row.buyer,
    seller: row.seller,
    items: parseJSON(row.items) || [],
    totalAmount: row.total_amount,
    status: row.status,
    shippingAddress: row.shipping_address,
    sellerWarehouse: row.seller_warehouse,
    logistics: parseJSON(row.logistics),
    createdAt: row.created_at,
  };
}

function all() {
  return getDb().prepare('SELECT * FROM orders ORDER BY rowid').all().map(mapOrder);
}

function findById(id) {
  return mapOrder(getDb().prepare('SELECT * FROM orders WHERE id = ?').get(String(id)));
}

function create(order) {
  getDb().prepare(`
    INSERT INTO orders (id, order_no, buyer, seller, items, total_amount, status, shipping_address, seller_warehouse, logistics, created_at)
    VALUES (@id, @order_no, @buyer, @seller, @items, @total_amount, @status, @shipping_address, @seller_warehouse, @logistics, @created_at)
  `).run({
    id: order._id,
    order_no: order.orderNo,
    buyer: order.buyer || '',
    seller: order.seller || '',
    items: JSON.stringify(order.items || []),
    total_amount: order.totalAmount,
    status: order.status,
    shipping_address: order.shippingAddress,
    seller_warehouse: order.sellerWarehouse || null,
    logistics: order.logistics ? JSON.stringify(order.logistics) : null,
    created_at: order.createdAt,
  });
  return findById(order._id);
}

function updateStatus(id, status, logistics) {
  const order = findById(id);
  if (!order) return null;
  getDb().prepare('UPDATE orders SET status = ?, logistics = ? WHERE id = ?')
    .run(status, logistics ? JSON.stringify(logistics) : null, String(id));
  return findById(id);
}

function remove(id) {
  return getDb().prepare('DELETE FROM orders WHERE id = ?').run(String(id)).changes > 0;
}

module.exports = { all, findById, create, updateStatus, remove };
