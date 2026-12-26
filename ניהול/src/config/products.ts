/**
 * RIMOV internal products shown on the home screen, in RTL reading order.
 * To launch a product: set `href` to its route (e.g. '/crm') and `status: 'active'`.
 * Nothing else needs to change on the home screen.
 */
export type ProductId = 'crm' | 'site' | 'agreements' | 'mockups' | 'references' | 'marketing';

export interface Product {
  id: ProductId;
  title: string;
  status: 'active' | 'soon';
  href: string | null;
}

export const PRODUCTS: readonly Product[] = [
  { id: 'crm', title: 'CRM', status: 'active', href: '/crm' },
  { id: 'site', title: 'ניהול האתר', status: 'active', href: '/site' },
  { id: 'references', title: 'רפרנסים', status: 'active', href: '/references' },
  { id: 'marketing', title: 'שיווק', status: 'active', href: '/marketing' },
];
