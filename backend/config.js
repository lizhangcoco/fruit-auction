const path = require('path');

const backendDir = __dirname;

module.exports = {
  port: Number(process.env.PORT) || 3000,
  // 生产环境必须通过 JWT_SECRET 覆盖；本地默认值仅用于演示
  jwtSecret: process.env.JWT_SECRET || 'pujiang-fruit-platform-secret-key',
  jwtExpiresIn: '7d',
  dbPath: process.env.DB_PATH || path.join(backendDir, 'data', 'fruit-auction.db'),
  staticDir: path.join(backendDir, '..', 'dist'),
};
