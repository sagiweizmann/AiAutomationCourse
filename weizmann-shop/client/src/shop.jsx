import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { call, ils, dt, shipping, ICON, Pic, BASE, useStore } from './main.jsx';

const stockText = p => p.stock === null ? 'לפי הזמנה' : p.stock > 0 ? `במלאי: ${p.stock}` : 'אזל מהמלאי';

export function Shop() {
  const [products, setProducts] = useState(null), [cat, setCat] = useState('');
  const { add } = useStore();
  useEffect(() => { call('/api/products').then(d => setProducts(d.products)); }, []);
  if (!products) return <p className="sub">טוען מוצרים…</p>;
  const cats = [...new Set(products.map(p => p.category))];
  return <>
    <section className="hero" style={{ backgroundImage: `url(${BASE}/img/hero.jpg)` }}>
      <div>
        <h1>בית ועיצוב<br />רהיטים שהופכים חלל לבית.</h1>
        <p>ספות, שולחנות, מטבחים ותאורה. משלוח לכל הארץ, חינם בהזמנה מעל 5,000 ₪.</p>
        <a className="btn" href="#products">לכל הרהיטים</a>
      </div>
    </section>
    <h2 className="sec" id="products">הרהיטים שלנו</h2>
    <div className="chips center">
      <button className={cat ? 'ghost' : ''} onClick={() => setCat('')}>הכול</button>
      {cats.map(c => <button key={c} className={cat === c ? '' : 'ghost'} onClick={() => setCat(c)}>{ICON[c] || '📦'} {c}</button>)}
    </div>
    <div className="products">
      {products.filter(p => !cat || p.category === cat).map(p => <div className="prod" key={p.id}>
        <Link to={`/p/${p.id}`} className="ph"><Pic p={p} />{!p.in_stock && <span className="sold">אזל מהמלאי</span>}</Link>
        <Link to={`/p/${p.id}`}><b>{p.title}</b></Link>
        <span className="p">{ils(p.price)}</span>
        <div className={'s' + (p.in_stock ? '' : ' out')}>{stockText(p)}</div>
        <button className="ghost" disabled={!p.in_stock} onClick={() => add(p)}>{p.in_stock ? 'הוספה' : 'אזל מהמלאי'}</button>
      </div>)}
    </div>
  </>;
}

export function ProductPage() {
  const { id } = useParams(), [p, setP] = useState(null), [qty, setQty] = useState(1), [added, setAdded] = useState(false);
  const { add } = useStore();
  useEffect(() => { call(`/api/products/${id}`).then(setP).catch(() => setP(false)); }, [id]);
  if (p === null) return <p className="sub">טוען…</p>;
  if (!p) return <p className="sub">המוצר לא נמצא. <Link to="/">לחנות</Link></p>;
  return <div className="card pp">
    <Pic p={p} className="tile big" />
    <div>
      <p className="sub"><Link to="/">חנות</Link> / {p.category} · מק״ט {p.id}</p>
      <h1>{p.title}</h1>
      <p className="price">{ils(p.price)}</p>
      <p>{p.description || <span className="null">אין עדיין תיאור למוצר</span>}</p>
      <p className={'s' + (p.in_stock ? '' : ' out')}>{stockText(p)}</p>
      {p.in_stock && <div className="row">
        <input type="number" min="1" max={p.stock ?? 50} value={qty} onChange={e => setQty(Math.max(1, +e.target.value))} style={{ width: 90 }} />
        <button onClick={() => { add(p, qty); setAdded(true); }}>הוספה לעגלה</button>
        {added && <Link to="/cart">✓ נוסף · לעגלה ←</Link>}
      </div>}
    </div>
  </div>;
}

export function Cart() {
  const { cart, setQty, setCart, user } = useStore(), nav = useNavigate();
  const [f, setF] = useState({ phone: '', city: '', address: '', note: '' }), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { if (user?.role === 'customer') setF(x => ({ ...x, phone: x.phone || user.phone || '', city: x.city || user.city || '' })); }, [user]);
  const subtotal = cart.reduce((s, x) => s + x.price * x.qty, 0), ship = shipping(subtotal, f.city);
  if (!cart.length) return <div className="card"><h2>העגלה ריקה</h2><p className="sub"><Link to="/">לחנות ←</Link></p></div>;

  async function checkout(e) {
    e.preventDefault(); setBusy(true); setMsg('');
    try {
      const o = await call('/app/checkout', { method: 'POST', body: { ...f, items: cart.map(x => ({ product_id: x.id, qty: x.qty })) } });
      const hook = localStorage.getItem('orderHook');
      if (hook) await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) }).catch(() => {});
      setCart([]); nav(`/order/${o.id}`, { state: o });
    } catch (e) { setMsg(e.message); } finally { setBusy(false); }
  }
  const set = k => e => setF({ ...f, [k]: e.target.value });
  return <div className="grid">
    <div className="card">
      <h2>העגלה</h2>
      <table><tbody>{cart.map(x => <tr key={x.id}>
        <td><Pic p={x} className="tile mini" /> {x.title}</td>
        <td className="n"><input type="number" min="0" value={x.qty} onChange={e => setQty(x.id, +e.target.value)} style={{ width: 70 }} /></td>
        <td className="n">{ils(x.price * x.qty)}</td>
      </tr>)}</tbody></table>
      <p className="sum">סכום ביניים: <b>{ils(subtotal)}</b><br />משלוח: <b>{ship ? ils(ship) : 'חינם'}</b><br />לתשלום: <b className="price">{ils(subtotal + ship)}</b></p>
    </div>
    <div className="card">
      <h2>פרטי משלוח ותשלום</h2>
      {user === null && <p>כדי להזמין צריך חשבון. <Link to="/login?next=/cart">התחברות או הרשמה ←</Link></p>}
      {user?.role === 'admin' && <p className="msg err">אתם מחוברים כמנהל. כדי לקנות, התחברו כלקוח.</p>}
      {user?.role === 'customer' && <form onSubmit={checkout} className="form">
        <label>שם<input value={user.name} disabled /></label>
        <label>טלפון<input value={f.phone} onChange={set('phone')} required /></label>
        <label>עיר<input value={f.city} onChange={set('city')} required /></label>
        <label>כתובת<input value={f.address} onChange={set('address')} required /></label>
        <label>הערה להזמנה<textarea value={f.note} onChange={set('note')} /></label>
        <div className="fake-pay">💳 תשלום מדומה: לא נגבה כסף ולא מזינים כרטיס.</div>
        <button disabled={busy}>{busy ? 'שולח…' : `תשלום ${ils(subtotal + ship)}`}</button>
        {msg && <p className="msg err">{msg}</p>}
      </form>}
    </div>
  </div>;
}

export function OrderDone() {
  const { id } = useParams(), [o, setO] = useState(null);
  useEffect(() => { call(`/api/orders/${id}`).then(setO); }, [id]);
  if (!o) return <p className="sub">טוען…</p>;
  return <div className="card">
    <h1>🎉 תודה, {o.name}!</h1>
    <p>ההזמנה <b>{o.order_number}</b> התקבלה ושולמה. סה״כ {ils(o.total)}.</p>
    <ul>{o.items.map(i => <li key={i.product_id}>{i.title} × {i.qty}</li>)}</ul>
    <p className="sub">{localStorage.getItem('orderHook') ? 'ההזמנה נשלחה גם ל-Webhook שהגדרתם.' : <>רוצים שכל הזמנה תגיע ל-Make? הגדירו Webhook <Link to="/api-docs">בעמוד ה-API</Link>.</>}</p>
    <p><Link to="/account">להזמנות שלי</Link> · <Link to="/">להמשיך לקנות</Link></p>
  </div>;
}

export function Login() {
  const { setUser } = useStore(), nav = useNavigate(), [sp] = useSearchParams();
  const [mode, setMode] = useState('login'), [f, setF] = useState({ name: '', email: '', password: '', phone: '', city: '' }), [msg, setMsg] = useState('');
  const set = k => e => setF({ ...f, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault(); setMsg('');
    try {
      const r = await call(`/app/${mode}`, { method: 'POST', body: f });
      const { user } = await call('/app/me'); setUser(user);
      nav(sp.get('next') || (r.role === 'admin' ? '/admin' : '/'));
    } catch (e) { setMsg(e.message); }
  }
  return <div className="card narrow">
    <div className="tabs"><button className={mode === 'login' ? '' : 'ghost'} onClick={() => setMode('login')}>התחברות</button>
      <button className={mode === 'register' ? '' : 'ghost'} onClick={() => setMode('register')}>הרשמה</button></div>
    {sp.get('admin') && <p className="sub">עמוד הניהול דורש התחברות כמנהל החנות.</p>}
    <form onSubmit={submit} className="form">
      {mode === 'register' && <label>שם מלא<input value={f.name} onChange={set('name')} required /></label>}
      <label>אימייל<input type="email" value={f.email} onChange={set('email')} required autoComplete="username" /></label>
      <label>סיסמה<input type="password" value={f.password} onChange={set('password')} required minLength={mode === 'register' ? 6 : undefined}
        autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>
      {mode === 'register' && <><label>טלפון<input value={f.phone} onChange={set('phone')} /></label><label>עיר<input value={f.city} onChange={set('city')} /></label></>}
      <button>{mode === 'login' ? 'כניסה' : 'יצירת חשבון'}</button>
      {msg && <p className="msg err">{msg}</p>}
    </form>
    <p className="sub small">אתר תרגול: השתמשו באימייל מומצא (למשל <code>you@example.com</code>) ובסיסמה שלא משמשת אתכם בשום מקום אחר.</p>
  </div>;
}

export function Account() {
  const { user } = useStore(), [orders, setOrders] = useState(null);
  useEffect(() => { if (user) call('/app/my-orders').then(d => setOrders(d.orders)); }, [user]);
  if (user === undefined) return <p className="sub">טוען…</p>;
  if (!user) return <p>צריך להתחבר. <Link to="/login?next=/account">התחברות ←</Link></p>;
  return <div className="card">
    <h2>ההזמנות שלי</h2>
    <p className="sub">{user.name} · {user.email} · מספר לקוח {user.id}</p>
    {!orders ? <p className="sub">טוען…</p> : !orders.length ? <p>עוד אין הזמנות. <Link to="/">לחנות ←</Link></p> :
      <div className="tbl"><table><thead><tr><th>הזמנה</th><th>תאריך</th><th>פריטים</th><th>סה״כ</th><th>סטטוס</th></tr></thead>
        <tbody>{orders.map(o => <tr key={o.id}><td>{o.order_number}</td><td className="n">{dt(o.created_at)}</td>
          <td>{o.items.map(i => `${i.title} × ${i.qty}`).join(', ')}</td><td className="n">{ils(o.total)}</td>
          <td><span className={`st ${o.status}`}>{o.status_he}</span></td></tr>)}</tbody></table></div>}
  </div>;
}
