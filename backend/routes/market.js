const express = require('express');
const marketModel = require('../models/marketModel');
const fruitModel = require('../models/fruitModel');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.get('/trends', (req, res) => {
  res.json({ data: marketModel.list() });
});

router.get('/price-index', (req, res) => {
  const fruits = fruitModel.all();
  const categories = [...new Set(fruits.map((f) => f.category))];
  const index = categories.map((category) => {
    const list = fruits.filter((f) => f.category === category);
    const avg = list.reduce((sum, f) => sum + f.price, 0) / list.length;
    return { category, avgPrice: Math.round(avg * 100) / 100, count: list.length };
  });
  res.json({ index });
});

router.post('/data', auth, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: '权限不足' });
  marketModel.add(req.body);
  res.json({ message: '行情已录入' });
});

module.exports = router;
