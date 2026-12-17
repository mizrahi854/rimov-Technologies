/**
 * Real projects. Each portfolio SLOT points at a project + a specific screenshot.
 * Slots 3–4 currently reuse projects 1–2 with alternate views; to add new work later,
 * add a project and repoint a slot — no component changes needed.
 */
export type Project = {
  id: string
  name: string
  type: string
  url: string
  summary: string
  scope: string[]
  mobile: string // /media/work/<base> (no extension)
}

export const PROJECTS: Record<string, Project> = {
  malachim: {
    id: 'malachim',
    name: 'מלאכים בדרכים',
    type: 'אתר לארגון סיוע בדרכים',
    url: 'https://malachimbadrachim.com/',
    summary: 'אתר לארגון מתנדבים שמגיע לנהגים שנתקעו בדרך. הדגש: גישה מהירה לבקשת עזרה, מפת סניפים ומסלול ברור לתרומה ולהתנדבות.',
    scope: ['עיצוב ממשק', 'פיתוח אתר', 'מותאם למובייל'],
    mobile: 'malachim-m',
  },
  tkhelet: {
    id: 'tkhelet',
    name: 'תכלת הנדסה',
    type: 'אתר לחברת בדק בית והנדסה',
    url: 'https://tkhelet-engineering.com/',
    summary: 'אתר לחברת בדק בית והנדסה. הדגש: אמון מקצועי, הצגה מסודרת של סוגי הבדיקות ודרך קצרה להשאיר פרטים.',
    scope: ['עיצוב ממשק', 'פיתוח אתר', 'טופס פניות'],
    mobile: 'tkhelet-m',
  },
}

export type Slot = { projectId: keyof typeof PROJECTS; image: string; view: 'main' | 'alt'; viewLabel: string }

export const WORK_SLOTS: Slot[] = [
  { projectId: 'malachim', image: 'malachim-1', view: 'main', viewLabel: 'עמוד הבית' },
  { projectId: 'tkhelet', image: 'tkhelet-1', view: 'main', viewLabel: 'עמוד הבית' },
  { projectId: 'malachim', image: 'malachim-2', view: 'alt', viewLabel: 'מבט נוסף · מפת סניפים' },
  { projectId: 'tkhelet', image: 'tkhelet-2', view: 'alt', viewLabel: 'מבט נוסף · השירותים' },
]
