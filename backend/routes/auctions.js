const express = require('express');
const auctionModel = require('../models/auctionModel');
const userModel = require('../models/userModel');
const { auctionApi } = require('../models/serializers');
const { auth } = require('../middleware/auth');

const router = express.Router();

// 获取竞价列表（公开）
router.get('/', (req, res) => {
  auctionModel.closeExpired();
  const { status, category, page = 1, pageSize = 10 } = req.query;
  let filtered = auctionModel.all();
  if (status) filtered = filtered.filter((a) => a.status === status);
  if (category) filtered = filtered.filter((a) => a.category === category);
  filtered.sort((a, b) => {
    if (a.status === 'active' && b.status !== 'active') return -1;
    if (a.status !== 'active' && b.status === 'active') return 1;
    if (a.status === 'active') {
      return new Date(a.endTime) - new Date(b.endTime);
    }
    return new Date(b.createdAt) - new Date(a.createdAt);
  });
  const start = (page - 1) * pageSize;
  const paginated = filtered.slice(start, start + parseInt(pageSize));
  const result = paginated.map((a) => ({
    ...auctionApi(a),
    bids: undefined,
  }));
  res.json({ auctions: result, total: filtered.length, page: parseInt(page), pageSize: parseInt(pageSize) });
});

// 获取我的竞价列表（买家：我参与的；卖家：我发布的）
router.get('/my/list', auth, (req, res) => {
  auctionModel.closeExpired();
  let myAuctions = [];
  if (req.user.role === 'seller' || req.user.role === 'admin') {
    myAuctions = auctionModel.all().filter((a) => a.seller === String(req.user.id));
  }
  if (req.user.role === 'buyer' || req.user.role === 'admin') {
    const bidAuctions = auctionModel.all().filter((a) => a.bids.some((b) => b.bidder === String(req.user.id)));
    const ids = new Set(myAuctions.map((a) => a._id));
    bidAuctions.forEach((a) => { if (!ids.has(a._id)) myAuctions.push(a); });
  }
  myAuctions.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const result = myAuctions.map((a) => ({ ...auctionApi(a), bids: undefined }));
  res.json({ auctions: result, total: result.length });
});

// 获取竞价详情（公开）
router.get('/:id', (req, res) => {
  auctionModel.closeExpired();
  const auction = auctionModel.findById(req.params.id);
  if (!auction) return res.status(404).json({ message: '竞价不存在' });
  res.json({ auction: auctionApi(auction) });
});

// 发布竞价（卖家）
router.post('/', auth, (req, res) => {
  if (req.user.role !== 'seller' && req.user.role !== 'admin') {
    return res.status(403).json({ message: '仅卖家可发布竞价' });
  }
  const { name, description, image, category, startPrice, bidIncrement, totalQuantity, unit, durationHours } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ message: '商品名称必填' });
  if (!startPrice || startPrice <= 0) return res.status(400).json({ message: '起拍价必须大于0' });
  if (!bidIncrement || bidIncrement <= 0) return res.status(400).json({ message: '加价幅度必须大于0' });
  if (!totalQuantity || totalQuantity <= 0) return res.status(400).json({ message: '总数量必须大于0' });
  if (!durationHours || durationHours < 1) return res.status(400).json({ message: '竞价时长至少1小时' });

  const newAuction = {
    _id: 'A' + Date.now().toString().slice(-6),
    name: name.trim(),
    description: description || '',
    image: image || 'https://images.unsplash.com/photo-1547514701-42782101795e?w=600&h=400&fit=crop',
    category: category || '柑橘类',
    seller: req.user.id,
    startPrice: parseFloat(startPrice),
    currentPrice: parseFloat(startPrice),
    bidIncrement: parseFloat(bidIncrement),
    totalQuantity: parseInt(totalQuantity),
    unit: unit || '元/斤',
    endTime: new Date(Date.now() + parseInt(durationHours) * 60 * 60 * 1000).toISOString(),
    status: 'active',
    bids: [],
    bidCount: 0,
    winner: null,
    createdAt: new Date().toISOString(),
  };
  const created = auctionModel.create(newAuction);
  res.json({ message: '竞价发布成功', auction: auctionApi(created) });
});

// 出价（买家）
router.post('/:id/bid', auth, (req, res) => {
  if (req.user.role !== 'buyer' && req.user.role !== 'admin') {
    return res.status(403).json({ message: '仅买家可参与竞价' });
  }
  auctionModel.closeExpired();
  const auction = auctionModel.findById(req.params.id);
  if (!auction) return res.status(404).json({ message: '竞价不存在' });
  if (auction.status !== 'active') return res.status(400).json({ message: '该竞价已结束，无法出价' });

  const { amount } = req.body;
  const bidAmount = parseFloat(amount);
  if (!bidAmount || bidAmount <= 0) return res.status(400).json({ message: '出价金额无效' });

  const minBid = auction.currentPrice + auction.bidIncrement;
  if (bidAmount < minBid) {
    return res.status(400).json({ message: `出价必须不低于 ${minBid.toFixed(2)} 元` });
  }

  const user = userModel.findById(req.user.id);
  const newBid = {
    _id: 'b' + Date.now(),
    bidder: req.user.id,
    bidderName: user?.username || '匿名买家',
    amount: bidAmount,
    time: new Date().toISOString(),
  };
  const updated = auctionModel.addBid(auction._id, newBid, bidAmount);
  res.json({ message: '出价成功', auction: auctionApi(updated), bid: newBid });
});

// 卖家取消竞价
router.delete('/:id', auth, (req, res) => {
  const auction = auctionModel.findById(req.params.id);
  if (!auction) return res.status(404).json({ message: '竞价不存在' });
  if (auction.seller !== String(req.user.id) && req.user.role !== 'admin') {
    return res.status(403).json({ message: '无权限操作此竞价' });
  }
  if (auction.bids.length > 0 && req.user.role !== 'admin') {
    return res.status(400).json({ message: '已有出价的竞价不能取消，请联系管理员' });
  }
  auctionModel.setStatus(auction._id, 'cancelled', auction.winner, auction.winnerName);
  res.json({ message: '竞价已取消' });
});

module.exports = router;
