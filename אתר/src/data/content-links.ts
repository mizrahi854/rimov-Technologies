/** Addresses the home page and the footer link to, apart from content.ts so its long texts load only with the pages themselves. */
export const SERVICE_PAGES = [
  { path: '/services/brand-websites', name: 'אתרי תדמית' },
  { path: '/services/landing-pages', name: 'דפי נחיתה' },
  { path: '/services/online-store', name: 'חנויות אינטרנטיות' },
  { path: '/services/crm', name: 'מערכות CRM' },
  { path: '/services/automations', name: 'אוטומציות לעסקים' },
  { path: '/services/apps', name: 'פיתוח אפליקציות' },
  { path: '/services/booking-systems', name: 'מערכות לקביעת תורים' },
  { path: '/services/ui-ux', name: 'עיצוב UX/UI' },
]
/** The page behind each home service card. */
export const SERVICE_LINK: Record<string, { to: string; label: string } | undefined> = {
  site: { to: '/services/brand-websites', label: 'עוד על אתרי תדמית' },
  landing: { to: '/services/landing-pages', label: 'עוד על דפי נחיתה' },
  store: { to: '/services/online-store', label: 'עוד על חנויות אינטרנטיות' },
  crm: { to: '/services/crm', label: 'עוד על מערכות CRM' },
  app: { to: '/services/apps', label: 'עוד על אפליקציות' },
}
