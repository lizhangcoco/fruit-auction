const express = require('express');
const orderModel = require('../models/orderModel');
const fruitModel = require('../models/fruitModel');
const userModel = require('../models/userModel');
const { orderApi } = require('../models/serializers');
const { auth } = require('../middleware/auth');

const router = express.Router();

function generateOrderNo() {
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return 'OG' + Date.now().toString().slice(-8) + rand;
}

router.get('/', auth, (req, res) => {
  const { status, limit } = req.query;
  let filtered = orderModel.all();
  // 统一使用 String() 确保类型比较一致
  const uid = String(req.user.id);
  if (req.user.role === 'buyer') filtered = filtered.filter((o) => String(o.buyer) === uid);
  else if (req.user.role === 'seller') filtered = filtered.filter((o) => String(o.seller) === uid);
  if (status) filtered = filtered.filter((o) => o.status === status);
  filtered = [...filtered].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  if (limit) filtered = filtered.slice(0, parseInt(limit));
  const enriched = filtered.map(orderApi);
  res.json({ orders: enriched, total: enriched.length });
});

router.get('/:id', auth, (req, res) => {
  const order = orderModel.findById(req.params.id);
  if (!order) return res.status(404).json({ message: '订单不存在' });
  const orderBuyer = String(order.buyer);
  const orderSeller = String(order.seller);
  const uid = String(req.user.id);
  if (req.user.role === 'buyer' && orderBuyer !== uid) return res.status(403).json({ message: '无权查看' });
  if (req.user.role === 'seller' && orderSeller !== uid) return res.status(403).json({ message: '无权查看' });
  res.json(orderApi(order));
});

router.post('/', auth, (req, res) => {
  if (req.user.role === 'admin') return res.status(403).json({ message: '管理员身份不支持下单，请切换至买家账号' });
  const { items, shippingAddress } = req.body;
  if (!items || !Array.isArray(items) || items.length === 0) return res.status(400).json({ message: '请选择商品' });
  if (!shippingAddress) return res.status(400).json({ message: '请填写收货地址' });

  let totalAmount = 0;
  const enrichedItems = [];
  const stockChanges = [];
  const sellerId = items[0].seller;
  const sellerUser = userModel.findById(String(sellerId));

  for (const item of items) {
    const fruit = fruitModel.findById(item.fruit);
    if (!fruit) return res.status(400).json({ message: `商品 ${item.fruit} 不存在` });
    if (fruit.stock < item.quantity) return res.status(400).json({ message: `库存不足：${fruit.name}` });
    const total = fruit.price * item.quantity;
    totalAmount += total;
    enrichedItems.push({
      fruit: fruit._id,
      name: fruit.name,
      price: fruit.price,
      origin: fruit.origin,
      quality: fruit.quality,
      quantity: item.quantity,
      total,
    });
    stockChanges.push({ id: fruit._id, quantity: item.quantity });
  }

  // 确定卖家发货仓库地址（优先读取卖家 profile 中的仓库地址）
  const sellerWarehouse = sellerUser
    ? (sellerUser.warehouse || sellerUser.companyName || sellerUser.origin || '四川蒲江·果园直接发货')
    : '四川蒲江·果园直接发货';

  const newOrder = {
    _id: String(Date.now()),
    orderNo: generateOrderNo(),
    buyer: req.user.id,
    seller: sellerId,
    items: enrichedItems,
    totalAmount: Math.round(totalAmount * 100) / 100,
    status: 'pending',
    shippingAddress,
    sellerWarehouse,
    logistics: null, // 卖家发货时填写：{company, trackingNo, note}
    createdAt: new Date().toISOString(),
  };
  orderModel.create(newOrder);
  for (const change of stockChanges) {
    fruitModel.adjustStock(change.id, -change.quantity, change.quantity);
  }
  res.json({ message: '下单成功', order: orderApi(newOrder) });
});

router.put('/:id/status', auth, (req, res) => {
  const order = orderModel.findById(req.params.id);
  if (!order) return res.status(404).json({ message: '订单不存在' });
  const orderBuyerId = String(order.buyer);
  const orderSellerId = String(order.seller);
  const userId = String(req.user.id);
  if (req.user.role === 'buyer' && orderBuyerId !== userId) return res.status(403).json({ message: '无权操作' });
  if (req.user.role === 'seller' && orderSellerId !== userId) return res.status(403).json({ message: '无权操作' });

  const { status, logistics } = req.body;
  const valid = ['pending', 'paid', 'shipped', 'delivered', 'completed', 'cancelled'];
  if (!valid.includes(status)) return res.status(400).json({ message: '无效的状态' });

  // 严格的角色 + 状态流转校验，杜绝越权操作
  // 买家的合法流转: pending → paid, pending → cancelled, shipped → delivered, delivered → completed
  // 卖家的合法流转: paid → shipped（必须填写物流信息）
  const buyerFromTo = {
    pending: ['paid', 'cancelled'],
    shipped: ['delivered'],
    delivered: ['completed'],
  };
  const sellerFromTo = { paid: ['shipped'] };

  if (req.user.role === 'buyer') {
    const allowed = buyerFromTo[order.status] || [];
    if (!allowed.includes(status)) {
      return res.status(403).json({ message: `当前订单状态不支持该操作（买家无法修改为"${status}"）` });
    }
  } else if (req.user.role === 'seller') {
    const allowed = sellerFromTo[order.status] || [];
    if (!allowed.includes(status)) {
      return res.status(403).json({ message: `当前订单状态不支持该操作（卖家无法修改为"${status}"）` });
    }
  } else if (req.user.role === 'admin') {
    // 管理员也不能随意操作订单状态
    return res.status(403).json({ message: '管理员无权修改订单状态，应由买卖双方自行处理' });
  }

  // 卖家发货时必须记录物流信息
  if (req.user.role === 'seller' && status === 'shipped') {
    if (!logistics || !logistics.trackingNo) {
      return res.status(400).json({ message: '发货必须填写物流单号' });
    }
  }

  let nextLogistics = order.logistics;
  if (status === 'shipped' && logistics) {
    nextLogistics = {
      company: logistics.company || '顺丰快递',
      trackingNo: logistics.trackingNo || '',
      note: logistics.note || '',
      shippedAt: new Date().toISOString(),
    };
  }

  const updated = orderModel.updateStatus(order._id, status, nextLogistics);
  res.json({ message: '订单状态已更新', order: orderApi(updated) });
});

router.delete('/:id', auth, (req, res) => {
  const order = orderModel.findById(req.params.id);
  if (!order) return res.status(404).json({ message: '订单不存在' });
  const buyerId = String(order.buyer);
  const userId = String(req.user.id);
  if (buyerId !== userId && req.user.role !== 'admin') {
    return res.status(403).json({ message: '无权取消此订单' });
  }
  orderModel.remove(order._id);
  res.json({ message: '订单已取消' });
});

module.exports = router;
