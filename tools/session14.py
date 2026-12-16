# Builds site/session14/slides.html (short deck) with the session 13 deck helpers.
# Session 14 = one simple scenario: a local HTML form (site/session14/form.html, hand-written) -> Make Webhook -> Telegram.
# site/session14/index.html (download + steps) is hand-written.
# Run: python3 tools/session14.py
import os
HERE = os.path.dirname(os.path.abspath(__file__))
_s13 = open(os.path.join(HERE, 'session13.py'), encoding='utf-8').read()
exec(_s13[:_s13.index('# ================================================================== EXAMPLE')])  # helpers + REQS/TALK
OUT = os.path.join(ROOT, 'session14')
os.makedirs(OUT, exist_ok=True)

def src(img): return f'../assets/s14/{img if "." in img else img + ".jpg"}'
def shot(img, cap, mh=400):  # screenshot if it exists, else a dashed placeholder (Make shots are added after the real build)
    if os.path.exists(os.path.join(ROOT, 'assets', 's14', img if '.' in img else img + '.jpg')): return fig(img, cap, mh)
    return f'<div class="card" style="border:2px dashed var(--line);display:grid;place-items:center;min-height:200px;text-align:center"><b>📸 {cap}</b><span class="muted">מראים במסך של Make</span></div>'

FLOW = '''    <div class="flowc">
      <div><i>📝</i><b>דף HTML במחשב</b><span>ממלאים פרטים</span></div><div class="ar">⟵</div>
      <div class="mid"><i>🪝</i><b>Webhook</b><span>Make מקבל</span></div><div class="ar">⟵</div>
      <div class="mid"><i>🔍</i><b>Filter</b><span>יש שם וטלפון?</span></div><div class="ar">⟵</div>
      <div><i>📱</i><b>טלגרם</b><span>הודעה לבעל העסק</span></div>
    </div>'''

B = []
B.append(hero(1, 'פתיחה', 'מפגש 14 מתוך 15', 'טופס משלכם ← Make',
    'דף HTML פשוט במחשב שלכם, ממלאים פרטים, ו-Make מקבל אותם ב-Webhook ושולח הודעה. תרחיש אחד, קצר, שעובד.',
    ['📝 HTML', '🪝 Webhook', '📱 טלגרם', '🧪 בדיקות'],
    'מפגש קצר בהרצאה וארוך בעבודה. המטרה: כל אחד יוצא עם טופס של העסק שלו שמגיע ל-Make.', 1, logos=True))
B.append(slide(1, 'מה נשיג היום', 'על המפגש', 'בסוף המפגש יהיו לכם…', goals(
    ('📝', 'דף HTML של עסק לבחירתכם, שנפתח מהמחשב'),
    ('🪝', 'Webhook ב-Make שמקבל את הפרטים'),
    ('📱', 'הודעה בטלגרם על כל פנייה'),
    ('🧪', '3 בדיקות: תקין, חסר, שגוי')),
    'ארבע מטרות, לא יותר.'))
B.append(slide(1, 'מה בונים', 'התרחיש', 'מה בונים: חץ אחד', FLOW
    + tip('למה זה שימושי', 'כל עסק צריך טופס: הצעת מחיר, תור, הרשמה, פנייה. מכאן ממשיכים לכל דבר: Sheets, CRM, AI.'),
    'מראים את החץ. הדגש: הדף רץ מהמחשב, בלי אתר ובלי שרת.'))
B.append(slide(1, 'הדף', 'הטופס', 'הדף: קובץ אחד, נפתח בדאבל קליק', '''    <div class="grid2" style="align-items:center">''' + fig('form', 'form.html פתוח בדפדפן', 380) + '''<div>''' + cards(
    ('⬇️ מורידים', 'מפגש 14 ← form.html. שומרים במחשב'),
    ('✏️ משנים', 'שם העסק, הכותרת והשדות. כל עסק שתבחרו'),
    ('🔗 מחברים', 'מדביקים את כתובת ה-Webhook בשורה אחת בקוד'), cols=1) + '</div></div>',
    'פותחים את הקובץ בעורך (VS Code או אפילו TextEdit/Notepad) ומראים איפה WEBHOOK ו-BUSINESS.'))
B.append(slide(1, 'השם של כל שדה', 'הטופס', 'name="..." הוא מה ש-Make יראה', table(['בטופס', 'ב-Make'], [
    ['<code>name="name"</code>', '<b>name</b>: דנה לוי'],
    ['<code>name="phone"</code>', '<b>phone</b>: 050-1234567'],
    ['<code>name="topic"</code>', '<b>topic</b>: הצעת מחיר'],
    ['(נוסף אוטומטית)', '<b>business</b>, <b>submitted_at</b>']])
    + tip('רוצים שדה חדש?', 'מעתיקים שדה קיים, משנים את ה-name, שולחים שוב, וב-Make לוחצים Redetermine data structure.'),
    'זה הקשר היחיד בין HTML ל-Make. שם באנגלית, בלי רווחים.'))

B.append(divider(2, 'בלוק 2 · בונים', 'בונים ב-Make', 'ארבעה צעדים, ואז בודקים.', 'בונים יחד, צעד אחרי צעד, על המסך.'))
B.append(slide(2, '4 צעדים', 'ב-Make', 'ארבעה צעדים', table(['#', 'מה עושים', 'איך'], [
    ['1', '🪝 Webhook', 'Webhooks ← Custom webhook ← Add ← Copy address'],
    ['2', '📨 שליחה ראשונה', 'מדביקים בטופס, Run once ב-Make, ממלאים ושולחים. Make לומד את השדות'],
    ['3', '📱 טלגרם', 'Telegram Bot ← Send a Text Message, ממפים את השדות לטקסט'],
    ['4', '🔍 Filter', 'בין ה-Webhook לטלגרם: name ו-phone קיימים']])
    + fig('canvas', 'התרחיש ב-Make: Webhook ← Filter ← טלגרם', 200),
    'צעד 2 הוא המקום שבו כולם נתקעים: חייבים ללחוץ Run once לפני ששולחים, אחרת Make לא לומד את המבנה.', 3))
B.append(slide(2, 'Make לומד', 'ב-Make', 'שליחה ראשונה: Make לומד את השדות', '''    <div class="grid2" style="align-items:center">''' + fig('thanks', 'בדפדפן: הטופס נשלח', 200) + fig('detected', 'ב-Make: 8 שדות זוהו, מוכנים למיפוי', 380) + '</div>',
    'זה הרגע של ה"וואו": ממלאים בדפדפן, ו-Make מציג את השמות מה-name של כל שדה. (הכתובת מטושטשת: כל אחד מקבל כתובת משלו.)'))
B.append(slide(2, 'ההודעה', 'ב-Make', 'ההודעה: גוררים בועות לטקסט', '''    <div class="grid2" style="align-items:center">''' + fig('mapping', 'מודול הטלגרם: כל שורה עם בועה מה-Webhook', 360) + fig('output', 'בריצה: ההודעה שנשלחה לטלגרם (1 קרדיט)', 360) + '</div>',
    'גוררים את הבועות, לא מקלידים. אפשר גם להקליד {{1.name}} והוא הופך לבועה. Chat ID מטושטש: כל אחד שם את שלו.'))
B.append(brk(1, 'בנינו!', 'אחרי ההפסקה: בודקים, ומחברים לפרויקט שלכם.', 'לפני ההפסקה: כל אחד שלח לפחות פנייה אחת שהגיעה לטלגרם.'))

B.append(divider(3, 'בלוק 3 · בודקים', 'בודקים ומפעילים', 'שלוש בדיקות, Error handler, ו-ON.', 'קצר. כל בדיקה = שליחה אחת מהטופס.'))
B.append(slide(3, '3 בדיקות', 'בדיקות', 'שלוש בדיקות', table(['#', 'שולחים', 'מה צריך לקרות'], [
    ['1', 'כל הפרטים תקינים', '✅ הודעה בטלגרם'],
    ['2', 'בלי טלפון (מוחקים את required בקוד)', '🛑 ה-Filter עוצר, אין הודעה'],
    ['3', 'אימייל שגוי: dana@', '⚠️ הדף עצמו לא שולח ומציג שגיאה']])
    + tip('🛡️ Error handler', 'קליק ימני על מודול הטלגרם ← Add error handler ← Ignore. תקלה בטלגרם לא תעצור את התרחיש.'),
    'בדיקה 2 מראה ששתי שכבות הגנה: הדף וה-Filter. אף פעם לא סומכים רק על הדף.'))
B.append(slide(3, 'בדיקה 2 בפועל', 'בדיקות', 'בדיקה 2 בפועל: ה-Filter עצר', '''    <div class="grid2" style="align-items:center">''' + fig('filter', 'ה-Filter: name ו-phone קיימים (Exists)', 360) + '<div>' + fig('canvas', 'בדיקה 1: עבר (1), ההודעה נשלחה', 160) + fig('stopped', 'בדיקה 2: בלי טלפון, 0 עברו, טלגרם לא רץ', 160) + '</div></div>',
    'שדה ריק נחשב "לא קיים", אז Exists עוצר גם שדה ששלחו ריק.'))
B.append(slide(3, 'הפעלה', 'הפעלה', 'מפעילים ובודקים ב-History', cards(
    ('🟢 ON', 'מתג ההפעלה למטה. Webhook רץ מיד כשמגיעה פנייה'),
    ('📜 History', 'כל ריצה נרשמת. לוחצים ורואים מה נכנס ומה יצא'),
    ('💳 קרדיטים', 'כ-2–3 לפנייה. 100 פניות בחודש = בערך 300')),
    'מראים ריצה ב-History, ואת הבועה עם המספר מעל כל מודול.'))

B.append(divider(4, 'בלוק 4 · שלכם', 'הטופס של העסק שלכם', 'עסק לבחירה, טופס משלכם, ואז ממשיכים בפרויקט.', 'רוב הזמן כאן. עוברים בין התלמידים.'))
B.append(slide(4, 'התרגיל', 'עבודה', 'התרגיל: טופס לעסק לבחירתכם', cards(
    ('💇 מספרה', 'שם, טלפון, שירות, תאריך מבוקש'),
    ('🍽️ מסעדה', 'שם, טלפון, מספר סועדים, שעה'),
    ('🏋️ סטודיו', 'שם, טלפון, שיעור, רמה'))
    + tip('מה מגישים', 'צילום מסך של הדף שלכם + ההודעה שהגיעה לטלגרם. מי שסיים: מחבר את הטופס לפרויקט הגמר.'),
    'נותנים 40 דקות. מי שמהיר: מוסיף Google Sheets אחרי הטלגרם.', 40))
B.append(slide(4, 'עד מפגש 15', 'סיכום', 'מה מביאים למפגש 15', goals(
    ('⚙️', 'הפרויקט רץ מקצה לקצה, ומופעל (ON)'),
    ('🧪', '5 בדיקות מתועדות'),
    ('🎤', 'מצגת של 7 דקות + דמו חי'),
    ('🎥', 'סרטון גיבוי של הדמו')),
    'מזכירים את המצגת לדוגמה במפגש 13 (יש גם PowerPoint להורדה).'))

build('slides.html', 'מפגש 14 · טופס משלכם ל-Make',
      {0: 'הפסקה', 1: 'בלוק 1 · מה בונים', 2: 'בלוק 2 · בונים', 3: 'בלוק 3 · בודקים', 4: 'בלוק 4 · שלכם'}, 's14', '\n'.join(B))
