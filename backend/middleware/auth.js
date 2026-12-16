const jwt = require('jsonwebtoken');
const config = require('../config');

function readToken(req) {
  return req.headers.authorization?.replace('Bearer ', '');
}

function auth(req, res, next) {
  const token = readToken(req);
  if (!token) return res.status(401).json({ message: '未提供访问令牌' });
  try {
    req.user = jwt.verify(token, config.jwtSecret);
    next();
  } catch (e) {
    res.status(401).json({ message: '令牌无效或已过期' });
  }
}

// 可选认证：有 token 则解析，没有也允许访问（用于公开数据接口）
function maybeAuth(req, res, next) {
  const token = readToken(req);
  if (token) {
    try {
      req.user = jwt.verify(token, config.jwtSecret);
    } catch (e) {
      // token 无效但不阻断公开访问
    }
  }
  next();
}

module.exports = { auth, maybeAuth };
