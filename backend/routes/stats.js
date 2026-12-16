const express = require('express');
const orderModel = require('../models/orderModel');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.get('/summary', auth, (req, res) => {
  let myOrders = orderModel.all();
  const uid = String(req.user.id);
  if (req.user.role === 'buyer') myOrders = myOrders.filter((o) => String(o.buyer) === uid);
  else if (req.user.role === 'seller') myOrders = myOrders.filter((o) => String(o.seller) === uid);

  const totalAmount = myOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
  const completed = myOrders.filter((o) => o.status === 'completed');
  const paid = myOrders.filter((o) => o.status === 'paid' || o.status === 'shipped' || o.status === 'delivered');
  const pending = myOrders.filter((o) => o.status === 'pending');

  // 按商品聚合（卖家视角：最畅销商品；买家视角：最常购买）
  const itemMap = {};
  for (const order of myOrders) {
    for (const item of order.items) {
      if (!itemMap[item.fruit]) itemMap[item.fruit] = { name: item.name, qty: 0, amount: 0 };
      itemMap[item.fruit].qty += item.quantity;
      itemMap[item.fruit].amount += item.total;
    }
  }
  const topItems = Object.values(itemMap).sort((a, b) => b.qty - a.qty).slice(0, 5);

  res.json({
    totalOrders: myOrders.length,
    totalAmount: Math.round(totalAmount * 100) / 100,
    completedCount: completed.length,
    paidCount: paid.length,
    pendingCount: pending.length,
    topItems,
  });
});

module.exports = router;
