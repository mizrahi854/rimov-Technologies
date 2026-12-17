# RIMOV Workspace

דף כניסה פנימי של RIMOV ואפליקציית רפרנסים. Next.js 16 + TypeScript + Supabase (Auth + Postgres + RLS).

## הרצה מקומית
```bash
npm install
cp .env.example .env.local   # RIMOV_LOCAL_DB=1 + RIMOV_LOCAL_USERS לפיתוח בלי Supabase
npm run dev                  # http://localhost:3100
npm test                     # בדיקות: ספריית קישורים, parser ייבוא, מסד (PGlite + RLS)
npm run typecheck && npm run build
```

## Supabase
1. הרץ את `supabase/migrations/*.sql` (SQL Editor או `supabase db push`).
2. Authentication → Sign In / Providers: כבה "Allow new users to sign up". צור משתמש ב־Users → Add user (עם סיסמה).
3. הגדר `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, ואופציונלית `RIMOV_ALLOWED_EMAILS`.
אין צורך ב־service-role key.

## פריסה (חי)
- **כתובת:** https://rimov-technologies.vercel.app/app. האתר הציבורי נשאר ב־`/`, וכל מה שמתחת ל־`/app` מנותב למערכת הזו.
- **Vercel:** פרויקט `rimov-app` בחשבון RIMOV (coredigital). הפריסה נעשית מהתיקייה הזו עם `vercel deploy --prod`. ב־`next.config.ts` מוגדר `basePath: '/app'`.
- **הניתוב:** בקובץ `vercel.json` שבשורש הריפו של האתר מוגדרים שני rewrites של `/app` אל `rimov-app.vercel.app/app`, לפני כלל ה־SPA. מערכת חדשה (`/app/crm` וכו') נכנסת לפרויקט הזה ולא דורשת שינוי באתר.
- **Supabase:** פרויקט `rimov` (eu-central-1, תוכנית חינמית). שתי ה־migrations הורצו, וה־bucket `ref-media` נוצר.
- **משתני סביבה ב־Vercel:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `RIMOV_ALLOWED_EMAILS`.
- **מומלץ:** ב־Supabase ← Authentication ← Sign In / Providers, לכבות את "Allow new users to sign up". גם בלי זה, האפליקציה מכניסה רק את האימייל שב־`RIMOV_ALLOWED_EMAILS`.

## סרטונים ותמונות
- **קישור בלבד:** הכרטיס מציג את הכריכה האמיתית מתוך ההטמעה הרשמית של אינסטגרם, חתוכה לתמונה ולתצוגה בלבד. ניגון של Reel בהטמעה פותח את אינסטגרם, כך קבעה Meta.
- **סרטון שהורדת** (באינסטגרם: שיתוף ← הורדה): מצרפים אותו ב״הוסף רפרנס״ או במסך הפריט (״צרף סרטון״). הוא נשמר ב־Supabase Storage (bucket פרטי `ref-media`, נוצר ב־migration) ומנוגן בתוך RIMOV.
- ההעלאה עוברת ישירות מהדפדפן ל־Storage עם כתובת חתומה, כך שאין מגבלת גודל בקשה של השרת. מגבלת הקובץ באפליקציה היא 50MB (`RIMOV_MAX_MEDIA_MB`). בתוכנית החינמית של Supabase יש גם מגבלה גלובלית של 50MB לקובץ.
- הקיצור באייפון שולח כרגע רק קישורים. את הסרטון מצרפים מתוך האפליקציה.
- בפיתוח מקומי הקבצים נשמרים ב־`.local-db/media` ומוגשים רק למשתמש המחובר שהם שלו.

## אפליקציית אייפון (שיתוף ישיר מאינסטגרם)
בתיקייה `ios/` יש אפליקציה עם תוסף שיתוף: RIMOV מופיע בשורת האפליקציות בתפריט השיתוף, והקישור נשמר לממתינים בלחיצה אחת. ההתקנה בחינם עם Apple ID רגיל, וצריך לחדש אותה כל 7 ימים. ההוראות ב־[ios/README.md](ios/README.md).

## מבנה
- `src/config/products.ts` — ארבעת הכרטיסים ויעדיהם.
- `src/lib/instagram.ts` — זיהוי ונרמול קישורים. `src/lib/instagram-export.ts` — parser לייצוא אינסטגרם.
- `src/app/api/ingest` — נקודת הקליטה של קיצור האייפון (Bearer token, קליטה בלבד).
- `supabase/migrations` — טבלאות, RLS ופונקציות אטומיות. `supabase/local` — shim לפיתוח מקומי בלבד.

הוראות הקיצור ״שמור ל־RIMOV״ והוספה למסך הבית מופיעות במסך ההגדרות (`/references/settings`).
