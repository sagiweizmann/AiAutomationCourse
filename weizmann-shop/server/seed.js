// Demo data for בית ועיצוב. reset() rebuilds the DB from this, with order dates relative to "now".
export const PRODUCTS = [
  ['P-01', 'ספה פינתית', 'סלון', 6900, 2, 'ספה פינתית רחבה לסלון, ריפוד בד עמיד. במלאי באפור ובבז׳. הרכבה כלולה.'],
  ['P-02', 'ספה תלת-מושבית', 'סלון', 4800, 5, 'ספה תלת-מושבית קלאסית, ריפוד בד. במלאי באפור ובבז׳. הרכבה כלולה.'],
  ['P-03', 'כורסה', 'סלון', 2400, 0, 'כורסה נוחה לסלון או לפינת קריאה. ריפוד בד.'],
  ['P-04', 'שולחן אוכל מעץ אלון', 'פינת אוכל', 3800, 1, 'שולחן אוכל מעץ אלון מלא, ל-6–8 סועדים.'],
  ['P-05', 'כיסא אוכל', 'פינת אוכל', 450, 24, 'כיסא אוכל מעץ עם מושב מרופד.'],
  ['P-06', 'שולחן עבודה מעץ', 'משרד', 1200, 3, 'שולחן עבודה מעץ למשרד הביתי. הרכבה: 120 ₪.'],
  ['P-07', 'כיסא משרדי ארגונומי', 'משרד', 1100, 7, 'כיסא משרדי ארגונומי עם תמיכה לגב התחתון וכיוון גובה.'],
  ['P-08', 'מדף ספרים', 'סלון', 650, 12, 'מדף ספרים פתוח, 5 מדפים. הרכבה: 120 ₪.'],
  ['P-09', 'מיטה זוגית', 'חדר שינה', 3900, 4, 'מיטה זוגית מעץ, 160×200. הרכבה כלולה.'],
  ['P-10', 'ארון בגדים 3 דלתות', 'חדר שינה', 5200, 0, 'ארון בגדים 3 דלתות עם מוט תלייה ומדפים. הרכבה כלולה.'],
  ['P-11', 'מנורת רצפה', 'תאורה', 320, 0, 'מנורת רצפה מעוצבת, אור חם.'],
  ['P-12', 'מטבח מלא (בהזמנה אישית)', 'מטבחים', 38000, null, 'מטבח מלא בהזמנה אישית. פגישת תכנון חינם, ייצור 6–8 שבועות, מקדמה 30%. המחיר הוא מחיר התחלתי.'],
];

// what each product costs us (supplier price), for the profit dashboard
export const COST = { 'P-01': 3900, 'P-02': 2700, 'P-03': 1300, 'P-04': 2100, 'P-05': 210, 'P-06': 620,
  'P-07': 560, 'P-08': 300, 'P-09': 2200, 'P-10': 3000, 'P-11': 140, 'P-12': 24000 };
export const SHIP_COST = city => /אילת|eilat/i.test(city || '') ? 300 : 120; // what the carrier charges us
export const CARD_FEE = 0.015; // credit-card clearing

// fictional customers, example.com only
export const CUSTOMERS = [
  ['רונית שמש', 'ronit.shemesh@example.com', '050-1234567', 'תל אביב', 'VIP'],
  ['יוסי מזרחי', 'yossi.m@example.com', '052-7654321', 'חיפה', ''],
  ['Michael Brown', 'mike.brown@example.com', '+44 7700 900123', 'אילת', ''],
  ['דנה לוי', 'dana.levi@example.com', '054-1112233', 'ירושלים', 'מעצבת פנים'],
  ['אבי כהן', 'avi.cohen@example.com', '050-3334455', 'באר שבע', ''],
  ['מרינה פטרוב', 'marina.p@example.com', '058-5556677', 'אשדוד', ''],
  ['נועם אברהם', 'noam.a@example.com', '052-8889900', 'רמת גן', 'עסקי'],
  ['שירה דוד', 'shira.david@example.com', '050-6667788', 'הרצליה', ''],
  ['עומר גולן', 'omer.golan@example.com', '053-2223344', 'פתח תקווה', ''],
  ['ליאת ברק', 'liat.barak@example.com', '054-9990011', 'רעננה', 'VIP'],
  ['חאלד מנסור', 'khaled.m@example.com', '052-4445566', 'נצרת', ''],
  ['טל רוזן', 'tal.rosen@example.com', '050-7778899', 'מודיעין', ''],
  ['אורית פרץ', 'orit.peretz@example.com', '058-1231231', 'נתניה', 'מעצבת פנים'],
  ['גיא שלום', 'guy.shalom@example.com', '053-4564564', 'כפר סבא', ''],
  ['מאיה אלון', 'maya.alon@example.com', '054-7897897', 'חולון', ''],
  ['איתי בן דוד', 'itay.bd@example.com', '052-3213213', 'ראשון לציון', 'עסקי'],
];

export function shipping(subtotal, city) {
  if (/אילת|eilat/i.test(city || '')) return 350;
  return subtotal > 5000 ? 0 : 149;
}

// deterministic random so every reset looks the same
function rng(seed) { return () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648; }

export function seedOrders(now = Date.now()) {
  const r = rng(42), pick = a => a[Math.floor(r() * a.length)];
  const weighted = ['P-05', 'P-05', 'P-05', 'P-08', 'P-08', 'P-07', 'P-07', 'P-06', 'P-11', 'P-02', 'P-09', 'P-04', 'P-01', 'P-03', 'P-10', 'P-12'];
  const P = Object.fromEntries(PRODUCTS.map(p => [p[0], p]));
  const out = [];
  for (let i = 0; i < 78; i++) {
    const daysAgo = Math.floor(Math.pow(r(), 1.3) * 45);            // more orders recently
    const t = new Date(now - daysAgo * 864e5);
    t.setUTCHours(6 + Math.floor(r() * 15), Math.floor(r() * 60), 0, 0);
    if (t.getTime() > now) t.setTime(now - Math.floor(r() * 10 * 3600e3));
    const c = pick(CUSTOMERS);
    const items = [];
    for (let n = 1 + (r() < .3 ? 1 : 0); n > 0; n--) {
      const p = P[pick(weighted)];
      if (items.some(x => x.product_id === p[0])) continue;
      const qty = p[0] === 'P-05' ? 2 + Math.floor(r() * 5) : 1;
      items.push({ product_id: p[0], title: p[1], price: p[3], qty });
    }
    const subtotal = items.reduce((s, x) => s + x.price * x.qty, 0);
    const status = r() < .05 ? 'cancelled' : daysAgo > 9 ? 'delivered' : daysAgo > 2 ? (r() < .5 ? 'shipped' : 'delivered') : 'paid';
    out.push({ c, items, subtotal, shipping: shipping(subtotal, c[3]), status, created_at: t.toISOString() });
  }
  return out.sort((a, b) => a.created_at.localeCompare(b.created_at));
}
