import { useState } from 'react';
import { Link } from 'react-router-dom';
import { API_URL, BASE } from './main.jsx';

const hook = () => localStorage.getItem('orderHook') || '';
const PRESETS = [
  { name: '📦 הזמנה לדוגמה ← ה-Webhook שלי', note: 'שולח את ההזמנה האחרונה בחנות לכתובת ששמרתם בעמוד ה-API. ככה Make לומד את המבנה בלי לקנות.',
    load: async () => ({ method: 'POST', url: hook(), body: JSON.stringify((await fetch(`${API_URL}/orders?limit=1`).then(r => r.json())).orders[0], null, 2) }) },
  { name: '🤖 שאלה לעוזר (מפגש 9)', note: 'הדביקו את כתובת ה-Webhook של תרחיש ה-RAG.',
    load: () => ({ method: 'POST', url: '', body: JSON.stringify({ question: 'כמה עולה משלוח לחיפה?' }, null, 2) }) },
  { name: '💬 הודעה לסוכן (מפגש 10)', note: 'הדביקו את כתובת ה-Webhook של הסוכן. אותו thread = אותה שיחה.',
    load: () => ({ method: 'POST', url: '', body: JSON.stringify({ message: 'היי, יש לכם ספה פינתית במלאי? כמה עולה משלוח לחיפה?', name: 'נטע', email: 'you+neta@example.com', thread: 'neta-1' }, null, 2) }) },
  { name: '🛒 GET מוצרים', load: () => ({ method: 'GET', url: `${API_URL}/products`, body: '' }) },
  { name: '📊 GET נתוני דאשבורד', load: () => ({ method: 'GET', url: `${API_URL}/stats?days=7`, body: '' }) },
  { name: '🚚 PATCH סטטוס הזמנה', note: 'משנה הזמנה אמיתית בחנות המשותפת. החליפו למספר של הזמנה שלכם.',
    load: () => ({ method: 'PATCH', url: `${API_URL}/orders/1001`, body: JSON.stringify({ status: 'shipped' }, null, 2) }) },
];

const pretty = t => { try { return JSON.stringify(JSON.parse(t), null, 2); } catch { return t; } };

export function Tester() {
  const saved = JSON.parse(localStorage.getItem('tester') || 'null');
  const [req, setReq] = useState(saved || { method: 'POST', url: hook(), body: '' });
  const [note, setNote] = useState(''), [res, setRes] = useState(null), [busy, setBusy] = useState(false);
  const set = k => e => setReq({ ...req, [k]: e.target.value });

  async function send(e) {
    e.preventDefault(); setBusy(true); setRes(null);
    localStorage.setItem('tester', JSON.stringify(req));
    const t = Date.now(), withBody = req.method !== 'GET' && req.body.trim();
    try {
      if (withBody) JSON.parse(req.body);
      if (req.url.startsWith(API_URL)) {
        const r = await fetch(req.url, { method: req.method, headers: withBody ? { 'Content-Type': 'application/json' } : {}, body: withBody ? req.body : undefined });
        setRes({ status: r.status, ms: Date.now() - t, body: await r.text() });
      } else {
        const r = await fetch(`${BASE}/app/relay`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ method: req.method, url: req.url.trim(), body: withBody ? req.body : '' }) });
        const d = await r.json();
        setRes(r.ok ? d : { status: r.status, ms: Date.now() - t, body: d.error });
      }
    } catch (err) {
      setRes({ status: 0, ms: 0, body: err instanceof SyntaxError ? `ה-Body הוא לא JSON תקין: ${err.message}` : err.message });
    } finally { setBusy(false); }
  }

  const ok = res && res.status >= 200 && res.status < 300;
  return <>
    <h2>🧪 בודק בקשות</h2>
    <p className="sub">שולחים בקשה ל-Webhook של Make או ל-API של החנות, ורואים את התשובה. במקום Hoppscotch, בלי לצאת מהאתר.
      עובד עם כתובות <code>hook.….make.com</code> ועם <Link to="/api-docs">ה-API של החנות</Link>.</p>
    <div className="card">
      <b>דוגמאות מוכנות</b>
      <div className="chips" style={{ marginTop: 8 }}>
        {PRESETS.map(p => <button key={p.name} className="ghost" onClick={async () => { setReq(await p.load()); setNote(p.note || ''); setRes(null); }}>{p.name}</button>)}
      </div>
      {note && <p className="sub small">{note}</p>}
    </div>
    <form className="card form" style={{ marginTop: 16 }} onSubmit={send}>
      <div className="row" dir="ltr">
        <select value={req.method} onChange={set('method')} style={{ width: 110 }}>{['GET', 'POST', 'PATCH', 'PUT', 'DELETE'].map(m => <option key={m}>{m}</option>)}</select>
        <input dir="ltr" placeholder="https://hook.eu1.make.com/…" value={req.url} onChange={set('url')} required />
        <button disabled={busy}>{busy ? 'שולח…' : 'Send'}</button>
      </div>
      {req.method !== 'GET' && <label>Body (JSON)<textarea dir="ltr" rows={8} value={req.body} onChange={set('body')} style={{ fontFamily: 'ui-monospace,monospace' }} /></label>}
    </form>
    {res && <div className="card" style={{ marginTop: 16 }}>
      <p><span className={`st ${ok ? 'delivered' : 'cancelled'}`}>{res.status || 'שגיאה'}</span> · {res.ms} ms</p>
      <pre dir="ltr" style={{ whiteSpace: 'pre-wrap', maxHeight: 420, overflow: 'auto' }}>{pretty(res.body) || '(תשובה ריקה)'}</pre>
      {res.body === 'Accepted' && <p className="sub small">"Accepted" = Make קיבל. אין בתרחיש מודול Webhook response, אז אין תשובה אחרת.</p>}
      {/no scenario listening/i.test(res.body) && <p className="msg err">התרחיש לא מקשיב: לחצו Run once ב-Make (או הפעילו אותו) ושלחו שוב.</p>}
    </div>}
  </>;
}
