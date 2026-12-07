import { Fragment, useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { call, ils, dt, useStore } from './main.jsx';

const STATUS = { paid: 'שולמה', shipped: 'נשלחה', delivered: 'נמסרה', cancelled: 'בוטלה' };

export function AdminLayout() {
  return <>
    <div className="subnav">
      <NavLink to="/admin" end>📊 דאשבורד</NavLink><NavLink to="/admin/orders">🧾 הזמנות</NavLink>
      <NavLink to="/admin/products">📦 מוצרים</NavLink><NavLink to="/admin/customers">👥 לקוחות</NavLink>
    </div>
    <Outlet />
  </>;
}

function Kpi({ label, value, sub }) {
  return <div className="kpi"><span>{label}</span><b>{value}</b>{sub && <small>{sub}</small>}</div>;
}

const sign = n => (n > 0 ? '▲ +' : n < 0 ? '▼ ' : '') + n + '%';
function Waterfall({ p }) {
  const parts = [['עלות הסחורה', p.cogs, '#c8b49c'], ['משלוח (מה שאנחנו משלמים)', p.shipping_cost, '#8fa3b8'], ['עמלות סליקה 1.5%', p.card_fees, '#b9a3c9'], ['רווח גולמי', p.gross_profit, 'var(--acc2)']];
  return <>
    <div className="stack">{parts.map(([l, v, c]) => <i key={l} style={{ width: v / p.revenue * 100 + '%', background: c }} title={`${l}: ${ils(v)}`} />)}</div>
    <div className="tbl"><table><tbody>
      <tr><td>הכנסות (כולל משלוח שהלקוח שילם)</td><td className="n"><b>{ils(p.revenue)}</b></td><td className="n">100%</td></tr>
      {parts.map(([l, v, c], i) => <tr key={l} className={i === 3 ? 'tot' : ''}><td><span className="dot" style={{ background: c }} />{i < 3 ? '− ' : '= '}{l}</td>
        <td className="n">{ils(v)}</td><td className="n">{Math.round(v / p.revenue * 1000) / 10}%</td></tr>)}
    </tbody></table></div>
  </>;
}

function Bars({ data }) {
  const max = Math.max(...data.map(d => d.revenue), 1), w = 100 / data.length;
  return <div className="chart">
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="הכנסות לפי יום">
      {data.map((d, i) => { const h = d.revenue / max * 38, hp = Math.max(d.profit, 0) / max * 38; return <g key={d.date}>
        <rect x={i * w + w * .15} y={40 - h} width={w * .7} height={h} rx=".4"><title>{`${d.date}: הכנסות ${ils(d.revenue)} · רווח ${ils(d.profit)} · ${d.orders} הזמנות`}</title></rect>
        <rect className="p" x={i * w + w * .15} y={40 - hp} width={w * .7} height={hp} rx=".4" pointerEvents="none" /></g>; })}
    </svg>
    <div className="axis"><span>{data[0]?.date.slice(5)}</span><span className="legend"><i className="l-rev" />הכנסות <i className="l-pro" />רווח גולמי</span><span>היום</span></div>
  </div>;
}

export function Dashboard() {
  const [s, setS] = useState(null), [days, setDays] = useState(30), { setUser } = useStore(), nav = useNavigate();
  useEffect(() => { call(`/api/stats?days=${days}`).then(setS); }, [days]);
  if (!s) return <p className="sub">טוען…</p>;
  const maxTop = Math.max(...s.top_products.map(t => t.revenue), 1);
  async function reset() {
    if (!confirm('לאפס את כל החנות לנתוני ההתחלה? כל ההזמנות, הלקוחות והחשבונות החדשים יימחקו.')) return;
    await call('/app/reset', { method: 'POST' }); setUser(null); nav('/');
  }
  return <>
    <div className="row between"><h2>דאשבורד מכירות</h2>
      <select value={days} onChange={e => setDays(+e.target.value)} style={{ width: 'auto' }}>
        <option value={7}>7 ימים</option><option value={30}>30 ימים</option><option value={90}>90 ימים</option></select></div>
    <div className="kpis">
      <Kpi label="הכנסות היום" value={ils(s.today.revenue)} sub={`${s.today.orders} הזמנות`} />
      <Kpi label="7 ימים אחרונים" value={ils(s.last_7_days.revenue)} sub={`${s.last_7_days.orders} הזמנות`} />
      <Kpi label={`הכנסות ${days} יום`} value={ils(s.period.revenue)} sub={`${s.period.orders} הזמנות`} />
      <Kpi label="הזמנה ממוצעת" value={ils(s.period.avg_order)} />
      <Kpi label="לקוחות חדשים" value={s.period.new_customers} sub={`ב-${days} יום`} />
    </div>
    <h3>💰 רווחיות</h3>
    <div className="kpis">
      <Kpi label={`רווח גולמי ${days} יום`} value={ils(s.profit.gross_profit)} sub={`מרווח ${s.profit.margin_pct}%`} />
      <Kpi label="רווח ממוצע להזמנה" value={ils(s.period.orders ? Math.round(s.profit.gross_profit / s.period.orders) : 0)} />
      <Kpi label="מול התקופה הקודמת" value={sign(s.previous_period.profit_change_pct)} sub={`רווח · הכנסות ${sign(s.previous_period.revenue_change_pct)}`} />
      <Kpi label="ביטולים" value={ils(s.profit.cancelled_revenue)} sub={`${s.profit.cancelled_orders} הזמנות שבוטלו`} />
    </div>
    <div className="card"><h3>הכנסות ורווח לפי יום</h3><Bars data={s.by_day} /></div>
    <div className="grid">
      <div className="card"><h3>מהכנסה לרווח</h3><Waterfall p={s.profit} /></div>
      <div className="card"><h3>רווח לפי קטגוריה</h3>
        {s.profit_by_category.map(c => <div className="hbar" key={c.category}>
          <span>{c.category} <small>{c.margin_pct}%</small></span><i style={{ width: c.profit / Math.max(s.profit_by_category[0]?.profit, 1) * 100 + '%', background: 'var(--acc2)' }} /><b>{ils(c.profit)}</b></div>)}
        <p className="sub small">רווח על המוצר (מחיר פחות עלות), לפני משלוח ועמלות.</p>
      </div>
    </div>
    <div className="card" style={{ marginTop: 14 }}><h3>רווחיות לפי מוצר</h3>
      <div className="tbl"><table><thead><tr><th>מוצר</th><th>יח׳</th><th>הכנסות</th><th>עלות</th><th>רווח</th><th>מרווח</th></tr></thead>
        <tbody>{[...s.top_products].sort((a, b) => b.profit - a.profit).map(t => <tr key={t.product_id}><td>{t.title}</td><td className="n">{t.qty}</td>
          <td className="n">{ils(t.revenue)}</td><td className="n">{ils(t.cost)}</td><td className="n"><b>{ils(t.profit)}</b></td>
          <td className="n"><span className={t.margin_pct < 40 ? 'low' : ''}>{t.margin_pct}%</span></td></tr>)}</tbody></table></div>
      <p className="sub small">מרווח מתחת ל-40% מסומן. המוצר שמכניס הכי הרבה הוא לא תמיד המוצר שמרוויח הכי הרבה.</p>
    </div>
    <div className="grid">
      <div className="card"><h3>המוצרים הנמכרים</h3>
        {s.top_products.slice(0, 8).map(t => <div className="hbar" key={t.product_id}>
          <span>{t.title} <small>× {t.qty}</small></span><i style={{ width: t.revenue / maxTop * 100 + '%' }} /><b>{ils(t.revenue)}</b></div>)}
      </div>
      <div className="card"><h3>מלאי נמוך</h3>
        {s.low_stock.length ? <ul>{s.low_stock.map(p => <li key={p.id}>{p.title}: <b className={p.stock ? '' : 'out'}>{p.stock ? `נשארו ${p.stock}` : 'אזל'}</b></li>)}</ul> : <p className="sub">הכול במלאי</p>}
        <h3>הזמנות לפי סטטוס</h3>
        <div className="chips">{Object.entries(s.by_status).map(([k, n]) => <span key={k} className={`st ${k}`}>{STATUS[k]}: {n}</span>)}</div>
        <h3>הכנסות לפי עיר</h3>
        <ul>{s.revenue_by_city.slice(0, 5).map(c => <li key={c.city}>{c.city}: {ils(c.revenue)}</li>)}</ul>
      </div>
    </div>
    <p className="sub small">אותם מספרים בדיוק (כולל הרווח) מגיעים מ-<code>GET /api/stats</code>, שאפשר למשוך ל-Make לדוח יומי. · <button className="ghost danger" onClick={reset}>איפוס החנות לנתוני ההתחלה</button></p>
  </>;
}

export function Orders() {
  const [orders, setOrders] = useState(null), [status, setStatus] = useState(''), [open, setOpen] = useState(null);
  const load = () => call(`/api/orders?limit=200${status ? '&status=' + status : ''}`).then(d => setOrders(d.orders));
  useEffect(() => { load(); }, [status]);
  const change = async (id, st) => { const o = await call(`/api/orders/${id}`, { method: 'PATCH', body: { status: st } }); setOrders(os => os.map(x => x.id === id ? o : x)); };
  return <>
    <div className="row between"><h2>הזמנות</h2>
      <select value={status} onChange={e => setStatus(e.target.value)} style={{ width: 'auto' }}>
        <option value="">כל הסטטוסים</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
    {!orders ? <p className="sub">טוען…</p> : <div className="tbl"><table>
      <thead><tr><th>הזמנה</th><th>תאריך</th><th>לקוח</th><th>עיר</th><th>פריטים</th><th>סה״כ</th><th>סטטוס</th></tr></thead>
      <tbody>{orders.map(o => <Fragment key={o.id}>
        <tr onClick={() => setOpen(open === o.id ? null : o.id)} className="click">
          <td>{o.order_number}</td><td className="n">{dt(o.created_at)}</td><td>{o.name}</td><td>{o.city}</td>
          <td>{o.items.length === 1 ? o.items[0].title : `${o.items.length} פריטים`}</td><td className="n">{ils(o.total)}</td>
          <td onClick={e => e.stopPropagation()}><select className={`st ${o.status}`} value={o.status} onChange={e => change(o.id, e.target.value)}>
            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
        </tr>
        {open === o.id && <tr className="detail"><td colSpan={7}>
          {o.email} · {o.phone} · {o.address}, {o.city}<br />
          {o.items.map(i => `${i.title} × ${i.qty} (${ils(i.price)})`).join(' · ')} · משלוח {o.shipping ? ils(o.shipping) : 'חינם'}
          {o.note && <><br />הערה: {o.note}</>}
        </td></tr>}
      </Fragment>)}</tbody></table></div>}
  </>;
}

export function Products() {
  const [products, setProducts] = useState(null), [f, setF] = useState({ title: '', category: '', price: '', stock: '', description: '' }), [msg, setMsg] = useState('');
  const load = () => call('/api/products').then(d => setProducts(d.products));
  useEffect(() => { load(); }, []);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  async function addProduct(e) {
    e.preventDefault(); setMsg('');
    try { const p = await call('/api/products', { method: 'POST', body: { ...f, price: +f.price } }); setMsg(`נוסף ${p.id}`); setF({ title: '', category: '', price: '', stock: '', description: '' }); load(); }
    catch (e) { setMsg(e.message); }
  }
  const approve = async p => { await call(`/api/products/${p.id}`, { method: 'PATCH', body: { description: p.ai_description, ai_description: '' } }); load(); };
  const reject = async p => { await call(`/api/products/${p.id}`, { method: 'PATCH', body: { ai_description: '' } }); load(); };
  return <>
    <h2>מוצרים</h2>
    {!products ? <p className="sub">טוען…</p> : <div className="tbl"><table>
      <thead><tr><th>מק״ט</th><th>מוצר</th><th>קטגוריה</th><th>מחיר</th><th>מלאי</th><th>תיאור</th></tr></thead>
      <tbody>{products.map(p => <tr key={p.id}><td>{p.id}</td><td>{p.title}</td><td>{p.category}</td><td className="n">{ils(p.price)}</td>
        <td className={p.in_stock ? '' : 'out'}>{p.stock ?? 'לפי הזמנה'}</td>
        <td className="m">{p.description || <span className="null">אין תיאור</span>}
          {p.ai_description && <div className="ai">🤖 הצעת AI: {p.ai_description}<div className="row">
            <button onClick={() => approve(p)}>אישור</button><button className="ghost" onClick={() => reject(p)}>דחייה</button></div></div>}</td></tr>)}</tbody>
    </table></div>}
    <div className="card" style={{ marginTop: 16 }}><h3>מוצר חדש</h3>
      <p className="sub small">אפשר להשאיר את התיאור ריק: תרחיש ב-Make יכול למשוך מוצרים בלי תיאור (<code>?missing_description=1</code>), לבקש מ-AI הצעה, ולשמור אותה ב-<code>ai_description</code> לאישור כאן.</p>
      <form onSubmit={addProduct} className="grid">
        <label>שם המוצר<input value={f.title} onChange={set('title')} required /></label>
        <label>קטגוריה<input value={f.category} onChange={set('category')} placeholder="סלון" /></label>
        <label>מחיר (₪)<input type="number" min="1" value={f.price} onChange={set('price')} required /></label>
        <label>מלאי (ריק = לפי הזמנה)<input type="number" min="0" value={f.stock} onChange={set('stock')} /></label>
        <label className="full">תיאור<textarea value={f.description} onChange={set('description')} /></label>
        <div className="full row"><button>הוספה</button>{msg && <span className="msg">{msg}</span>}</div>
      </form>
    </div>
  </>;
}

export function Customers() {
  const [q, setQ] = useState(''), [list, setList] = useState(null);
  useEffect(() => { const t = setTimeout(() => call(`/api/customers?q=${encodeURIComponent(q)}`).then(d => setList(d.customers)), 200); return () => clearTimeout(t); }, [q]);
  return <>
    <div className="row between"><h2>לקוחות</h2><input type="search" placeholder="חיפוש לפי שם, אימייל או עיר" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 300 }} /></div>
    {!list ? <p className="sub">טוען…</p> : <div className="tbl"><table>
      <thead><tr><th>מספר</th><th>שם</th><th>אימייל</th><th>טלפון</th><th>עיר</th><th>תגיות</th><th>הזמנות</th><th>סה״כ קניות</th><th>הצטרף</th></tr></thead>
      <tbody>{list.map(c => <tr key={c.id}><td>{c.id}</td><td>{c.name}</td><td>{c.email}</td><td className="n">{c.phone}</td><td>{c.city}</td>
        <td>{c.tags && <span className="tag">{c.tags}</span>}</td><td>{c.orders_count}</td><td className="n">{ils(c.total_spent)}</td>
        <td className="n">{new Date(c.created_at).toLocaleDateString('he-IL')}</td></tr>)}</tbody></table></div>}
  </>;
}
