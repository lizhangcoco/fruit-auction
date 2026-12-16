const config = require('./config');
const { createApp } = require('./app');
const { openDatabase } = require('./db');

const app = createApp();

if (require.main === module) {
  openDatabase();
  app.listen(config.port, '0.0.0.0', () => {
    console.log(`🍊 成都万果数字交易平台后端已启动: http://localhost:${config.port}`);
    console.log(`🗄️  SQLite 数据库: ${config.dbPath}`);
    console.log('👤 测试账号: admin/admin123 | seller/seller123 | buyer/buyer123');
  });
}

module.exports = { app, createApp };
