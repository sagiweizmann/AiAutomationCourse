import { useState } from 'react';
import { Link } from 'react-router-dom';
import { API_URL } from './main.jsx';

const EPS = [
  ['GET', '/products', 'כל המוצרים: מחיר, מלאי, תיאור. סינון: ?category=סלון, ?missing_description=1'],
  ['GET', '/products/P-01', 'מוצר אחד'],
  ['POST', '/products', 'מוצר חדש', { title: 'שידת לילה', category: 'חדר שינה', price: 590, stock: 6 }],
  ['PATCH', '/products/P-13', 'עדכון מוצר, למשל הצעת תיאור של AI לאישור', { ai_description: 'שידת לילה מעץ עם מגירה…' }],
  ['GET', '/customers', 'כל הלקוחות, עם מספר הזמנות וסך הקניות. חיפוש: ?q=חיפה'],
  ['GET', '/customers/ronit.shemesh@example.com', 'לקוח אחד (לפי מספר או אימייל) עם כל ההזמנות שלו'],
  ['GET', '/orders?limit=5', 'ההזמנות האחרונות. סינון: ?status=paid, ?email=, ?since=2026-12-01, ?after_id=1070'],
  ['GET', '/orders/1001', 'הזמנה אחת'],
  ['POST', '/orders', 'הזמנה חדשה (התשלום מדומה)', { email: 'you@example.com', name: 'ישראל ישראלי', city: 'חיפה', items: [{ product_id: 'P-05', qty: 4 }] }],
  ['PATCH', '/orders/1001', 'שינוי סטטוס: paid, shipped, delivered, cancelled', { status: 'shipped' }],
  ['GET', '/stats', 'המספרים של הדאשבורד: היום, 7 ימים, הכי נמכרים, מלאי נמוך. ?days=7'],
];

export function ApiPage() {
  const [hook, setHook] = useState(localStorage.getItem('orderHook') || ''), [saved, setSaved] = useState(false);
  const save = () => { hook ? localStorage.setItem('orderHook', hook.trim()) : localStorage.removeItem('orderHook'); setSaved(true); };
  return <>
    <h2>API פתוח</h2>
    <p className="sub">כל הנתונים של החנות זמינים ב-JSON, בלי מפתח ובלי התחברות. ב-Make: מודול <b>HTTP · Make a request</b>, ו-Parse response = Yes.
      בבקשות POST ו-PATCH: Body type = Raw, Content type = JSON.</p>
    <div className="card">
      <p>כתובת הבסיס: <code>{API_URL}</code></p>
      {EPS.map(([m, p, d, body]) => <div className="ep" key={m + p}>
        <span className={`method ${m}`}>{m}</span>
        {m === 'GET' ? <a href={API_URL + p} target="_blank" rel="noreferrer"><code>{API_URL + p}</code></a> : <code>{API_URL + p}</code>}
        <div className="d">{d}{body && <pre>{JSON.stringify(body, null, 2)}</pre>}</div>
      </div>)}
    </div>
    <div className="card" style={{ marginTop: 16 }}>
      <h3>⚡ Webhook: כל הזמנה חדשה נשלחת ל-Make</h3>
      <p className="sub">מדביקים כאן כתובת Custom webhook מ-Make. מכאן והלאה, כל הזמנה שתבצעו <b>בדפדפן הזה</b> תישלח אליה כ-JSON מיד אחרי התשלום.
        הכתובת נשמרת רק אצלכם בדפדפן, כך שכל תלמיד מקבל את ההזמנות שלו.</p>
      <div className="row"><input dir="ltr" placeholder="https://hook.eu1.make.com/…" value={hook} onChange={e => { setHook(e.target.value); setSaved(false); }} />
        <button onClick={save}>שמירה</button></div>
      {saved && <p className="msg ok">{hook ? <>✓ נשמר. בצעו הזמנה, או שלחו הזמנה לדוגמה ב<Link to="/tester">בודק הבקשות</Link>.</> : 'ה-Webhook הוסר.'}</p>}
      <p className="sub small">🧪 רוצים לבדוק Webhook בלי לקנות? <Link to="/tester">בודק הבקשות</Link> שולח הזמנה לדוגמה (וגם בקשות לתרחישים של מפגשים 9–10).</p>
      <p className="sub small">רוצים לתפוס גם הזמנות שנוצרו בדרכים אחרות? מושכים כל כמה דקות את <code>/orders?after_id=</code> עם המספר האחרון שראיתם.</p>
    </div>
  </>;
}
