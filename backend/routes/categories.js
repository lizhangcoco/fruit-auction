const express = require('express');
const categoryModel = require('../models/categoryModel');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.get('/', auth, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: '仅管理员可管理分类' });
  res.json({ categories: categoryModel.all() });
});

router.post('/', auth, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: '仅管理员可管理分类' });
  const { name, description } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ message: '分类名称不能为空' });
  if (categoryModel.findByName(name.trim())) return res.status(400).json({ message: '该分类已存在' });
  const newCategory = categoryModel.create({ name: name.trim(), description });
  res.json({ message: '分类添加成功', category: newCategory });
});

router.delete('/:id', auth, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: '仅管理员可管理分类' });
  if (!categoryModel.remove(req.params.id)) return res.status(404).json({ message: '分类不存在' });
  res.json({ message: '分类已删除' });
});

module.exports = router;
