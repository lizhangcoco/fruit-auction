const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Database = require('better-sqlite3');

const backendDir = path.join(__dirname, '..');
const distDir = path.join(backendDir, '..', 'dist');
const port = 3300 + Math.floor(Math.random() * 300);
const baseUrl = `http://127.0.0.1:${port}`;
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fruit-smoke-'));
const dbPath = path.join(tmpDir, 'smoke.db');

let child = null;
let failures = 0;

function check(name, condition, detail) {
  if (condition) {
    console.log(`PASS  ${name}`);
  } else {
    failures += 1;
    console.error(`FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function startServer() {
  child = spawn(process.execPath, ['server.js'], {
    cwd: backendDir,
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: dbPath,
      JWT_SECRET: 'smoke-test-only-secret',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', () => {});
  child.stderr.on('data', (chunk) => process.stderr.write(chunk));
}

function stopServer() {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null) return resolve();
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
    }, 3000);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    child.kill('SIGTERM');
  });
}

async function waitReady() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(`${baseUrl}/api/announcements`);
      if (res.ok) return;
    } catch (e) {
      // 服务尚未监听
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('服务启动超时');
}

async function request(method, urlPath, options = {}) {
  const headers = {};
  if (options.body) headers['Content-Type'] = 'application/json';
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch (e) {
    data = null;
  }
  return { status: res.status, headers: res.headers, text, data };
}

async function main() {
  startServer();
  await waitReady();

  const home = await request('GET', '/');
  check('前端首页可访问', home.status === 200 && /<div id="app"><\/div>/.test(home.text));

  const distIndex = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
  const assetMatch = distIndex.match(/src="([^"]+\.js)"/);
  check('dist 首页包含入口脚本', Boolean(assetMatch));
  if (assetMatch) {
    const asset = await request('GET', assetMatch[1]);
    check('构建资源按 /fruit-auction 前缀可访问', asset.status === 200 && asset.text.length > 1000);
  }

  const adminLogin = await request('POST', '/api/users/login', {
    body: { username: 'admin', password: 'admin123' },
  });
  check('admin 原密码可登录', adminLogin.status === 200 && adminLogin.data?.user?.role === 'admin');
  const adminToken = adminLogin.data?.token;

  const buyerLogin = await request('POST', '/api/users/login', {
    body: { username: 'buyer', password: 'buyer123' },
  });
  check('buyer 原密码可登录', buyerLogin.status === 200 && buyerLogin.data?.user?.role === 'buyer');
  const buyerToken = buyerLogin.data?.token;

  const badLogin = await request('POST', '/api/users/login', {
    body: { username: 'admin', password: 'wrong-password' },
  });
  check('错误密码被拒绝', badLogin.status === 401);

  const fruits = await request('GET', '/api/fruits');
  check('商品接口返回演示数据', fruits.status === 200 && fruits.data?.total >= 8);
  check('商品接口保留 seller / sellerId 字段',
    Boolean(fruits.data?.fruits?.[0]?.sellerId && fruits.data?.fruits?.[0]?.seller?.username));

  const auctions = await request('GET', '/api/auctions');
  check('竞价接口返回演示数据', auctions.status === 200 && auctions.data?.total >= 4);
  check('竞价列表不下发 bids 字段', auctions.data?.auctions?.every((item) => item.bids === undefined));

  const announcements = await request('GET', '/api/announcements');
  check('公告接口返回演示数据', announcements.status === 200 && announcements.data?.total >= 3);

  const stats = await request('GET', '/api/stats/summary', { token: buyerToken });
  check('统计接口按买家返回订单汇总',
    stats.status === 200 && stats.data?.totalOrders === 3 && stats.data?.totalAmount === 98.5);

  const orders = await request('GET', '/api/orders', { token: buyerToken });
  check('订单接口按买家过滤', orders.status === 200 && orders.data?.total === 3);

  const db = new Database(dbPath, { readonly: true });
  const adminRow = db.prepare('SELECT password_hash FROM users WHERE username = ?').get('admin');
  db.close();
  check('密码以哈希形式存储', Boolean(adminRow) && adminRow.password_hash.startsWith('scrypt$'));

  const title = `smoke-${Date.now()}`;
  const created = await request('POST', '/api/announcements', {
    token: adminToken,
    body: { title, content: 'SQLite 持久化验证', type: 'info', pinned: false },
  });
  check('管理员可发布公告', created.status === 200 && Boolean(created.data?.announcement?._id));
  const createdId = created.data?.announcement?._id;

  await stopServer();
  startServer();
  await waitReady();

  const afterRestart = await request('GET', '/api/announcements');
  check('重启后公告仍存在（SQLite 持久化）',
    afterRestart.status === 200 && afterRestart.data?.announcements?.some((item) => item._id === createdId));

  console.log(failures === 0 ? '\nSMOKE PASS' : `\nSMOKE FAIL (${failures})`);
}

main()
  .catch((error) => {
    failures += 1;
    console.error('SMOKE ERROR:', error.message);
  })
  .finally(async () => {
    await stopServer();
    fs.rmSync(tmpDir, { recursive: true, force: true });
    process.exitCode = failures === 0 ? 0 : 1;
  });
