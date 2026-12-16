const express = require('express');
const cors = require('cors');
const path = require('path');
const config = require('./config');

const usersRouter = require('./routes/users');
const fruitsRouter = require('./routes/fruits');
const categoriesRouter = require('./routes/categories');
const ordersRouter = require('./routes/orders');
const statsRouter = require('./routes/stats');
const marketRouter = require('./routes/market');
const announcementsRouter = require('./routes/announcements');
const auctionsRouter = require('./routes/auctions');

function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  // 前端构建产物
  app.use(express.static(config.staticDir));
  // dist 构建产物以 /fruit-auction 为静态资源基础路径，需按该前缀提供资源文件
  app.use('/fruit-auction', express.static(config.staticDir));
  app.get(/^\/(?!api).*/, (req, res) => {
    res.sendFile(path.join(config.staticDir, 'index.html'));
  });

  app.use('/api/users', usersRouter);
  app.use('/api/fruits', fruitsRouter);
  app.use('/api/categories', categoriesRouter);
  app.use('/api/orders', ordersRouter);
  app.use('/api/stats', statsRouter);
  app.use('/api/market', marketRouter);
  app.use('/api/announcements', announcementsRouter);
  app.use('/api/auctions', auctionsRouter);

  return app;
}

module.exports = { createApp };
