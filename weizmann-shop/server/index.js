// בית ועיצוב demo shop: open JSON API (/api/*), cookie-session app endpoints (/app/*), React build from ../client/dist.
// Everything is mounted under BASE (default /beit-vitzuv) so nginx can proxy weizmann.ai/beit-vitzuv/ as-is.
import express from 'express';
import { DatabaseSync } from 'node:sqlite';
import { pbkdf2Sync, randomBytes, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { Readable } from 'node:stream';
import { PRODUCTS, CUSTOMERS, COST, SHIP_COST, CARD_FEE, seedOrders, shipping } from './seed.js';

const BASE = process.env.BASE || '/beit-vitzuv';
const PORT = Number(process.env.PORT || 4190);
const DATA = process.env.DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'client', 'dist');
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || '').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const STATUS_HE = { paid: 'שולמה', shipped: 'נשלחה', delivered: 'נמסרה', cancelled: 'בוטלה' };
const dayKey = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date(d));
const nowIso = () => new Date().toISOString();

fs.mkdirSync(DATA, { recursive: true });
const db = new DatabaseSync(path.join(DATA, 'shop.db'));
db.exec('PRAGMA journal_mode = WAL');
const all = (sql, ...a) => db.prepare(sql).all(...a);
const get = (sql, ...a) => db.prepare(sql).get(...a);
const run = (sql, ...a) => db.prepare(sql).run(...a);
const tx = fn => { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };

function reset() {
  const now = Date.now(), orders = seedOrders(now), iso = t => new Date(t).toISOString();
  const first = {};
  for (const o of orders) first[o.c[1]] ??= o.created_at;
  tx(() => {
    db.exec(`DROP TABLE IF EXISTS products; DROP TABLE IF EXISTS customers; DROP TABLE IF EXISTS orders; DROP TABLE IF EXISTS sessions;
      CREATE TABLE products (id TEXT PRIMARY KEY, title TEXT NOT NULL, category TEXT, price INTEGER NOT NULL, stock INTEGER,
        description TEXT DEFAULT '', ai_description TEXT DEFAULT '', created_at TEXT, cost INTEGER);
      CREATE TABLE customers (id TEXT PRIMARY KEY, name TEXT, email TEXT UNIQUE NOT NULL, phone TEXT, city TEXT, tags TEXT DEFAULT '',
        password_hash TEXT, salt TEXT, created_at TEXT);
      CREATE TABLE orders (id INTEGER PRIMARY KEY AUTOINCREMENT, customer_id TEXT, name TEXT, email TEXT, phone TEXT, city TEXT, address TEXT,
        items TEXT, subtotal INTEGER, shipping INTEGER, total INTEGER, status TEXT, note TEXT DEFAULT '', created_at TEXT);
      CREATE TABLE sessions (token TEXT PRIMARY KEY, customer_id TEXT, expires INTEGER);`);
    for (const [id, title, cat, price, stock, desc] of PRODUCTS)
      run('INSERT INTO products VALUES (?,?,?,?,?,?,?,?,?)', id, title, cat, price, stock, desc, '', iso(now - 200 * 864e5), COST[id]);
    CUSTOMERS.forEach(([name, email, phone, city, tags], i) =>
      run('INSERT INTO customers (id,name,email,phone,city,tags,created_at) VALUES (?,?,?,?,?,?,?)', `C-${1001 + i}`, name, email, phone, city, tags,
        first[email] ? iso(Date.parse(first[email]) - 3600e3) : iso(now - 120 * 864e5)));
    const cid = Object.fromEntries(CUSTOMERS.map((c, i) => [c[1], `C-${1001 + i}`]));
    orders.forEach((o, i) => run(
      'INSERT INTO orders (id,customer_id,name,email,phone,city,address,items,subtotal,shipping,total,status,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
      1001 + i, cid[o.c[1]], o.c[0], o.c[1], o.c[2], o.c[3], 'רחוב הדוגמה 1', JSON.stringify(o.items), o.subtotal, o.shipping, o.subtotal + o.shipping, o.status, o.created_at));
  });
}
if (!get("SELECT name FROM sqlite_master WHERE name = 'orders'")) reset();
if (!all('PRAGMA table_info(products)').some(c => c.name === 'cost')) { // migrate DBs created before the profit dashboard
  run('ALTER TABLE products ADD COLUMN cost INTEGER');
  for (const [id, c] of Object.entries(COST)) run('UPDATE products SET cost = ? WHERE id = ?', c, id);
}
run('UPDATE products SET cost = CAST(price * 0.55 AS INTEGER) WHERE cost IS NULL');

const CUST_COLS = 'id, name, email, phone, city, tags, created_at';
const order = o => o && ({ ...o, order_number: `#${o.id}`, status_he: STATUS_HE[o.status] || o.status, items: JSON.parse(o.items || '[]') });
const product = p => p && ({ ...p, in_stock: p.stock === null || p.stock > 0 });
const validEmail = e => /^\S+@\S+\.\S+$/.test(e);
const nextCustomerId = () => `C-${1001 + get('SELECT COUNT(*) n FROM customers').n}`;
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

function createOrder(b) {
  const email = String(b.email || '').trim().toLowerCase();
  if (!validEmail(email)) throw new HttpError(400, 'email is required');
  if (!Array.isArray(b.items) || !b.items.length) throw new HttpError(400, 'items must be a non-empty array of {product_id, qty}');
  return tx(() => {
    const items = b.items.map(it => {
      const qty = Math.floor(Number(it.qty ?? 1));
      if (!(qty >= 1 && qty <= 50)) throw new HttpError(400, `bad qty for ${it.product_id}`);
      const p = get('SELECT * FROM products WHERE id = ?', String(it.product_id));
      if (!p) throw new HttpError(400, `unknown product_id ${it.product_id}`);
      if (p.stock !== null && p.stock < qty) throw new HttpError(409, `${p.title}: only ${p.stock} in stock`);
      if (p.stock !== null) run('UPDATE products SET stock = stock - ? WHERE id = ?', qty, p.id);
      return { product_id: p.id, title: p.title, price: p.price, qty };
    });
    let c = get(`SELECT ${CUST_COLS} FROM customers WHERE email = ?`, email);
    if (!c) {
      c = { id: nextCustomerId(), name: b.name || email.split('@')[0], phone: b.phone || '', city: b.city || '' };
      run('INSERT INTO customers (id,name,email,phone,city,created_at) VALUES (?,?,?,?,?,?)', c.id, c.name, email, c.phone, c.city, nowIso());
    }
    const city = b.city || c.city, subtotal = items.reduce((s, x) => s + x.price * x.qty, 0), ship = shipping(subtotal, city);
    const r = run(`INSERT INTO orders (customer_id,name,email,phone,city,address,items,subtotal,shipping,total,status,note,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,'paid',?,?)`, c.id, b.name || c.name, email, b.phone || c.phone, city, b.address || '',
      JSON.stringify(items), subtotal, ship, subtotal + ship, b.note || '', nowIso());
    return order(get('SELECT * FROM orders WHERE id = ?', r.lastInsertRowid));
  });
}

function stats(days = 30) {
  const rows = all('SELECT * FROM orders').map(order), os = rows.filter(o => o.status !== 'cancelled');
  const now = Date.now(), today = dayKey(now);
  const prods = Object.fromEntries(all('SELECT id, cost, category FROM products').map(p => [p.id, p]));
  const costOf = id => prods[id]?.cost || 0;
  for (const o of os) { // money per order: revenue − cost of goods − shipping we pay − card fees
    o.cogs = o.items.reduce((s, i) => s + i.qty * costOf(i.product_id), 0);
    o.ship_cost = SHIP_COST(o.city); o.fees = Math.round(o.total * CARD_FEE);
    o.profit = o.total - o.cogs - o.ship_cost - o.fees;
  }
  const age = o => now - Date.parse(o.created_at);
  const since = d => os.filter(o => age(o) < d * 864e5);
  const total = (a, k) => a.reduce((s, o) => s + o[k], 0);
  const sum = a => ({ orders: a.length, revenue: total(a, 'total'), profit: total(a, 'profit') });
  const by_day = [];
  for (let i = days - 1; i >= 0; i--) {
    const k = dayKey(now - i * 864e5);
    by_day.push({ date: k, ...sum(os.filter(o => dayKey(o.created_at) === k)) });
  }
  const win = since(days), top = {}, cities = {}, cats = {}, by_status = {};
  const pct = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;
  for (const o of win) {
    cities[o.city] = (cities[o.city] || 0) + o.total;
    for (const it of o.items) {
      const t = top[it.product_id] ??= { product_id: it.product_id, title: it.title, qty: 0, revenue: 0, cost: 0 };
      t.qty += it.qty; t.revenue += it.qty * it.price; t.cost += it.qty * costOf(it.product_id);
      const c = cats[prods[it.product_id]?.category || 'אחר'] ??= { revenue: 0, profit: 0 };
      c.revenue += it.qty * it.price; c.profit += it.qty * (it.price - costOf(it.product_id));
    }
  }
  for (const o of rows) by_status[o.status] = (by_status[o.status] || 0) + 1;
  const w = sum(win), prev = sum(os.filter(o => age(o) >= days * 864e5 && age(o) < 2 * days * 864e5));
  const cancelled = rows.filter(o => o.status === 'cancelled' && age(o) < days * 864e5);
  return {
    currency: 'ILS', generated_at: nowIso(), days,
    today: { date: today, ...sum(os.filter(o => dayKey(o.created_at) === today)) },
    last_7_days: sum(since(7)),
    period: { ...w, avg_order: w.orders ? Math.round(w.revenue / w.orders) : 0,
      new_customers: get('SELECT COUNT(*) n FROM customers WHERE created_at >= ?', new Date(now - days * 864e5).toISOString()).n },
    profit: { revenue: w.revenue, cogs: total(win, 'cogs'), shipping_cost: total(win, 'ship_cost'), card_fees: total(win, 'fees'),
      gross_profit: w.profit, margin_pct: pct(w.profit, w.revenue),
      cancelled_orders: cancelled.length, cancelled_revenue: cancelled.reduce((s, o) => s + o.total, 0) },
    previous_period: { ...prev, revenue_change_pct: pct(w.revenue - prev.revenue, prev.revenue), profit_change_pct: pct(w.profit - prev.profit, prev.profit) },
    by_day, by_status,
    top_products: Object.values(top).map(t => ({ ...t, profit: t.revenue - t.cost, margin_pct: pct(t.revenue - t.cost, t.revenue) })).sort((a, b) => b.revenue - a.revenue),
    profit_by_category: Object.entries(cats).map(([category, c]) => ({ category, ...c, margin_pct: pct(c.profit, c.revenue) })).sort((a, b) => b.profit - a.profit),
    revenue_by_city: Object.entries(cities).map(([city, revenue]) => ({ city, revenue })).sort((a, b) => b.revenue - a.revenue),
    low_stock: all('SELECT id, title, stock FROM products WHERE stock IS NOT NULL AND stock <= 2 ORDER BY stock'),
  };
}

// ---------- open API ----------
const api = express.Router();
api.use((req, res, next) => {
  res.set({ 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  if (['POST', 'PATCH'].includes(req.method) && (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)))
    return res.status(400).json({ error: 'send a JSON object (Content-Type: application/json) or form fields' });
  next();
});
api.get('/', (req, res) => res.json(apiIndex(`${req.protocol}://${req.get('host')}${BASE}`)));
api.get('/stats', (req, res) => res.json(stats(Math.min(Math.max(Number(req.query.days) || 30, 1), 90))));

api.get('/products', (req, res) => {
  let sql = 'SELECT * FROM products WHERE 1=1', a = [];
  if (req.query.category) { sql += ' AND category = ?'; a.push(String(req.query.category)); }
  if (req.query.missing_description) sql += " AND (description IS NULL OR description = '')";
  const products = all(sql + ' ORDER BY id', ...a).map(product);
  res.json({ count: products.length, products });
});
api.post('/products', (req, res) => {
  const b = req.body;
  if (!b.title || !(Number(b.price) > 0)) throw new HttpError(400, 'title and price are required');
  const id = `P-${String(get('SELECT COUNT(*) n FROM products').n + 1).padStart(2, '0')}`;
  const stock = b.stock === undefined || b.stock === null || b.stock === '' ? null : Math.floor(Number(b.stock));
  const cost = Number(b.cost) > 0 ? Math.round(b.cost) : Math.round(b.price * 0.55); // no cost given: assume 55% of price
  run('INSERT INTO products VALUES (?,?,?,?,?,?,?,?,?)', id, String(b.title), String(b.category || 'כללי'), Math.round(b.price), stock, String(b.description || ''), '', nowIso(), cost);
  res.status(201).json(product(get('SELECT * FROM products WHERE id = ?', id)));
});
api.get('/products/:id', (req, res) => {
  const p = get('SELECT * FROM products WHERE id = ?', req.params.id);
  p ? res.json(product(p)) : res.status(404).json({ error: 'product not found' });
});
api.patch('/products/:id', (req, res) => {
  const f = ['title', 'category', 'price', 'stock', 'cost', 'description', 'ai_description'].filter(k => k in req.body);
  if (!f.length) throw new HttpError(400, 'nothing to update');
  run(`UPDATE products SET ${f.map(k => k + ' = ?').join(', ')} WHERE id = ?`, ...f.map(k => req.body[k] ?? null), req.params.id);
  const p = get('SELECT * FROM products WHERE id = ?', req.params.id);
  p ? res.json(product(p)) : res.status(404).json({ error: 'product not found' });
});

api.get('/customers', (req, res) => {
  const like = `%${req.query.q || ''}%`;
  const customers = all(`SELECT ${CUST_COLS},
    (SELECT COUNT(*) FROM orders o WHERE o.customer_id = c.id AND status != 'cancelled') AS orders_count,
    (SELECT COALESCE(SUM(total),0) FROM orders o WHERE o.customer_id = c.id AND status != 'cancelled') AS total_spent,
    (SELECT MAX(created_at) FROM orders o WHERE o.customer_id = c.id AND status != 'cancelled') AS last_order_at
    FROM customers c WHERE name LIKE ? OR email LIKE ? OR city LIKE ? ORDER BY id`, like, like, like);
  res.json({ count: customers.length, customers });
});
api.get('/customers/:id', (req, res) => {
  const c = get(`SELECT ${CUST_COLS} FROM customers WHERE id = ? OR email = ?`, req.params.id, req.params.id.toLowerCase());
  if (!c) return res.status(404).json({ error: 'customer not found' });
  res.json({ ...c, orders: all('SELECT * FROM orders WHERE customer_id = ? ORDER BY id DESC', c.id).map(order) });
});

api.get('/orders', (req, res) => {
  const q = req.query; let sql = 'SELECT * FROM orders WHERE 1=1', a = [];
  if (q.status) { sql += ' AND status = ?'; a.push(String(q.status)); }
  if (q.email) { sql += ' AND email = ?'; a.push(String(q.email).toLowerCase()); }
  if (q.since) { sql += ' AND created_at >= ?'; a.push(String(q.since)); }
  if (q.after_id) { sql += ' AND id > ?'; a.push(Number(q.after_id)); }
  const orders = all(sql + ' ORDER BY id DESC LIMIT ?', ...a, Math.min(Number(q.limit) || 50, 200)).map(order);
  res.json({ count: orders.length, orders });
});
api.post('/orders', (req, res) => res.status(201).json(createOrder(req.body)));
api.get('/orders/:id', (req, res) => {
  const o = get('SELECT * FROM orders WHERE id = ?', Number(req.params.id.replace('#', '')));
  o ? res.json(order(o)) : res.status(404).json({ error: 'order not found' });
});
api.patch('/orders/:id', (req, res) => {
  if (!STATUS_HE[req.body.status]) throw new HttpError(400, `status must be one of: ${Object.keys(STATUS_HE).join(', ')}`);
  run('UPDATE orders SET status = ? WHERE id = ?', req.body.status, Number(req.params.id));
  const o = get('SELECT * FROM orders WHERE id = ?', Number(req.params.id));
  o ? res.json(order(o)) : res.status(404).json({ error: 'order not found' });
});
api.use((req, res) => res.status(404).json({ error: `no such endpoint, see GET ${BASE}/api` }));

const apiIndex = o => ({
  name: 'בית ועיצוב · Shop API', auth: 'none (open demo API)', currency: 'ILS', base_url: `${o}/api`,
  endpoints: {
    'GET /api/products': 'catalog (?category=, ?missing_description=1)',
    'GET /api/products/{id}': 'one product',
    'POST /api/products': '{title, price, category?, stock?, description?}',
    'PATCH /api/products/{id}': '{description?, ai_description?, price?, stock?, title?, category?}',
    'GET /api/customers': 'all customers with orders_count, total_spent, last_order_at (?q=)',
    'GET /api/customers/{id|email}': 'one customer with their orders',
    'GET /api/orders': 'latest orders (?status=paid|shipped|delivered|cancelled, ?email=, ?since=ISO, ?after_id=, ?limit=)',
    'GET /api/orders/{id}': 'one order',
    'POST /api/orders': '{email, name?, phone?, city?, address?, items: [{product_id, qty}]}',
    'PATCH /api/orders/{id}': '{status}',
    'GET /api/stats': 'sales + profit dashboard numbers (?days=30): revenue, gross profit, margin, vs previous period, by product/category',
  },
  example: `${o}/api/orders?status=paid&limit=5`,
});

// ---------- app (login) ----------
const hash = (pw, salt) => pbkdf2Sync(pw, salt, 100000, 32, 'sha256').toString('hex');
const sameStr = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const COOKIE = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: BASE, maxAge: 30 * 864e5 };

function me(req) {
  const t = (req.headers.cookie || '').match(/sid=(\w+)/)?.[1];
  const s = t && get('SELECT * FROM sessions WHERE token = ? AND expires > ?', t, Date.now());
  if (!s) return null;
  if (s.customer_id === 'admin') return { id: 'admin', name: 'מנהל החנות', email: ADMIN_EMAIL, role: 'admin' };
  const c = get(`SELECT ${CUST_COLS} FROM customers WHERE id = ?`, s.customer_id);
  return c && { ...c, role: 'customer' };
}
function startSession(res, id) {
  const t = randomBytes(24).toString('hex');
  run('INSERT INTO sessions VALUES (?,?,?)', t, id, Date.now() + COOKIE.maxAge);
  res.cookie('sid', t, COOKIE);
}

const app = express.Router();
app.get('/me', (req, res) => res.json({ user: me(req) }));
app.post('/logout', (req, res) => { res.clearCookie('sid', { path: BASE }); res.json({ ok: true }); });
app.post('/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase(), pw = String(req.body?.password || '');
  if (ADMIN_EMAIL && ADMIN_PASSWORD && email === ADMIN_EMAIL && sameStr(pw, ADMIN_PASSWORD)) { startSession(res, 'admin'); return res.json({ ok: true, role: 'admin' }); }
  const c = get('SELECT * FROM customers WHERE email = ?', email);
  if (!c?.password_hash || !sameStr(hash(pw, c.salt), c.password_hash)) throw new HttpError(401, 'אימייל או סיסמה שגויים');
  startSession(res, c.id); res.json({ ok: true, role: 'customer' });
});
app.post('/register', (req, res) => {
  const b = req.body || {}, email = String(b.email || '').trim().toLowerCase(), pw = String(b.password || '');
  if (!validEmail(email) || pw.length < 6) throw new HttpError(400, 'צריך אימייל תקין וסיסמה של 6 תווים לפחות');
  if (email === ADMIN_EMAIL) throw new HttpError(409, 'האימייל הזה שמור');
  let c = get('SELECT * FROM customers WHERE email = ?', email);
  if (c?.password_hash) throw new HttpError(409, 'כבר יש חשבון עם האימייל הזה. התחברו.');
  const salt = randomBytes(16).toString('hex'), h = hash(pw, salt);
  // seeded demo customers have no password: registering with their email claims the account
  if (c) run('UPDATE customers SET password_hash = ?, salt = ? WHERE id = ?', h, salt, c.id);
  else {
    c = { id: nextCustomerId() };
    run('INSERT INTO customers (id,name,email,phone,city,password_hash,salt,created_at) VALUES (?,?,?,?,?,?,?,?)',
      c.id, String(b.name || email.split('@')[0]), email, String(b.phone || ''), String(b.city || ''), h, salt, nowIso());
  }
  startSession(res, c.id); res.json({ ok: true, role: 'customer' });
});
// Request tester relay (replaces Hoppscotch in class): only Make webhooks, so this is not an open proxy.
// ponytail: no rate limit; add one if someone abuses it.
const MAKE_HOOK = /^hook\.[a-z0-9-]+\.make\.com$/;
app.post('/relay', async (req, res) => {
  const { method = 'POST', url = '', body, bodyType = 'json' } = req.body || {};
  let u; try { u = new URL(url); } catch { throw new HttpError(400, 'כתובת לא תקינה'); }
  if (u.protocol !== 'https:' || !MAKE_HOOK.test(u.hostname)) throw new HttpError(400, 'הבודק שולח רק לכתובות Webhook של Make (https://hook.….make.com/…)');
  if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) throw new HttpError(400, 'method לא נתמך');
  const send = method !== 'GET' && body != null && body !== '';
  const headers = send ? { 'Content-Type': bodyType === 'form' ? 'application/x-www-form-urlencoded' : 'application/json' } : {};
  const payload = !send ? undefined : bodyType === 'form' ? new URLSearchParams(body).toString() : typeof body === 'string' ? body : JSON.stringify(body);
  const t = Date.now();
  try {
    const r = await fetch(u, { method, headers, body: payload, redirect: 'manual', signal: AbortSignal.timeout(60000) });
    const text = (await r.text()).slice(0, 200000);
    res.json({ status: r.status, ms: Date.now() - t, content_type: r.headers.get('content-type') || '', body: text });
  } catch (e) {
    res.json({ status: 0, ms: Date.now() - t, content_type: '', body: e.name === 'TimeoutError' ? 'אין תשובה אחרי 60 שניות' : `שגיאת רשת: ${e.message}` });
  }
});

// Final-project idea submissions from the course site (site/session13). Public POST (simple form post, CORS *), admin-only list.
db.exec('CREATE TABLE IF NOT EXISTS ideas (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT)');
const IDEA_FIELDS = ['name', 'title', 'arrow', 'platform', 'scenarios', 'data', 'notes'];
// ponytail: no rate limit / captcha; add one if spam shows up in the panel.
app.post('/ideas', (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  const d = {};
  for (const k of IDEA_FIELDS) d[k] = String(req.body?.[k] ?? '').trim().slice(0, 4000);
  if (!d.name || !d.title || !d.arrow) throw new HttpError(400, 'צריך שם, שם לרעיון וחץ אחד');
  const r = run('INSERT INTO ideas (name, data, created_at) VALUES (?,?,?)', d.name, JSON.stringify(d), nowIso());
  res.status(201).json({ ok: true, id: Number(r.lastInsertRowid) });
});

// Final-project submissions with files (site/session15). Public multipart POST (CORS *), admin-only list/download/delete.
// Files live in DATA/uploads/<id>/ and are only ever served to the admin, as downloads.
db.exec('CREATE TABLE IF NOT EXISTS submissions (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, data TEXT NOT NULL, files TEXT NOT NULL, created_at TEXT)');
const UPLOADS = path.join(DATA, 'uploads');
const SUB_FIELDS = ['name', 'email', 'title', 'summary', 'links', 'notes'];
const SUB_MAX = 60 * 2 ** 20, SUB_FILE_MAX = 25 * 2 ** 20, SUB_FILES = 10; // keep SUB_MAX under nginx client_max_body_size
const SUB_EXT = /\.(pdf|pptx?|docx?|xlsx?|csv|txt|md|json|html?|png|jpe?g|gif|webp|mp4|mov|webm|zip)$/i;
const safeName = n => path.basename(String(n)).replace(/[^\p{L}\p{N}._-]+/gu, '_').slice(-120) || 'file';
// ponytail: no rate limit / captcha, same as /ideas; add one if spam shows up.
app.post('/submissions', async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  if (!req.is('multipart/form-data')) throw new HttpError(400, 'צריך לשלוח כטופס עם קבצים');
  if (!(Number(req.headers['content-length']) <= SUB_MAX)) throw new HttpError(413, 'הקבצים גדולים מדי: עד 60MB בסך הכול');
  let form;
  try { form = await new Request('http://local/', { method: 'POST', headers: { 'content-type': req.headers['content-type'] }, body: Readable.toWeb(req), duplex: 'half' }).formData(); }
  catch { throw new HttpError(400, 'הטופס לא נקרא. נסו שוב.'); }
  const d = {};
  for (const k of SUB_FIELDS) d[k] = String(form.get(k) ?? '').trim().slice(0, 4000);
  if (!d.name || !d.title) throw new HttpError(400, 'צריך שם ושם לפרויקט');
  const files = form.getAll('files').filter(f => typeof f === 'object' && f.size > 0);
  if (files.length > SUB_FILES) throw new HttpError(400, `עד ${SUB_FILES} קבצים`);
  for (const f of files) {
    if (f.size > SUB_FILE_MAX) throw new HttpError(413, `${f.name}: עד 25MB לקובץ`);
    if (!SUB_EXT.test(f.name)) throw new HttpError(400, `${f.name}: סוג קובץ לא נתמך. אפשר לכווץ ל-zip.`);
  }
  const meta = files.map((f, i) => ({ name: safeName(f.name), size: f.size, disk: `${i + 1}-${safeName(f.name)}` }));
  const id = Number(run('INSERT INTO submissions (name, data, files, created_at) VALUES (?,?,?,?)', d.name, JSON.stringify(d), JSON.stringify(meta), nowIso()).lastInsertRowid);
  try {
    const dir = path.join(UPLOADS, String(id));
    fs.mkdirSync(dir, { recursive: true });
    for (const [i, f] of files.entries()) fs.writeFileSync(path.join(dir, meta[i].disk), Buffer.from(await f.arrayBuffer()));
  } catch (e) { run('DELETE FROM submissions WHERE id = ?', id); fs.rmSync(path.join(UPLOADS, String(id)), { recursive: true, force: true }); throw e; }
  res.status(201).json({ ok: true, id, files: meta.length });
});

app.use((req, res, next) => { req.user = me(req); req.user ? next() : res.status(401).json({ error: 'צריך להתחבר' }); });
app.post('/checkout', (req, res) => {
  if (req.user.role === 'admin') throw new HttpError(400, 'המנהל לא קונה. התחברו כלקוח.');
  res.status(201).json(createOrder({ ...req.body, email: req.user.email, name: req.body?.name || req.user.name }));
});
app.get('/my-orders', (req, res) => res.json({ orders: all('SELECT * FROM orders WHERE customer_id = ? ORDER BY id DESC', req.user.id).map(order) }));
const onlyAdmin = req => { if (req.user.role !== 'admin') throw new HttpError(403, 'רק מנהל'); };
app.get('/ideas', (req, res) => {
  onlyAdmin(req);
  res.json({ ideas: all('SELECT * FROM ideas ORDER BY id DESC').map(i => ({ ...JSON.parse(i.data), id: i.id, created_at: i.created_at })) });
});
app.get('/submissions', (req, res) => {
  onlyAdmin(req);
  res.json({ submissions: all('SELECT * FROM submissions ORDER BY id DESC').map(s => ({ ...JSON.parse(s.data), files: JSON.parse(s.files).map(({ name, size }) => ({ name, size })), id: s.id, created_at: s.created_at })) });
});
app.get('/submissions/:id/files/:i', (req, res) => {
  onlyAdmin(req);
  const s = get('SELECT files FROM submissions WHERE id = ?', Number(req.params.id)), f = s && JSON.parse(s.files)[Number(req.params.i)];
  if (!f) throw new HttpError(404, 'אין קובץ כזה');
  res.attachment(f.name).type('application/octet-stream').sendFile(path.join(UPLOADS, String(Number(req.params.id)), f.disk));
});
app.delete('/submissions/:id', (req, res) => {
  onlyAdmin(req); const id = Number(req.params.id);
  run('DELETE FROM submissions WHERE id = ?', id); fs.rmSync(path.join(UPLOADS, String(id)), { recursive: true, force: true }); res.json({ ok: true });
});
app.delete('/ideas/:id', (req, res) => { onlyAdmin(req); run('DELETE FROM ideas WHERE id = ?', Number(req.params.id)); res.json({ ok: true }); });
app.post('/reset', (req, res) => {
  if (req.user.role !== 'admin') throw new HttpError(403, 'רק מנהל');
  reset(); res.clearCookie('sid', { path: BASE }); res.json({ ok: true });
});

// ---------- wire up ----------
const server = express();
server.set('trust proxy', true);
server.disable('x-powered-by');
server.use(express.json({ limit: '100kb' }));
server.use(express.urlencoded({ extended: false, limit: '100kb' })); // lets Make send form fields: no JSON escaping of AI text
server.use(`${BASE}/api`, api);
server.use(`${BASE}/app`, app);
server.get(`${BASE}/submissions-admin`, (req, res) => res.sendFile(path.join(path.dirname(fileURLToPath(import.meta.url)), 'submissions-admin.html')));
server.get(`${BASE}/ideas-admin`, (req, res) => res.sendFile(path.join(path.dirname(fileURLToPath(import.meta.url)), 'ideas-admin.html')));
server.use(BASE, express.static(DIST, { index: false, maxAge: '1h' }));
server.get(`${BASE}/{*any}`, (req, res) => res.sendFile(path.join(DIST, 'index.html')));
server.get('/', (req, res) => res.redirect(`${BASE}/`));
server.use((e, req, res, next) => {
  const status = e.status || (e.type === 'entity.parse.failed' ? 400 : 500);
  if (status === 500) console.error(e);
  res.status(status).json({ error: status === 500 ? 'server error' : e.message });
});
server.listen(PORT, () => console.log(`shop on http://localhost:${PORT}${BASE}/`));
