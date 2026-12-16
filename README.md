# 成都万果数字交易平台（演示版）

## 用途

农产品交易与竞价演示项目：后端提供用户、商品、分类、订单、公告、竞价、行情与统计 API，前端 `dist` 为 Vue3 构建产物，展示集市、竞价、订单与管理页面。

## 目录结构

```
fruit-auction/
├── backend/
│   ├── server.js          # 启动入口
│   ├── app.js             # Express 应用装配（静态资源 + 路由）
│   ├── config.js          # 端口、JWT 密钥、SQLite 路径
│   ├── db/                # SQLite 建表、首次启动种子数据
│   ├── models/            # 各领域数据访问与序列化
│   ├── routes/            # users / fruits / categories / orders / stats / market / announcements / auctions
│   ├── middleware/        # JWT 认证
│   ├── utils/             # scrypt 密码哈希
│   ├── scripts/smoke.js   # 端到端 smoke 检查
│   └── data/              # 运行时 SQLite（git 忽略）
├── dist/                  # Vue3 构建产物（只读，不手工修改）
└── README.md
```

## 启动方式

要求 Node.js 18+（`better-sqlite3` 提供预编译包）。

```bash
cd backend
npm install
node server.js          # 默认 http://localhost:3000
npm run smoke           # 启动隔离实例并跑 smoke
```

环境变量：

| 变量 | 默认值 | 说明 |
|---|---|---|
| `PORT` | `3000` | HTTP 端口 |
| `DB_PATH` | `backend/data/fruit-auction.db` | SQLite 文件路径 |
| `JWT_SECRET` | 仓库内本地演示默认值 | 生产环境必须覆盖 |

演示账号：`admin/admin123`、`seller/seller123`、`buyer/buyer123`。

## 数据维护

- 首次启动自动建库，并写入原内存版演示数据（用户、8 个商品、3 个订单、4 个竞价、3 条公告、4 个分类、7 天行情）。
- 用户密码使用 scrypt 加盐哈希存储；`admin` / `buyer` 原密码保持可用。
- 数据文件默认在 `backend/data/fruit-auction.db`，已被 `.gitignore` 忽略。
- 重置演示数据：停止服务后删除 `backend/data/fruit-auction.db*`，再次启动会自动重建并重新播种。
- 备份/迁移：停止服务后复制 SQLite 文件；不要与其它进程同时写同一文件。

## 发布 / 回滚

- 部署平台（如 Render）配置：
  - Build Command：`cd backend && npm install`
  - Start Command：`cd backend && node server.js`
- 生产环境必须设置 `JWT_SECRET`；如需持久化数据，需挂载持久磁盘并把 `DB_PATH` 指向该磁盘。
- 发布前执行 `cd backend && npm run smoke`，并确认 `dist` 未被改动。
- 回滚：回退到上一个提交并重新部署；若数据库结构有变更，先备份 SQLite 文件。

## 已知限制

- **Vue 源码不在仓库**：`dist/` 仅为构建产物，无法重新构建；不要手工修改压缩文件。前端改动必须回到 Vue 源码仓库完成后再替换 `dist/`。
- 当前 `dist` 构建内嵌了演示数据与前端逻辑，未调用后端 `/api`；后端 API 与前端页面目前是两套可独立运行的部分。
- 默认 JWT 密钥仅用于本地演示，生产环境必须通过环境变量覆盖。
- SQLite 适用于单实例演示；多实例部署需要改用共享数据库。
- `better-sqlite3` 为原生模块，首次安装需要预编译二进制或本机编译工具链。
- 商品图片来自 Unsplash CDN，离线环境可能无法显示。
