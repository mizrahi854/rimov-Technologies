/** Addresses the home page and the footer link to, apart from content.ts so its long texts load only with the pages themselves. */
export const SERVICE_PAGES = [
  { path: '/services/brand-websites', name: 'אתרי תדמית' },
  { path: '/services/landing-pages', name: 'דפי נחיתה' },
  { path: '/services/crm', name: 'מערכות CRM' },
  { path: '/services/automations', name: 'אוטומציות לעסקים' },
  { path: '/services/apps', name: 'פיתוח אפליקציות' },
  { path: '/services/ui-ux', name: 'עיצוב UX/UI' },
]
/** The page behind each home service card. No link where the page is still under construction (/ecommerce). */
export const SERVICE_LINK: Record<string, { to: string; label: string } | undefined> = {
  site: { to: '/services/brand-websites', label: 'עוד על אתרי תדמית' },
  landing: { to: '/services/landing-pages', label: 'עוד על דפי נחיתה' },
  crm: { to: '/services/crm', label: 'עוד על מערכות CRM' },
  app: { to: '/services/apps', label: 'עוד על אפליקציות' },
}
