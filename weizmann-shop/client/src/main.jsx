import { createContext, useContext, useEffect, useState, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, NavLink, Link, Navigate, useNavigate } from 'react-router-dom';
import { Shop, ProductPage, Cart, OrderDone, Login, Account } from './shop.jsx';
import { AdminLayout, Dashboard, Orders, Products, Customers } from './admin.jsx';
import { ApiPage } from './apipage.jsx';
import { Tester } from './tester.jsx';
import './styles.css';

export const BASE = import.meta.env.BASE_URL.replace(/\/$/, ''); // "/beit-vitzuv"
export const API_URL = location.origin + BASE + '/api';

export async function call(path, opts = {}) {
  const r = await fetch(BASE + path, {
    ...opts, credentials: 'same-origin',
    headers: opts.body ? { 'Content-Type': 'application/json' } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `שגיאה ${r.status}`);
  return data;
}

export const ils = n => '₪' + Number(n || 0).toLocaleString('he-IL');
export const dt = s => new Date(s).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' });
export const shipping = (subtotal, city) => /אילת|eilat/i.test(city || '') ? 350 : subtotal > 5000 ? 0 : 149;
export const ICON = { 'סלון': '🛋️', 'פינת אוכל': '🍽️', 'משרד': '💼', 'חדר שינה': '🛏️', 'תאורה': '💡', 'מטבחים': '🍳' };
// Photos exist for the 12 seed products; products added later fall back to the category emoji.
export const Pic = ({ p, className = 'tile' }) => /^P-(0[1-9]|1[0-2])$/.test(p.id)
  ? <img className={className + ' img'} src={`${BASE}/img/${p.id}.jpg`} alt={p.title} loading="lazy" />
  : <div className={className}>{ICON[p.category] || '📦'}</div>;

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

function Provider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = loading
  const [cart, setCart] = useState(() => JSON.parse(localStorage.getItem('cart') || '[]'));
  useEffect(() => { call('/app/me').then(d => setUser(d.user)).catch(() => setUser(null)); }, []);
  useEffect(() => localStorage.setItem('cart', JSON.stringify(cart)), [cart]);
  const add = (p, qty = 1) => setCart(c => {
    const i = c.findIndex(x => x.id === p.id);
    if (i < 0) return [...c, { id: p.id, title: p.title, price: p.price, category: p.category, qty }];
    return c.map((x, j) => j === i ? { ...x, qty: x.qty + qty } : x);
  });
  const setQty = (id, qty) => setCart(c => qty <= 0 ? c.filter(x => x.id !== id) : c.map(x => x.id === id ? { ...x, qty } : x));
  const logout = async () => { await call('/app/logout', { method: 'POST' }); setUser(null); };
  return <Ctx.Provider value={{ user, setUser, cart, setCart, add, setQty, logout }}>{children}</Ctx.Provider>;
}

function Layout({ children }) {
  const { user, cart, logout } = useStore(), nav = useNavigate();
  const count = cart.reduce((s, x) => s + x.qty, 0);
  return <>
    <div className="demo">🎓 חנות הדגמה לתרגול בקורס אוטומציה עם AI · העסק פיקטיבי · התשלום מדומה · אל תזינו פרטים אמיתיים</div>
    <div className="announce">בית ועיצוב — ריהוט לחללים שנעים לחיות בהם</div>
    <div className="wrap">
      <header>
        <Link to="/" className="logo">בית ועיצוב</Link>
        <nav>
          <NavLink to="/" end>חנות</NavLink>
          <NavLink to="/cart">עגלה{count > 0 && <b className="badge">{count}</b>}</NavLink>
          {user?.role === 'admin' && <NavLink to="/admin">ניהול</NavLink>}
          {user?.role === 'customer' && <NavLink to="/account">ההזמנות שלי</NavLink>}
          <NavLink to="/api-docs">API</NavLink>
          <NavLink to="/tester">בודק בקשות</NavLink>
          {user ? <button className="ghost" onClick={async () => { await logout(); nav('/'); }}>יציאה · {user.name}</button>
            : user === null && <NavLink to="/login">התחברות</NavLink>}
        </nav>
      </header>
      <main>{children}</main>
      <footer>בית ועיצוב · אתר הדגמה של <a href="https://weizmann.ai">weizmann.ai</a> · כל הלקוחות וההזמנות פיקטיביים</footer>
    </div>
  </>;
}

function AdminOnly({ children }) {
  const { user } = useStore();
  if (user === undefined) return <p className="sub">טוען…</p>;
  return user?.role === 'admin' ? children : <Navigate to="/login?admin=1" replace />;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter basename={BASE}>
      <Provider>
        <Layout>
          <Routes>
            <Route path="/" element={<Shop />} />
            <Route path="/p/:id" element={<ProductPage />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/order/:id" element={<OrderDone />} />
            <Route path="/login" element={<Login />} />
            <Route path="/account" element={<Account />} />
            <Route path="/api-docs" element={<ApiPage />} />
            <Route path="/tester" element={<Tester />} />
            <Route path="/admin" element={<AdminOnly><AdminLayout /></AdminOnly>}>
              <Route index element={<Dashboard />} />
              <Route path="orders" element={<Orders />} />
              <Route path="products" element={<Products />} />
              <Route path="customers" element={<Customers />} />
            </Route>
            <Route path="*" element={<p className="sub">העמוד לא נמצא. <Link to="/">לחנות</Link></p>} />
          </Routes>
        </Layout>
      </Provider>
    </BrowserRouter>
  </StrictMode>
);
