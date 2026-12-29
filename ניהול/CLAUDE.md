@AGENTS.md

# מערכת הניהול

עובדת תחת `/app` (`basePath`). `README.md` להתקנה, `docs/crm-spec.md` לאפיון ה-CRM.

## מה איפה
- מסכים: `src/app/crm/(owner)/`, שיווק `src/app/marketing/`, ניהול האתר `src/app/site/`.
- פעולות: `src/app/crm/actions.ts`, תמיד `mutate(() => rpc(...))`. קריאה בעמוד: `_lib/load`.
- חישובים טהורים: `src/lib/crm/` (למשל `money.ts`), עם בדיקה ב-`tests/unit/`.
- רכיבים: `src/app/crm/_components/ui` (Button, Dialog, Field, Input, Select, Tabs, useAction).

## מסד
- כל גישה דרך פונקציות `crm_*` עם `crm_require_owner()`. טבלה חדשה: RLS דלוק ו-`revoke all`.
- פונקציה קיימת: מעתיקים את ההגדרה **האחרונה** ב-migrations לפני שמשנים.
- סוג קובץ חדש: `crm_file_types()`, ה-bucket `crm-files`, `server/crm-files.ts`, `_components/files.tsx`.
- בדיקות `tests/db/` רצות על PGlite עם כל ה-migrations. כל פונקציה חדשה נבדקת גם מול משתמש זר.

## כללים
- העיצוב אחיד וקבוע: קנבס בהיר ושטוח, כרטיסים לבנים, פס שחור צר, הדגשה אלמוגית. בלי זכוכית או רקע צבעוני. לא מעצבים מחדש.
- כסף: באגורות. צפוי, סוכם והתקבל נפרדים; אותו שקל לא נספר פעמיים. סכום של תשלום רשום לא עורכים.
- בלי נתוני דמו במערכת החיה.
- הודעות ללקוחות שולח רק בעל העסק.
