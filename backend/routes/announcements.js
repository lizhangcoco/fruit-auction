const express = require('express');
const announcementModel = require('../models/announcementModel');
const { auth } = require('../middleware/auth');

const router = express.Router();

// 获取公告列表（公开，所有人可见）
router.get('/', (req, res) => {
  const announcements = announcementModel.all();
  res.json({ announcements, total: announcements.length });
});

// 发布公告（仅管理员）
router.post('/', auth, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: '仅管理员可发布公告' });
  const { title, content, type, level, pinned } = req.body;
  if (!title || !title.trim()) return res.status(400).json({ message: '公告标题不能为空' });
  if (!content || !content.trim()) return res.status(400).json({ message: '公告内容不能为空' });

  const announcement = announcementModel.create({
    title: title.trim(),
    content: content.trim(),
    type,
    level,
    pinned,
  });
  res.json({ message: '公告发布成功', announcement });
});

// 删除公告（仅管理员）
router.delete('/:id', auth, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: '仅管理员可删除公告' });
  if (!announcementModel.remove(req.params.id)) return res.status(404).json({ message: '公告不存在' });
  res.json({ message: '公告已删除' });
});

module.exports = router;
