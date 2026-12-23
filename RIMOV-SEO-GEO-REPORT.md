# RIMOV: דוח SEO, GEO ו-AEO

22 בדצמבר 2026. האתר: https://rimov-technologies.com. הגרסה בפרודקשן: commit `932cc8f` ב-`main`. הגרסה הקודמת, לשחזור: `2addbc1`.

## עדכון 23 בדצמבר 2026: חיפושים בעברית

סעיפים 1 עד 10 למטה מתארים את הגרסה של 22 בדצמבר. מה השתנה מאז:

- השם "רימוב טכנולוגיות" הוא עכשיו השם הראשי בנתונים המובנים, ב-`og:site_name`, בכותרות העמודים ובטקסט הגלוי של דף הבית. קודם דף הבית הציג רק את השם באנגלית.
- שני עמודי שירות חדשים: `/services/online-store` (בניית חנות אינטרנטית) ו-`/services/booking-systems` (מערכת לקביעת תורים). הביטויים נבחרו לפי ההשלמה האוטומטית של גוגל בישראל, בלי נתוני נפח.
- שלוש שאלות על החברה נוספו ל-FAQ בדף הבית ולנתונים המובנים.
- `llms-full.txt` נבנה אוטומטית מתוכן האתר בכל בנייה. הבנייה נעצרת אם עמוד תוכן חסר ב-`llms.txt`.
- `Applebot-Extended` נוסף ל-`robots.txt`. במפת האתר 20 כתובות.

## סיכום

- **סיבת ה-noindex בעמודי הפרויקטים נמצאה ותוקנה.** `robots.txt` חסם את `/app`, ועמודי הפרויקטים קראו את הנתונים שלהם מ-`/app/api/site/work`. גוגל לא קיבל נתונים, ולכן האתר הציג לו "העמוד לא קיים" והוסיף noindex. שחזרנו את זה באתר החי לפני התיקון.
- כל עמוד ציבורי נשלח עכשיו כ-HTML מלא, עם כותרת, תיאור, canonical ונתונים מובנים משלו.
- נוספו 11 עמודי תוכן: אודות, שישה שירותים, ארבעה מדריכים. בנוסף יש עמוד שמרכז את המדריכים.
- 18 כתובות פתוחות לאינדוקס ומופיעות במפת האתר. `/websites`, `/ecommerce` ו-`/work` עדיין בבנייה ונשארו סגורות.
- האינדוקס עצמו תלוי בגוגל. צריך להגיש את הכתובות ב-Search Console (סעיף 9).

## 1. תקלות שנמצאו

| תקלה | השפעה |
|---|---|
| `Disallow: /app` חסם את הנתונים של עמודי הפרויקטים | `/work/yoska-klain` ו-`/work/eshkar` קיבלו noindex בעיבוד של גוגל, למרות שהם במפת האתר |
| עמודים בבנייה נשלחו עם HTML שתיאר תוכן שלא היה בהם, וה-noindex נוסף רק ב-JavaScript | סתירה בין ה-HTML לבין העמוד המוצג |
| 404, `/demo` וכתובות `/work/*` לא מוכרות קיבלו את הכותרת וה-canonical של דף הבית | אותות כפולים ושגויים |
| `favicon.ico`, אייקונים, manifest ו-apple-touch-icon החזירו 404. היה רק SVG, שלא מופיע ברשימת הפורמטים של גוגל ל-favicon | סיכוי נמוך להצגת הלוגו בתוצאות |
| הנתונים המובנים היו מסוג עסק מקומי בלי כתובת, בלי לוגו ובלי קישורים לרשתות | זיהוי חלש של המותג |
| קישור הקרדיט בתחתית כל עמוד הוביל לדומיין שמחזיר 404 | קישור שבור בכל האתר |
| `lastmod` במפת האתר היה תאריך הבנייה, גם כשהתוכן לא השתנה | תאריך לא אמין |
| לא היו עמודים לשירותים, רק סקציות בדף הבית | אין עמוד שעונה על חיפוש של שירות מסוים |
| כל כניסה ראשונה נרשמה כשתי צפיות בעמוד | נתוני הצפיות עד היום גבוהים מהמציאות |
| כניסות מ-Gemini נספרו כגוגל, ומשאר כלי ה-AI כ"אתר מפנה" | אי אפשר היה לראות תנועה מ-AI |

## 2. תיקונים

1. **HTML מלא לכל עמוד.** הבנייה מריצה את אותם רכיבי React וכותבת קובץ לכל כתובת. אין גרסה נפרדת לבוטים.
2. **פרויקטים:** צילום של נתוני הפרויקטים נשמר בזמן הבנייה. העמוד לא הופך ל-404 כשהממשק לא זמין. כתובת הנתונים הציבוריים נפתחה ב-`robots.txt`; שאר `/app` נשאר חסום.
3. **noindex** יש רק לעמודים בבנייה, ל-404, לדמו ולמערכת הניהול.
4. **מטא-דאטה:** כותרת ותיאור ייחודיים, H1 אחד, Open Graph, Twitter ו-16 תמונות שיתוף עם הלוגו הקיים. הבנייה נעצרת אם יש כפילות, אם חסר H1 או אם חסר חלק בעמוד.
5. **JSON-LD** כגרף אחד: Organization, WebSite, WebPage, Service, BreadcrumbList, Article, FAQPage, CreativeWork. בלי כתובת, שנת הקמה, דירוגים או ביקורות. גוגל מציג תוצאות FAQ רק במקרים מוגבלים, כך שלא צפויה מהן תצוגה מיוחדת.
6. **אייקונים:** סימן ה-R המקורי ב-ico, PNG, SVG ו-Apple, ולוגו מלא לארגון.
7. **מפת אתר** נבנית אוטומטית, רק מעמודים שפתוחים לאינדוקס ועם תאריכי עדכון אמיתיים.
8. **בוטים של AI:** בוטי חיפוש (OAI-SearchBot, PerplexityBot, Claude-SearchBot) הופרדו מבוטי אימון. מדיניות האימון נשארה כפי שהייתה: מותר. `llms.txt` עודכן, אבל גוגל לא משתמש בו.
9. **קישורים פנימיים:** שורת קישורים בפוטר, קישור מכל כרטיס שירות בדף הבית, פירורי לחם וקישורים בין מדריכים לשירותים.
10. **כתובות:** כתובת עם לוכסן בסוף מפנה לכתובת בלעדיו. ‏http ו-www מפנים לדומיין הראשי, כמו קודם.
11. **Search Console:** רשומת האימות ב-DNS נבדקה ועדיין קיימת.
12. **מדידה:** מקורות AI נרשמים בשם (`ai-chatgpt`, `ai-gemini`, `ai-perplexity`, `ai-copilot`, `ai-claude`), והספירה הכפולה תוקנה. המדידה נשארה מותנית בהסכמה. מעכשיו מספר הצפיות ייראה נמוך יותר מול התקופה הקודמת, בגלל התיקון.

## 3. מפת ביטויים

אין נתוני נפח חיפוש: לא הייתה גישה ל-Keyword Planner או ל-Search Console. הביטויים נבחרו לפי ההשלמה האוטומטית של גוגל בישראל ולפי בדיקת מתחרים.

| קבוצה | ביטויים | כוונה | עמוד |
|---|---|---|---|
| מותג | רימוב טכנולוגיות, RIMOV Technologies, רימוב | להגיע לחברה | `/`, `/about` |
| אתרים | בניית אתר תדמית, בניית אתרים לעסקים | להזמין | `/services/brand-websites` |
| דפי נחיתה | בניית דף נחיתה, דף נחיתה לעסק | להזמין | `/services/landing-pages` |
| CRM | פיתוח מערכת CRM, CRM בהתאמה אישית, CRM בעברית | להזמין | `/services/crm` |
| מערכות | מערכת ניהול לעסק, פיתוח תוכנה לעסקים | להזמין | `/systems` |
| אוטומציה | אוטומציות לעסקים, אוטומציה עם AI | להבין ולהזמין | `/services/automations` |
| אפליקציות | פיתוח אפליקציות לעסקים | להזמין | `/services/apps` |
| עיצוב | עיצוב UX/UI, עיצוב ממשק | להזמין | `/services/ui-ux` |
| מחיר | כמה עולה בניית אתר לעסק, בניית אתרים מחיר | להשוות | `/guides/website-cost` |
| בחירה | איך בוחרים חברה לבניית אתרים, בית תוכנה מומלץ | להשוות | `/guides/how-to-choose-web-company` |
| השוואה | CRM מותאם או מדף | להחליט | `/guides/custom-crm-vs-off-the-shelf` |
| תהליך | פיתוח תוכנה בהתאמה אישית, שלבים | להבין | `/guides/custom-software-process` |

"רימוב" לבד הוא ביטוי קשה: גוגל משלים אותו ל"רימובה", "רימובר" ו-Rimowa. לכן השם המלא מופיע בכותרות.

מתחרים שנבדקו: orj.co.il, ydstudio.co.il, jonnystudio.co.il, studio-deshe.co.il, dotvizion.com, labs-4.com, וגם מדריכי מחיר של wizzo.co.il, evpweb.co.il, itayost.com ו-tsite.co.il.

## 4. מפת עמודי שירות

| עמוד | מצב | מקשר אל |
|---|---|---|
| `/services/brand-websites` | חדש | דפי נחיתה, מחיר, בחירת חברה |
| `/services/landing-pages` | חדש | אתרי תדמית, CRM, מחיר |
| `/services/crm` | חדש | מותאם מול מדף, אוטומציות, מערכות |
| `/services/automations` | חדש | CRM, אפליקציות, מערכות |
| `/services/apps` | חדש | UX/UI, אוטומציות, תהליך פיתוח |
| `/services/ui-ux` | חדש | אתרי תדמית, אפליקציות, פרויקט אשכר |
| `/systems` | קיים | כל השירותים, דרך הפוטר |
| `/ecommerce` | בבנייה, סגור | ייפתח כשיהיה תוכן ודוגמה אמיתית |
| `/websites` | בבנייה, סגור | להחליט אם הוא נחוץ לצד `/services/brand-websites`, כדי ששני עמודים לא יתחרו על אותו ביטוי |

## 5. מצב האינדוקס הצפוי

נמדד על הדומיין החי אחרי ההעלאה. "Indexable" אומר שאין חסימה טכנית, לא שגוגל כבר הוסיף את העמוד.

| URL | HTTP | Title | Description | H1 | Canonical | Robots Meta | X-Robots-Tag | Indexable | Sitemap | Structured Data |
|---|---|---|---|---|---|---|---|---|---|---|
| / | 200 | רימוב טכנולוגיות \| RIMOV Technologies – בניית אתרים ומערכות לעסקים | רימוב טכנולוגיות (RIMOV Technologies) היא סטודיו דיגיטלי ובית תוכנה: בניית אתרים לעסקים, מערכות CRM, אפליקציות ואוטומציות בהתאמה אישית. | טכנולוגיה שנבנית סביב העסק שלכם. | / | index, follow, max-image-preview:large | אין | כן | כן | Organization, WebSite, WebPage, FAQPage, OfferCatalog |
| /systems | 200 | מערכות CRM ומערכות ניהול לאתרים \| רימוב – RIMOV Technologies | מערכות CRM, מערכות ניהול לאתרים וכלי תפעול שנבנים לפי הדרך שבה אתם עובדים. דמו חי עם נתוני דוגמה והסבר על מה נכנס למערכת. | מערכת אחת לכל העסק | /systems | index, follow, max-image-preview:large | אין | כן | כן | Organization, WebSite, WebPage, BreadcrumbList, Service |
| /work/yoska-klain | 200 | יוסק׳ה קליין: אתר תדמית \| רימוב – RIMOV Technologies | אתר לסיורים בחיפה ולימי גיבוש, שעוזר לכל קבוצה למצוא את היום שמתאים לה. | יוסק׳ה קליין | /work/yoska-klain | index, follow, max-image-preview:large | אין | כן | כן | Organization, WebSite, WebPage, BreadcrumbList, CreativeWork |
| /work/eshkar | 200 | אשכר נדל״ן: קונספט, אתר לחברת הנדסה ובנייה \| רימוב – RIMOV Technologies | אתר לחברת יזמות ובנייה, שבו הבניינים מובילים והטקסט רק מלווה. | אשכר נדל״ן | /work/eshkar | index, follow, max-image-preview:large | אין | כן | כן | Organization, WebSite, WebPage, BreadcrumbList, CreativeWork |
| /about | 200 | רימוב טכנולוגיות (RIMOV Technologies): מי אנחנו ומה אנחנו בונים | רימוב טכנולוגיות (RIMOV) היא סטודיו דיגיטלי ובית תוכנה ישראלי: אתרים, מערכות CRM, אפליקציות ואוטומציות בהתאמה אישית. מי אנחנו, איך עובדים ואיך יוצרים קשר. | רימוב טכנולוגיות: סטודיו דיגיטלי ובית תוכנה | /about | index, follow, max-image-preview:large | אין | כן | כן | Organization, WebSite, AboutPage, BreadcrumbList, FAQPage |
| /services/brand-websites | 200 | בניית אתרי תדמית לעסקים בעיצוב אישי \| רימוב – RIMOV Technologies | בניית אתר תדמית שמתחיל מהעסק ולא מתבנית: מחקר, תוכן, עיצוב UX/UI, פיתוח, אנימציות והתאמה לנייד. מה כולל התהליך ומתי תבנית מספיקה. | בניית אתרי תדמית לעסקים | /services/brand-websites | index, follow, max-image-preview:large | אין | כן | כן | Organization, WebSite, WebPage, BreadcrumbList, Service, FAQPage |
| /services/landing-pages | 200 | בניית דף נחיתה לעסק: עיצוב, קופי ופיתוח \| רימוב – RIMOV Technologies | בניית דפי נחיתה לקמפיינים: מסר אחד, קופי, עיצוב, טופס קצר וחיבור ל-CRM. איך בנוי דף נחיתה טוב, מה מודדים ומתי עדיף אתר. | בניית דפי נחיתה לקמפיינים | /services/landing-pages | index, follow, max-image-preview:large | אין | כן | כן | Organization, WebSite, WebPage, BreadcrumbList, Service, FAQPage |
| /services/crm | 200 | פיתוח מערכת CRM מותאמת אישית לעסק \| רימוב – RIMOV Technologies | פיתוח CRM שנבנה לפי הדרך שבה אתם עובדים: לידים, לקוחות, משימות, הצעות והרשאות. מה כוללת המערכת, איך מעבירים נתונים ומתי מוצר מדף עדיף. | פיתוח מערכת CRM מותאמת אישית | /services/crm | index, follow, max-image-preview:large | אין | כן | כן | Organization, WebSite, WebPage, BreadcrumbList, Service, FAQPage |
| /services/automations | 200 | אוטומציות לעסקים וחיבור בין מערכות \| רימוב – RIMOV Technologies | בניית אוטומציות לעסקים: פניות, תזכורות, מסמכים וחיבור בין מערכות. איך בוחרים תהליך ראשון, מה לא כדאי להפוך לאוטומטי ומה עושים כשמשהו נכשל. | אוטומציות לעסקים וחיבור בין מערכות | /services/automations | index, follow, max-image-preview:large | אין | כן | כן | Organization, WebSite, WebPage, BreadcrumbList, Service, FAQPage |
| /services/apps | 200 | פיתוח אפליקציות לעסקים ופורטלים ללקוחות \| רימוב – RIMOV Technologies | פיתוח אפליקציות ווב, פורטל לקוחות והזמנת תורים לעסקים. מתי מספיקה אפליקציה בדפדפן, מתי צריך חנות אפליקציות ואיך מתחילים בגרסה ראשונה. | פיתוח אפליקציות לעסקים | /services/apps | index, follow, max-image-preview:large | אין | כן | כן | Organization, WebSite, WebPage, BreadcrumbList, Service, FAQPage |
| /services/ui-ux | 200 | עיצוב UX/UI לאתרים ולמערכות \| רימוב – RIMOV Technologies | אפיון ועיצוב חוויית משתמש וממשק לאתרים, אפליקציות ומערכות בעברית. מה ההבדל בין UX ל-UI, מה מקבלים בסוף ואיך בודקים שהעיצוב עובד. | עיצוב UX/UI לאתרים ולמערכות | /services/ui-ux | index, follow, max-image-preview:large | אין | כן | כן | Organization, WebSite, WebPage, BreadcrumbList, Service, FAQPage |
| /guides/website-cost | 200 | כמה עולה בניית אתר לעסק? מה קובע את המחיר \| רימוב | מה קובע את המחיר של אתר לעסק: עמודים, תוכן, עיצוב, חיבורים ותחזוקה. איך משווים הצעות מחיר, אילו עלויות חוזרות כל שנה ואיפה אפשר לחסוך. | כמה עולה בניית אתר לעסק? | /guides/website-cost | index, follow, max-image-preview:large | אין | כן | כן | Organization, WebSite, WebPage, BreadcrumbList, Article, FAQPage |
| /guides/how-to-choose-web-company | 200 | איך בוחרים חברה לבניית אתרים או בית תוכנה? \| רימוב | איך לבחור חברה לבניית אתרים או בית תוכנה: שמונה שאלות לשיחה הראשונה, סימני אזהרה בהצעה, והבדל בין פרילנסר, סטודיו ובית תוכנה. | איך בוחרים חברה לבניית אתרים או בית תוכנה? | /guides/how-to-choose-web-company | index, follow, max-image-preview:large | אין | כן | כן | Organization, WebSite, WebPage, BreadcrumbList, Article, FAQPage |
| /guides/custom-crm-vs-off-the-shelf | 200 | מערכת CRM מותאמת אישית או מערכת מדף? השוואה \| רימוב | השוואה בין CRM בהתאמה אישית למערכת מדף: זמן, עלות, גמישות, נתונים ותחזוקה. מתי כל אחת מתאימה, ודרך ביניים שכדאי לבדוק קודם. | CRM מותאם אישית או מערכת מדף? | /guides/custom-crm-vs-off-the-shelf | index, follow, max-image-preview:large | אין | כן | כן | Organization, WebSite, WebPage, BreadcrumbList, Article, FAQPage |
| /guides/custom-software-process | 200 | פיתוח תוכנה בהתאמה אישית: השלבים מאפיון להשקה \| רימוב | איך בנוי תהליך פיתוח תוכנה בהתאמה אישית לעסקים: מחקר, אפיון, עיצוב, פיתוח, בדיקות והשקה. מה מאשרים בכל שלב ומה גורם לעיכובים. | פיתוח תוכנה בהתאמה אישית, שלב אחרי שלב | /guides/custom-software-process | index, follow, max-image-preview:large | אין | כן | כן | Organization, WebSite, WebPage, BreadcrumbList, Article, FAQPage |
| /guides | 200 | מדריכים: בניית אתרים, CRM ופיתוח תוכנה לעסקים \| רימוב – RIMOV Technologies | מדריכים קצרים לבעלי עסקים: מה קובע את המחיר של אתר, איך בוחרים חברה, מתי CRM מותאם עדיף על מערכת מדף ואיך נראה תהליך פיתוח. | מדריכים לפני שבונים | /guides | index, follow, max-image-preview:large | אין | כן | כן | Organization, WebSite, CollectionPage, BreadcrumbList |
| /privacy | 200 | מדיניות פרטיות \| רימוב – RIMOV Technologies | איזה מידע אתר RIMOV Technologies אוסף, למה, היכן הוא נשמר ואיך אפשר לפנות אלינו בנושא. | מדיניות פרטיות | /privacy | index, follow, max-image-preview:large | אין | כן | כן | Organization, WebSite, WebPage, BreadcrumbList |
| /accessibility | 200 | הצהרת נגישות \| רימוב – RIMOV Technologies | מה עשינו כדי שאתר RIMOV Technologies יהיה נגיש, מה עוד לא מושלם, ואיך לפנות אלינו בנושא נגישות. | הצהרת נגישות | /accessibility | index, follow, max-image-preview:large | אין | כן | כן | Organization, WebSite, WebPage, BreadcrumbList |
| /websites | 200 | האתר בבנייה \| RIMOV Technologies | העמוד הזה בבנייה ויעלה בקרוב. עמוד הבית פתוח וזמין. | האתר בבנייה. | /websites | noindex | אין | לא | לא | אין |
| /ecommerce | 200 | האתר בבנייה \| RIMOV Technologies | העמוד הזה בבנייה ויעלה בקרוב. עמוד הבית פתוח וזמין. | האתר בבנייה. | /ecommerce | noindex | אין | לא | לא | אין |
| /work | 200 | האתר בבנייה \| RIMOV Technologies | העמוד הזה בבנייה ויעלה בקרוב. עמוד הבית פתוח וזמין. | האתר בבנייה. | /work | noindex | אין | לא | לא | אין |
| /demo | 200 | מערכת דמו \| RIMOV Technologies | מערכת דמו עם נתוני דוגמה. | (נוצר בדפדפן) | אין | noindex | noindex | לא | לא | אין |
| /work/none-such | 200 | פרויקט \| רימוב – RIMOV Technologies | פרויקט של RIMOV Technologies. | (נוצר בדפדפן) | אין | (ב-HTML אין; אחרי הטעינה noindex) | אין | לא | לא | אין |
| /nope-xyz | 404 | העמוד לא נמצא \| RIMOV Technologies | העמוד שחיפשתם לא קיים. | העמוד הזה לא קיים. | אין | noindex | אין | לא | לא | אין |

`/app` וכל מה שתחתיו: מפנה להתחברות, `X-Robots-Tag: noindex` וחסום ב-`robots.txt`.

כתובת `/work/` עם שם שלא קיים מחזירה 200 ורק אז מציגה noindex. זה מכוון: כך פרויקט חדש מהניהול עובד מיד. כדי שייכנס למפת האתר ויקבל HTML מלא צריך בנייה חדשה.

## 6. קבצים שהשתנו

- שונה: `vercel.json`
- שונה: `אתר/index.html`
- שונה: `אתר/package.json`
- נוסף: `אתר/public/apple-touch-icon.png`
- נוסף: `אתר/public/brand/rimov-logo.png`
- נוסף: `אתר/public/favicon.ico`
- נוסף: `אתר/public/icon-192.png`
- נוסף: `אתר/public/icon-512.png`
- שונה: `אתר/public/llms.txt`
- נוסף: `אתר/public/manifest.webmanifest`
- הוסר: `אתר/public/og-image.png`
- נוסף: `אתר/public/og/about.jpg`
- נוסף: `אתר/public/og/guides-custom-crm-vs-off-the-shelf.jpg`
- נוסף: `אתר/public/og/guides-custom-software-process.jpg`
- נוסף: `אתר/public/og/guides-how-to-choose-web-company.jpg`
- נוסף: `אתר/public/og/guides-website-cost.jpg`
- נוסף: `אתר/public/og/guides.jpg`
- נוסף: `אתר/public/og/home.jpg`
- נוסף: `אתר/public/og/services-apps.jpg`
- נוסף: `אתר/public/og/services-automations.jpg`
- נוסף: `אתר/public/og/services-brand-websites.jpg`
- נוסף: `אתר/public/og/services-crm.jpg`
- נוסף: `אתר/public/og/services-landing-pages.jpg`
- נוסף: `אתר/public/og/services-ui-ux.jpg`
- נוסף: `אתר/public/og/systems.jpg`
- נוסף: `אתר/public/og/work-eshkar.jpg`
- נוסף: `אתר/public/og/work-yoska-klain.jpg`
- נוסף: `אתר/public/rimov-boot.js`
- שונה: `אתר/public/rimov-track.js`
- שונה: `אתר/public/robots.txt`
- הוסר: `אתר/public/sitemap.xml`
- נוסף: `אתר/scripts/brand-images.mjs`
- שונה: `אתר/scripts/seo-prerender.mjs`
- נוסף: `אתר/scripts/work-snapshot.mjs`
- שונה: `אתר/src/App.tsx`
- שונה: `אתר/src/config/site.ts`
- שונה: `אתר/src/data/case-studies.ts`
- נוסף: `אתר/src/data/content-links.ts`
- נוסף: `אתר/src/data/content.ts`
- שונה: `אתר/src/data/live-work.ts`
- נוסף: `אתר/src/data/work-snapshot.json`
- נוסף: `אתר/src/entry-server.tsx`
- שונה: `אתר/src/lib/meta.ts`
- נוסף: `אתר/src/lib/page.tsx`
- שונה: `אתר/src/main.tsx`
- נוסף: `אתר/src/pages/ContentPage.tsx`
- נוסף: `אתר/src/pages/Guides.tsx`
- שונה: `אתר/src/pages/Home.tsx`
- שונה: `אתר/src/pages/NotFound.tsx`
- שונה: `אתר/src/pages/ProjectPage.tsx`
- שונה: `אתר/src/pages/UnderConstruction.tsx`
- שונה: `אתר/src/sections/home/AboutBadge.tsx`
- שונה: `אתר/src/sections/home/Plans.tsx`
- שונה: `אתר/src/sections/home/ServicesAccordion.tsx`
- שונה: `אתר/src/sections/sara/SaraFooter.tsx`
- נוסף: `אתר/src/styles/content.css`
- שונה: `אתר/src/styles/home-final.css`
- שונה: `אתר/src/styles/sara.css`
- שונה: `אתר/vite.config.ts`

## 7. תוצאות בדיקה

| בדיקה | תוצאה |
|---|---|
| TypeScript, בנייה ו-4 בדיקות אוטומטיות | עברו. בפרויקט אין פקודת lint, ולכן היא לא הורצה |
| השוואת HTML גולמי, דפדפן ודפדפן שמזוהה כ-Googlebot, 18 כתובות | כותרת, robots ו-H1 זהים |
| אותה בדיקה עם נתוני הפרויקטים חסומים | עמודי הפרויקטים נשארים פתוחים לאינדוקס |
| תשובה ל-Googlebot, Bingbot, OAI-SearchBot, PerplexityBot, Claude-SearchBot | זהה למבקר רגיל בשלושת העמודים שנבדקו |
| קישורים | 33 כתובות נבדקו, אין שבורים |
| גלישה לרוחב ושגיאות JavaScript, מחשב ונייד | לא נמצאו |
| אייקונים, לוגו, manifest, תמונות שיתוף שנדגמו, sitemap ו-robots | 200 |
| טופס | נשלח תקין. הבקשה נעצרה בבדיקה כדי לא ליצור ליד מזויף, כך ששמירה ב-CRM לא נבדקה עכשיו |
| ניהול | עמוד ההתחברות עולה וההפניות תקינות. לא נבדק אחרי התחברות; הקוד שלו לא השתנה |
| JSON-LD | תחביר, מזהים וקישורים פנימיים תקינים. לא הורץ בכלי של גוגל |

Lighthouse בנייד, על האתר החי:

| עמוד | ביצועים לפני | ביצועים אחרי | LCP לפני | LCP אחרי | SEO | נגישות |
|---|---|---|---|---|---|---|
| `/` | 88 עד 90 | 88 | 2.9 שנ׳ | 3.2 שנ׳ | 100 | 100 |
| `/systems` | 84 | 98 | 0.9 שנ׳ | 1.3 שנ׳ | 100 | 100 |
| `/work/yoska-klain` | 95 | 100 | 2.8 שנ׳ | 1.7 שנ׳ | 100 | 100 |
| `/services/crm` | חדש | 100 | | 1.0 שנ׳ | 100 | 100 |
| `/guides/website-cost` | חדש | 100 | | 0.9 שנ׳ | 100 | 100 |

דף הבית לא השתפר. ה-LCP שלו נקבע בעיקר על ידי אנימציית הפתיחה, שלא שונתה לפי הבקשה. היעד של גוגל הוא 2.5 שניות.

## 8. תוכנית תוכן

30 מדריכים. לכתוב רק מה שיש עליו ניסיון או דוגמה אמיתית, ולעדכן את הסדר לפי הנתונים ב-Search Console.

**ימים 1 עד 30: החלטות לפני קנייה**

1. כמה עולה אתר תדמית
2. כמה עולה דף נחיתה
3. כמה עולה מערכת CRM
4. כמה עולה אפליקציה לעסק
5. איך כותבים מסמך אפיון לאתר, עם תבנית
6. איך כותבים מסמך אפיון למערכת, עם תבנית
7. תבנית, WordPress או פיתוח מותאם
8. 12 שאלות לפני שחותמים עם חברת אתרים
9. למי שייכים הקוד, הדומיין והתוכן
10. מתי אקסל כבר לא מספיק

**ימים 31 עד 60: לפי שירות ותחום**

11. CRM לעסקים קטנים
12. CRM למתווכים
13. CRM לעורכי דין
14. CRM לסוכני ביטוח
15. CRM לרואי חשבון
16. חיבור טופס באתר ל-CRM
17. חיבור וואטסאפ למערכת העסק
18. חמש אוטומציות ראשונות לעסק קטן
19. AI באוטומציות: מה מתאים ומה לא
20. אפליקציית ווב או אפליקציה בחנות

**ימים 61 עד 90: תחומים ותחזוקה**

21. אתר לעמותה
22. אתר למסעדה
23. אתר לרואה חשבון
24. אתר לאדריכל
25. Shopify או חנות מותאמת
26. נגישות אתרים: מה החוק דורש (לאישור יועץ משפטי)
27. כמה עולה תחזוקת אתר
28. מעבר לאתר חדש בלי לאבד דירוג
29. איך מופיעים בתשובות של ChatGPT ו-Gemini
30. סיפור פרויקט: יוסק׳ה קליין, מהאפיון להשקה (באישור הלקוח)

## 9. כתובות להגשה ב-Search Console

קודם להגיש את `https://rimov-technologies.com/sitemap.xml`. אחר כך, בבדיקת כתובת, ללחוץ "בקשת הוספה לאינדקס" לפי הסדר:

1. https://rimov-technologies.com/work/yoska-klain
2. https://rimov-technologies.com/work/eshkar
3. https://rimov-technologies.com/
4. https://rimov-technologies.com/systems
5. https://rimov-technologies.com/about
6. https://rimov-technologies.com/services/crm
7. https://rimov-technologies.com/services/brand-websites
8. https://rimov-technologies.com/guides/website-cost
9. https://rimov-technologies.com/services/landing-pages
10. https://rimov-technologies.com/services/automations
11. https://rimov-technologies.com/services/apps
12. https://rimov-technologies.com/services/ui-ux
13. https://rimov-technologies.com/guides
14. https://rimov-technologies.com/guides/how-to-choose-web-company
15. https://rimov-technologies.com/guides/custom-crm-vs-off-the-shelf
16. https://rimov-technologies.com/guides/custom-software-process

בשני עמודי הפרויקטים ללחוץ גם "אימות התיקון" בדוח ה-noindex. לא להגיש את `/websites`, `/ecommerce` ו-`/work`.

**מעקב:** אחרי שבוע לבדוק שהפרויקטים נכנסו לאינדקס. אחרי 28 יום לבדוק חשיפות לפי ביטוי ועמוד, ביטויי מותג מול שירות, ומקורות `ai-` במערכת המדידה. ב-Bing Webmaster Tools אפשר לייבא את האתר ישירות מ-Search Console.

## 10. מה לא הושלם ולמה

| משימה | סיבה |
|---|---|
| הגשה ב-Search Console וב-Bing | דורש כניסה לחשבונות של הבעלים |
| Google Analytics 4 | לא מחובר, לפי החלטה קודמת. יש מדידה פנימית בהסכמה |
| נפחי חיפוש | אין גישה ל-Keyword Planner |
| פתיחת `/websites`, `/ecommerce` ו-`/work` | אין בהם עדיין תוכן מלא |
| מחירים באתר | לא נמסרו מחירים, ולא הומצאו |
| 30 המדריכים בסעיף 8 | זו תוכנית. פורסמו ארבעה מדריכים אחרים, כדי לא להעלות תוכן דל בכמות |
| שיפור LCP בדף הבית | דורש קיצור של אנימציית הפתיחה |
| דילוג ברמות הכותרת ב-`/systems` (מ-H1 ל-H4 בתוך הדמו) | העמוד נבנה מחדש בעבודה נפרדת, ולכן לא שונה כאן |

## שחזור

ב-Vercel אפשר לבחור את הפריסה של `2addbc1` וללחוץ Instant Rollback. בקוד: `git revert --no-edit 2addbc1..932cc8f` ואז push ל-`main`.
