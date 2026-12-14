// Builds site/session13/example.pptx: the sample final presentation as an editable PowerPoint.
// Same content as example() in tools/session13.py. Keep the two in sync.
// Run: NODE_PATH=<dir with node_modules/pptxgenjs> node tools/session13_pptx.js
const path = require('path');
const pptxgen = require('pptxgenjs');

const ROOT = path.join(__dirname, '..');
const IMG = f => path.join(ROOT, 'site/assets/s12', f);
const OUT = path.join(ROOT, 'site/session13/example.pptx');

const COL = { dark: '1F2A44', teal: '0E8C7F', sand: 'F3EFE7', amber: 'E8A33D', text: '1F2A44', muted: '5B6475', white: 'FFFFFF', tint: 'E6F4F2', warn: 'FDF1DC' };
const FONT = 'Arial';
const W = 13.333, H = 7.5, M = 0.6;

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE';
pres.rtlMode = true;
pres.title = 'מצגת לדוגמה · פרויקט גמר';
pres.theme = { headFontFace: FONT, bodyFontFace: FONT };

// run arrays: pptxgenjs takes paragraph rtl/align from each run, not from the box
const R = (runs, align = 'right') => runs.map(r => ({ text: r.text, options: { rtlMode: true, lang: 'he-IL', align, ...r.options } }));
const he = o => ({ fontFace: FONT, rtlMode: true, lang: 'he-IL', align: 'right', isTextBox: true, ...o });

pres.defineSlideMaster({
  title: 'DARK',
  background: { color: COL.dark },
  objects: [],
});
pres.defineSlideMaster({
  title: 'CONTENT',
  background: { color: COL.white },
  objects: [],
  slideNumber: { x: M, y: H - 0.5, w: 0.6, h: 0.3, fontFace: FONT, fontSize: 11, color: COL.muted },
});

function content(kicker, title, notes) {
  const s = pres.addSlide({ masterName: 'CONTENT' });
  // plain RTL text boxes: pptxgenjs drops rtl="1" on placeholders
  s.addText(kicker, he({ x: M, y: 0.35, w: W - 2 * M, h: 0.4, fontSize: 14, color: COL.teal, bold: true }));
  s.addText(title, he({ x: M, y: 0.75, w: W - 2 * M, h: 0.9, fontSize: 36, color: COL.text, bold: true }));
  s.addNotes(notes);
  return s;
}
function card(s, x, y, w, h, head, body, fill = COL.sand, headSize = 20) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, fill: { color: fill }, line: { color: fill }, rectRadius: 0.12 });
  s.addText(R([
    { text: head, options: { bold: true, fontSize: headSize, color: COL.text, breakLine: true, paraSpaceAfter: 6 } },
    { text: body, options: { fontSize: 15, color: COL.muted } },
  ]), he({ x: x + 0.15, y: y + 0.1, w: w - 0.3, h: h - 0.2, valign: 'top' }));
}
function tip(s, y, head, body, fill = COL.tint) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: M, y, w: W - 2 * M, h: 0.8, fill: { color: fill }, line: { color: fill }, rectRadius: 0.1 });
  s.addText(R([{ text: head + ': ', options: { bold: true } }, { text: body }]), he({ x: M + 0.2, y, w: W - 2 * M - 0.4, h: 0.8, fontSize: 15, color: COL.text, valign: 'middle' }));
}
function image(s, file, x, y, w, ratio, caption) {
  const h = w * ratio;
  s.addImage({ path: IMG(file), x, y, w, h, altText: caption, shadow: { type: 'outer', color: '000000', opacity: 0.18, blur: 6, offset: 2, angle: 90 } });
  s.addText(caption, he({ x, y: y + h + 0.08, w, h: 0.35, fontSize: 11, color: COL.muted, align: 'center' }));
}
function list(s, x, y, w, h, lines) {
  s.addText(R(lines.map((t, i) => ({ text: t, options: { breakLine: i < lines.length - 1, paraSpaceAfter: 8 } }))),
    he({ x, y, w, h, fontSize: 16, color: COL.text, valign: 'top' }));
}
function table(s, y, head, rows, colW) {
  // columns reversed so the first column sits on the right (pptxgenjs has no RTL tables)
  const cell = o => t => ({ text: t, options: { rtlMode: true, lang: 'he-IL', align: 'right', ...o } });
  const hdr = head.map(cell({ bold: true, color: COL.white, fill: { color: COL.teal } })).reverse();
  s.addTable([hdr, ...rows.map(r => r.map(cell({})).reverse())], {
    x: M, y, w: W - 2 * M, colW: [...colW].reverse(), fontFace: FONT, fontSize: 14, color: COL.text, align: 'right', rtlMode: true,
    border: { type: 'solid', pt: 0.75, color: 'D9D4CA' }, fill: { color: COL.white }, margin: 0.08, rowH: 0.5, valign: 'middle',
  });
}
function hero(kicker, title, sub, chips, notes) {
  const s = pres.addSlide({ masterName: 'DARK' });
  s.addText(kicker, he({ x: M, y: 1.4, w: W - 2 * M, h: 0.5, fontSize: 18, color: COL.amber, bold: true }));
  s.addText(title, he({ x: M, y: 1.95, w: W - 2 * M, h: 1.2, fontSize: 48, color: COL.white, bold: true }));
  s.addText(sub, he({ x: M + 2, y: 3.25, w: W - 2 * M - 2, h: 1.5, fontSize: 20, color: 'D5DBE6', valign: 'top' }));
  // chips laid out right to left
  let x = W - M;
  for (const c of chips) {
    const w = 0.35 + c.length * 0.13;
    x -= w;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 5.2, w, h: 0.5, fill: { color: '2E3D5E' }, line: { color: '2E3D5E' }, rectRadius: 0.25 });
    s.addText(c, he({ x, y: 5.2, w, h: 0.5, fontSize: 14, color: COL.white, align: 'center', valign: 'middle', margin: 0 }));
    x -= 0.2;
  }
  s.addNotes(notes);
}

// ---------- 1. opening
hero('פרויקט גמר · מצגת לדוגמה', 'החזרת לקוחות רדומים',
  'מערכת של 4 תרחישים: מוצאת כל שבוע לקוחות טובים שהפסיקו לקנות בחנות "בית ועיצוב", כותבת לכל אחד הודעה אישית, שולחת אחרי אישור, ובודקת מי חזר.',
  ['🛋️ בית ועיצוב', '⚙️ Make', '🤖 AI', '📱 טלגרם', '✉️ Gmail', '📊 Sheets'],
  'זו מצגת לדוגמה, לא תבנית חובה. 12 שקופיות, 7 דקות. משפט פתיחה אחד, ישר לבעיה.\nאת התוכן מחליפים בפרויקט שלכם: השם, החץ, 3–4 התרחישים, צילומי המסך והבדיקות.');

// ---------- 2. problem
{
  const s = content('1 · הבעיה', 'לקוחות טובים נעלמים, ואף אחד לא שם לב', 'מספר אחד בכל כרטיס. לא מסבירים את החנות, הוועדה מכירה.');
  const cw = (W - 2 * M - 0.6) / 3;
  [['23', 'לקוחות בחנות, וכל אחד קנה כבר כמה פעמים'], ['12,697 ₪', 'הקנתה דנה לוי ב-4 הזמנות. ואז הפסיקה'], ['20 דק׳', 'בשבוע לעבור ידנית על הלקוחות. בפועל: אף פעם לא קורה']]
    .forEach(([n, t], i) => {
      const x = W - M - (i + 1) * cw - i * 0.3;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 2.1, w: cw, h: 3.6, fill: { color: COL.sand }, line: { color: COL.sand }, rectRadius: 0.15 });
      s.addText(n, he({ x, y: 2.5, w: cw, h: 1.3, fontSize: 54, bold: true, color: COL.teal, align: 'center' }));
      s.addText(t, he({ x: x + 0.3, y: 3.9, w: cw - 0.6, h: 1.4, fontSize: 18, color: COL.text, align: 'center', valign: 'top' }));
    });
}

// ---------- 3. one arrow
{
  const s = content('2 · הפתרון', 'הפתרון בחץ אחד', 'חצי דקה. מדגישים את האדם באמצע: זו החלטה מכוונת, לא חוסר.');
  const steps = [['📅', 'כל יום ראשון', 'תזמון'], ['🔍', 'לא קנו 14 יום', 'Filter'], ['🤖', 'AI כותב הודעה', 'אישית, עם מוצר מהמלאי'], ['📱', 'טיוטה בטלגרם', 'בעל העסק מאשר']];
  const bw = 2.5, gap = 0.75, total = steps.length * bw + (steps.length - 1) * gap;
  let x = (W + total) / 2;
  steps.forEach(([i, b, sub], k) => {
    x -= bw;
    const fill = k === 1 || k === 2 ? COL.tint : COL.sand;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 2.3, w: bw, h: 2.2, fill: { color: fill }, line: { color: fill }, rectRadius: 0.15 });
    s.addText(i, he({ x, y: 2.45, w: bw, h: 0.7, fontSize: 32, align: 'center' }));
    s.addText(b, he({ x, y: 3.15, w: bw, h: 0.55, fontSize: 18, bold: true, color: COL.text, align: 'center' }));
    s.addText(sub, he({ x: x + 0.1, y: 3.7, w: bw - 0.2, h: 0.6, fontSize: 14, color: COL.muted, align: 'center', valign: 'top' }));
    if (k < steps.length - 1) s.addText('←', he({ x: x - gap, y: 3.0, w: gap, h: 0.7, fontSize: 30, color: COL.teal, align: 'center', bold: true }));
    x -= gap;
  });
  tip(s, 5.2, '🙋 אדם באמצע', 'ה-AI לא שולח ללקוח. בעל העסק רואה כל טיוטה, ומחליט אם לשלוח.');
}

// ---------- 4. four scenarios
{
  const s = content('2 · המערכת', 'ארבעה תרחישים, מערכת אחת', 'שקופית המפתח: הוועדה רואה שיש מערכת ולא תרחיש בודד. משפט אחד על כל שורה.');
  table(s, 1.85, ['#', 'תרחיש', 'מתי רץ', 'מה הוא עושה'], [
    ['1', '🔍 איתור וטיוטה', 'כל יום ראשון', 'מוצא לקוחות רדומים, AI כותב טיוטה, שולח לטלגרם'],
    ['2', '✅ אישור ושליחה', 'לחיצה על "שלח" בטלגרם', 'שולח ללקוח מייל ב-Gmail ורושם שורה ב-Sheets'],
    ['3', '🔁 מי חזר', 'כל יום', 'בודק ב-API של החנות אם מי שקיבל הודעה הזמין, ומסמן בגיליון'],
    ['4', '📊 דוח שבועי', 'כל חמישי', 'כמה נשלחו, כמה חזרו, כמה הכנסה. הודעה אחת בטלגרם'],
  ], [0.6, 2.6, 2.7, 6.2]);
  tip(s, 5.3, 'איך הם מתחברים', 'הגיליון ב-Sheets הוא הזיכרון המשותף: תרחיש 2 כותב אליו, תרחישים 3 ו-4 קוראים ממנו.');
}

// ---------- 5. scenario 1
{
  const s = content('3 · תרחיש 1', 'תרחיש 1: שישה מודולים ופילטר', 'משפט על כל מודול, מה הוא עושה. לא נכנסים להגדרות.');
  image(s, 'wb-canvas.jpg', M, 1.9, 6.6, 500 / 800, 'התרחיש ב-Make (מחליפים בצילום מסך שלכם)');
  list(s, 7.6, 2.0, W - M - 7.6, 4.5, ['1. כל הלקוחות מה-API של החנות', '2. לקוח אחד בכל פעם', '🔍 Filter: לפחות הזמנה אחת, ולא קנה 14 יום', '3. ההזמנות של הלקוח', '4. הקטלוג (מה במלאי)', '5. AI כותב הודעה אישית', '6. טיוטה לבעל העסק בטלגרם']);
}

// ---------- 6. the AI
{
  const s = content('3 · ה-AI', 'מה ה-AI עושה, ומה אסור לו', 'הכלל "אסור להמציא" הוא מה שהוועדה תשאל עליו. מראים שהוא בפרומפט.');
  image(s, 'wb-ai-output.jpg', M, 1.9, 6.6, 500 / 800, 'הפלט של ה-AI בריצה האמיתית');
  const x = 7.6, w = W - M - x;
  card(s, x, 1.9, w, 1.25, '📥 מקבל', 'שם, מה קנה, והקטלוג עם המלאי');
  card(s, x, 3.3, w, 1.25, '✍️ כותב', 'עד 4 שורות, בשם הפרטי, מוצר אחד שמשלים את מה שקנה');
  card(s, x, 4.7, w, 1.25, '🚫 אסור', 'להמציא הנחות, מוצרים או מחירים', COL.warn);
}

// ---------- 7. scenarios 2-4
{
  const s = content('3 · תרחישים 2–4', 'מה קורה אחרי הטיוטה', 'דקה על שלושתם יחד. בדמו מראים את 1 ו-2, ואת 4 רק כתמונה.');
  const cw = (W - 2 * M - 0.6) / 3;
  [['✅ 2 · אישור ושליחה', ['כפתור "שלח" בטלגרם', 'Gmail שולח ללקוח', 'שורה ב-Sheets: מי, מתי, איזה מוצר']],
   ['🔁 3 · מי חזר', ['כל יום', 'לכל שורה בגיליון: הזמנה חדשה ב-API מאז ההודעה?', 'מסמן "חזר" וסכום']],
   ['📊 4 · דוח שבועי', ['כל חמישי', 'סופר מהגיליון', '"נשלחו 6, חזרו 2, 3,180 ₪" בטלגרם']]]
    .forEach(([head, steps], i) => {
      const x = W - M - (i + 1) * cw - i * 0.3;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.9, w: cw, h: 4.4, fill: { color: COL.sand }, line: { color: COL.sand }, rectRadius: 0.15 });
      s.addText(head, he({ x: x + 0.2, y: 2.05, w: cw - 0.4, h: 0.6, fontSize: 20, bold: true, color: COL.text }));
      steps.forEach((t, k) => {
        const y = 2.8 + k * 1.15;
        s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.2, y, w: cw - 0.4, h: 0.8, fill: { color: COL.white }, line: { color: 'D9D4CA' }, rectRadius: 0.08 });
        s.addText(t, he({ x: x + 0.3, y, w: cw - 0.6, h: 0.8, fontSize: 14, color: COL.text, valign: 'middle', align: 'center' }));
        if (k < steps.length - 1) s.addText('↓', he({ x, y: y + 0.78, w: cw, h: 0.4, fontSize: 18, color: COL.teal, align: 'center', bold: true, margin: 0 }));
      });
    });
}

// ---------- 8. live demo
{
  const s = content('4 · דמו חי', 'דמו חי', '2–3 דקות. טלגרם פתוח מראש בחלון השני. אם הדמו נתקע מעל 30 שניות: עוברים לסרטון, בלי להתנצל.');
  image(s, 'wb-run.jpg', M, 1.9, 6.6, 500 / 800, 'אחרי הריצה: 23 נכנסו, 2 עברו');
  const x = 7.6, w = W - M - x;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.9, w, h: 4.2, fill: { color: COL.sand }, line: { color: COL.sand }, rectRadius: 0.15 });
  s.addText('🎬 מה עושים עכשיו', he({ x: x + 0.2, y: 2.05, w: w - 0.4, h: 0.5, fontSize: 20, bold: true, color: COL.text }));
  list(s, x + 0.2, 2.65, w - 0.4, 3.3, ['1. תרחיש 1 ב-Make: Run once', '2. מראים את הפילטר: 21 לקוחות לא עברו', '3. טלגרם: 2 טיוטות הגיעו', '4. לוחצים "שלח" ← המייל יוצא, שורה בגיליון', '🎥 אם משהו נופל: סרטון גיבוי']);
}

// ---------- 9. result
{
  const s = content('4 · התוצאה', 'מה הגיע לבעל העסק', 'לא מסתירים את חאלד. זה הרגע הכי חזק בהצגה: מראה שבדקתם ושאתם מבינים איפה המערכת יכולה לטעות.');
  image(s, 'wb-telegram.png', M + 0.4, 1.85, 4.4, 400 / 452, 'שתי טיוטות, אחת לכל לקוח רדום');
  const x = 6.0, w = W - M - x;
  card(s, x, 2.0, w, 1.7, '✅ דנה', 'הודעה מצוינת: מזכירה את המיטה שקנתה, ומציעה שידת לילה שמתאימה לה ב-590 ₪.', COL.tint);
  card(s, x, 3.95, w, 2.0, '⚠️ חאלד', 'ה-AI הציע "מנורת לילה ב-20 ₪". המוצר באמת בקטלוג, אבל זה מוצר בדיקה. כאן בדיוק עוזרים האדם באמצע והבדיקות.', COL.warn);
}

// ---------- 10. tests
{
  const s = content('5 · בדיקות', '5 בדיקות: מה נשבר ומה תיקנתי', 'שורה 4 היא הנקודה: מראים בדיקה שנכשלה ואיך תוקנה. זה שווה יותר מ-5 ירוקים.');
  table(s, 1.85, ['#', 'הקלט', 'מה קרה', 'תוצאה'], [
    ['1', 'לקוח רגיל שלא קנה 21 יום', 'טיוטה אישית עם מוצר מתאים', '✅'],
    ['2', 'לקוח שקנה אתמול', 'לא עבר את הפילטר', '✅'],
    ['3', 'לחיצה על "דלג" בטלגרם', 'לא נשלח מייל, לא נרשמה שורה', '✅'],
    ['4', 'מוצר בדיקה זול בקטלוג', 'ה-AI המליץ עליו ← הוספתי Filter: מחיר מעל 100 ₪', '🔧 תוקן'],
    ['5', 'ה-API של החנות לא עונה', 'Error handler ← הודעה "⚠️ הרשימה לא נטענה"', '✅'],
  ], [0.6, 3.6, 6.4, 1.5]);
}

// ---------- 11. value and cost
{
  const s = content('6 · ערך ועלות', 'כמה זה שווה, וכמה זה עולה', 'מספרים, לא סופרלטיבים. ה-ROI בשורה אחת.');
  const cw = (W - 2 * M - 0.6) / 3;
  [['⏱️ זמן', '0 דק׳', '20 דקות בשבוע ← 0. בעל העסק רק קורא ומאשר'],
   ['💸 עלות', '10.6', 'קרדיטים לריצה. ריצה בשבוע = כ-45 קרדיטים בחודש, בתוך החבילה החינמית'],
   ['📈 מדד', '1 מ-10', 'אם לקוח אחד מתוך 10 חוזר, ההזמנה הממוצעת שלו מכסה שנה של מנוי']]
    .forEach(([head, n, t], i) => {
      const x = W - M - (i + 1) * cw - i * 0.3;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.9, w: cw, h: 4.2, fill: { color: COL.sand }, line: { color: COL.sand }, rectRadius: 0.15 });
      s.addText(head, he({ x: x + 0.25, y: 2.05, w: cw - 0.5, h: 0.5, fontSize: 18, bold: true, color: COL.muted }));
      s.addText(n, he({ x, y: 2.6, w: cw, h: 1.2, fontSize: 48, bold: true, color: COL.teal, align: 'center' }));
      s.addText(t, he({ x: x + 0.3, y: 3.9, w: cw - 0.6, h: 2.0, fontSize: 16, color: COL.text, align: 'center', valign: 'top' }));
    });
}

// ---------- 12. next + questions
hero('פרויקט גמר · מצגת לדוגמה', 'מה הלאה, ושאלות',
  'הצעד הבא: כשבעל העסק מאשר 80% מהטיוטות בלי שינוי, מוותרים על האישור. הדוח השבועי כבר מודד כמה חזרו.',
  ['❓ שאלות'],
  'מסיימים בצעד הבא אחד, ועוברים לשאלות. שאלות צפויות: מה אם ה-AI טועה? כמה זה עולה? למה 14 יום?');

pres.writeFile({ fileName: OUT }).then(f => console.log('wrote', f));
