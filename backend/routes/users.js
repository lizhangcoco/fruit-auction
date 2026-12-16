const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../config');
const userModel = require('../models/userModel');
const { publicUser } = require('../models/serializers');
const { auth } = require('../middleware/auth');

const router = express.Router();

function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

router.post('/register', (req, res) => {
  const { username, password, email, role, companyName } = req.body;
  if (!username || !password) return res.status(400).json({ message: '用户名和密码必填' });
  if (userModel.findByUsername(username)) return res.status(409).json({ message: '用户名已存在' });

  // 严格禁止注册管理员账号
  if (role === 'admin') {
    return res.status(403).json({ message: '管理员账号不支持自主注册，请联系平台主管部门申请。' });
  }
  // 普通注册只能是买家或卖家
  const validRole = role === 'seller' ? 'seller' : 'buyer';
  const newUser = userModel.create({ username, password, email, role: validRole, companyName });
  const token = signToken(newUser);
  res.json({ message: '注册成功', token, user: publicUser(newUser) });
});

router.post('/login', (req, res) => {
  const { username, password } = req.body;
  const user = userModel.verifyCredentials(username, password);
  if (!user) return res.status(401).json({ message: '用户名或密码错误' });
  const token = signToken(user);
  res.json({ message: '登录成功', token, user: publicUser(user) });
});

router.get('/profile', auth, (req, res) => {
  const user = userModel.findById(req.user.id);
  if (!user) return res.status(404).json({ message: '用户不存在' });
  res.json(publicUser(user));
});

router.put('/profile', auth, (req, res) => {
  const user = userModel.findById(req.user.id);
  if (!user) return res.status(404).json({ message: '用户不存在' });
  const { email, companyName } = req.body;
  const updated = userModel.updateProfile(req.user.id, { email, companyName });
  res.json({ message: '资料更新成功', user: publicUser(updated) });
});

router.get('/', auth, (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: '权限不足' });
  const users = userModel.all();
  res.json({ users: users.map(publicUser), total: users.length });
});

module.exports = router;
