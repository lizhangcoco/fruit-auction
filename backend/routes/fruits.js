const express = require('express');
const fruitModel = require('../models/fruitModel');
const categoryModel = require('../models/categoryModel');
const { fruitApi } = require('../models/serializers');
const { auth, maybeAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', maybeAuth, (req, res) => {
  let result = fruitModel.all();
  const { category, keyword, limit, seller, status, includePending } = req.query;

  // 权限过滤
  if (req.user && req.user.role === 'admin' && includePending === 'true') {
    // 管理员请求包含待审核商品
  } else if (req.user && req.user.role === 'seller' && String(seller) === String(req.user.id)) {
    // 卖家可以看到自己的所有商品（包括待审核的）
  } else {
    // 普通查询只返回已审核通过的商品
    result = result.filter((f) => !f.status || f.status === 'approved');
  }

  if (category) result = result.filter((f) => f.category === category);
  if (seller) result = result.filter((f) => String(f.seller) === String(seller));
  if (status) result = result.filter((f) => f.status === status);
  if (keyword) {
    result = result.filter((f) =>
      f.name.includes(keyword) || f.origin.includes(keyword) || f.description.includes(keyword));
  }
  if (limit) result = result.slice(0, parseInt(limit));
  const enriched = result.map(fruitApi);
  res.json({ fruits: enriched, total: enriched.length });
});

// 获取待审核的严选商品（管理员专用）
router.get('/pending', auth, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: '仅管理员可查看待审核商品' });
  const pending = fruitModel.all().filter((f) => f.quality === '严选' && f.status === 'pending');
  const enriched = pending.map(fruitApi);
  res.json({ fruits: enriched, total: enriched.length });
});

// 商品分类列表（必须在 /:id 之前定义，否则会被当作 id 匹配）
router.get('/categories', (req, res) => {
  const activeProductCategories = [...new Set(
    fruitModel.all()
      .filter((f) => !f.status || f.status === 'approved')
      .map((f) => f.category),
  )];
  const activeCategories = categoryModel.all().filter((c) => activeProductCategories.includes(c.name));
  const names = activeCategories.map((c) => c.name);
  res.json({ categories: names, fullList: activeCategories, total: names.length });
});

router.get('/:id', (req, res) => {
  const fruit = fruitModel.findById(req.params.id);
  if (!fruit) return res.status(404).json({ message: '商品不存在' });
  res.json(fruitApi(fruit));
});

router.post('/', auth, (req, res) => {
  if (req.user.role !== 'seller') return res.status(403).json({ message: '仅卖家可发布商品' });
  const { name, category, price, unit, origin, quality, description, stock, image } = req.body;
  if (!name || !price) return res.status(400).json({ message: '商品名和价格必填' });

  // 根据商品名/分类自动分配 emoji 和背景色
  const autoEmoji = (name.includes('猕猴桃') || name.includes('奇异果')) ? '🥝' :
    (name.includes('樱桃')) ? '🍒' :
      (name.includes('李子')) ? '🟣' : '🍊';
  const autoBg = (name.includes('猕猴桃') || name.includes('奇异果')) ? 'linear-gradient(135deg, #C5E1A5 0%, #81C784 100%)' :
    (name.includes('樱桃')) ? 'linear-gradient(135deg, #F8BBD9 0%, #F48FB1 100%)' :
      (name.includes('李子')) ? 'linear-gradient(135deg, #D1C4E9 0%, #9575CD 100%)' :
        'linear-gradient(135deg, #FFE0B2 0%, #FFCC80 100%)';

  // 严选商品需要管理员审核，优选和普通商品可直接上架
  const isStrict = quality === '严选';
  const newFruit = {
    _id: String(Date.now()),
    name,
    category: category || '其他',
    price: parseFloat(price),
    unit: unit || '元/斤',
    origin: origin || '四川蒲江',
    quality: quality || '普通',
    description: description || '',
    stock: parseInt(stock) || 0,
    sold: 0,
    rating: 4.5,
    seller: req.user.id,
    status: isStrict ? 'pending' : 'approved',
    emoji: autoEmoji,
    bgColor: autoBg,
    image: image || '',
    createdAt: new Date().toISOString(),
  };
  const created = fruitModel.create(newFruit);

  if (isStrict) {
    res.json({ message: '严选商品已提交，请等待管理员审核', fruit: created });
  } else {
    res.json({ message: '商品已发布', fruit: created });
  }
});

// 管理员审核严选商品
router.put('/:id/approve', auth, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: '仅管理员可审核商品' });
  const fruit = fruitModel.findById(req.params.id);
  if (!fruit) return res.status(404).json({ message: '商品不存在' });
  if (fruit.quality !== '严选') return res.status(400).json({ message: '只有严选商品需要审核' });

  const { approved } = req.body;
  const updated = fruitModel.update(fruit._id, { status: approved ? 'approved' : 'rejected' });
  if (approved) {
    res.json({ message: '严选商品已审核通过', fruit: updated });
  } else {
    res.json({ message: '严选商品已驳回', fruit: updated });
  }
});

router.put('/:id', auth, (req, res) => {
  const fruit = fruitModel.findById(req.params.id);
  if (!fruit) return res.status(404).json({ message: '商品不存在' });
  const fruitSeller = String(fruit.seller);
  const userId = String(req.user.id);
  if (fruitSeller !== userId && req.user.role !== 'admin') return res.status(403).json({ message: '无权限编辑' });
  const updated = fruitModel.update(fruit._id, req.body);
  res.json({ message: '商品已更新', fruit: updated });
});

router.delete('/:id', auth, (req, res) => {
  const fruit = fruitModel.findById(req.params.id);
  if (!fruit) return res.status(404).json({ message: '商品不存在' });
  const sellerId = String(fruit.seller);
  const userId = String(req.user.id);
  if (sellerId !== userId && req.user.role !== 'admin') {
    return res.status(403).json({ message: '无权限删除' });
  }
  fruitModel.remove(fruit._id);
  res.json({ message: '商品已删除' });
});

module.exports = router;
