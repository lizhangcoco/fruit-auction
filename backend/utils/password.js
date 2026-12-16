const crypto = require('crypto');

const KEY_LENGTH = 64;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, KEY_LENGTH).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function needsUpgrade(stored) {
  return typeof stored !== 'string' || !stored.startsWith('scrypt$');
}

function verifyPassword(password, stored) {
  if (!stored) return false;
  if (needsUpgrade(stored)) {
    // 兼容旧版明文数据，登录成功后由调用方升级为哈希
    return String(password) === String(stored);
  }
  const parts = String(stored).split('$');
  if (parts.length !== 3) return false;
  const actual = crypto.scryptSync(String(password), parts[1], KEY_LENGTH);
  const expected = Buffer.from(parts[2], 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

module.exports = { hashPassword, verifyPassword, needsUpgrade };
