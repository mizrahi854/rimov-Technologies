import {
  BarChart3, BookOpenText, Building2, FileSignature, FileText, Folder, FolderKanban, Globe, Images, Inbox, KeyRound, LayoutTemplate, Link2, ListChecks,
  MessageSquareQuote, MonitorPlay, MonitorSmartphone, PanelsTopLeft, Settings, Settings2, ShieldCheck, Sparkles, Sun, Users, Wallet, Zap,
} from 'lucide-react';
import { can, type SiteRole } from '@/lib/site/types';

export interface NavItem {
  href: string;
  label: string;
  Icon: typeof Sun;
  exact?: boolean;
  /** `owner` = the business side (CRM). A function = who in the site team may see it. */
  allow: 'owner' | ((r: SiteRole) => boolean);
  /** Only when the person has no CRM access (the owner gets the same thing elsewhere). */
  siteOnly?: boolean;
  count?: 'newLeads' | 'portalPending';
}
export interface NavGroup { id: string; label: string; items: NavItem[]; fold?: boolean }

const all = () => true;

/** One menu for the whole system, in the order the work happens. */
export const NAV: NavGroup[] = [
  { id: 'work', label: 'עבודה', items: [
    { href: '/crm', label: 'היום', Icon: Sun, exact: true, allow: 'owner' },
    { href: '/crm/leads', label: 'לידים', Icon: Inbox, allow: 'owner', count: 'newLeads' },
    { href: '/site/leads', label: 'לידים', Icon: Inbox, allow: can.leads, siteOnly: true },
    { href: '/crm/clients', label: 'לקוחות', Icon: Users, allow: 'owner' },
    { href: '/crm/projects', label: 'פרויקטים', Icon: FolderKanban, allow: 'owner' },
    { href: '/crm/tasks', label: 'משימות', Icon: ListChecks, allow: 'owner' },
  ] },
  { id: 'money', label: 'כסף והסכמים', items: [
    { href: '/crm/finance', label: 'כספים', Icon: Wallet, allow: 'owner' },
    { href: '/crm/agreements', label: 'הסכמים', Icon: FileSignature, allow: 'owner' },
    { href: '/crm/documents', label: 'מסמכים', Icon: FileText, allow: 'owner' },
  ] },
  { id: 'site', label: 'האתר שלי', items: [
    { href: '/site/analytics', label: 'מי נכנס לאתר', Icon: BarChart3, allow: can.analytics },
    { href: '/site/showcase', label: 'פרויקט מקישור', Icon: Link2, allow: can.content },
    { href: '/site/projects', label: 'תיק עבודות', Icon: Images, allow: can.content },
    { href: '/site/testimonials', label: 'המלצות', Icon: MessageSquareQuote, allow: can.content },
    { href: '/site/studio', label: 'הדמיות', Icon: MonitorSmartphone, allow: can.content },
  ] },
  { id: 'content', label: 'עריכת האתר', fold: true, items: [
    { href: '/site', label: 'סקירת האתר', Icon: PanelsTopLeft, exact: true, allow: all },
    { href: '/site/pages', label: 'עמודים', Icon: LayoutTemplate, allow: can.content },
    { href: '/site/services', label: 'שירותים', Icon: Sparkles, allow: can.content },
    { href: '/site/posts', label: 'מאמרים', Icon: BookOpenText, allow: can.content },
    { href: '/site/quiz', label: 'שאלון באתר', Icon: ListChecks, allow: can.content },
    { href: '/site/demos', label: 'דמו ללידים', Icon: MonitorPlay, allow: all },
    { href: '/site/media', label: 'תמונות וקבצים', Icon: Images, allow: can.content },
    { href: '/site/settings', label: 'הגדרות האתר', Icon: Settings2, allow: can.content },
  ] },
  { id: 'manage', label: 'ניהול', fold: true, items: [
    { href: '/crm/automations', label: 'אוטומציות', Icon: Zap, allow: 'owner' },
    { href: '/crm/sites', label: 'תחזוקת אתרים', Icon: Globe, allow: 'owner' },
    { href: '/crm/files', label: 'קבצים', Icon: Folder, allow: 'owner' },
    { href: '/crm/vault', label: 'כספת סיסמאות', Icon: KeyRound, allow: 'owner' },
    { href: '/crm/settings', label: 'הגדרות ופורטל', Icon: Settings, allow: 'owner', count: 'portalPending' },
    { href: '/site/team', label: 'צוות והרשאות', Icon: ShieldCheck, allow: can.team },
    { href: '/', label: 'כל המערכות', Icon: Building2, exact: true, allow: all },
  ] },
];

export interface NavMe { owner: boolean; role: SiteRole | null; name: string }

export function navFor(me: NavMe): NavGroup[] {
  return NAV.map((g) => ({ ...g, items: g.items.filter((i) => {
    if (i.siteOnly && me.owner) return false;
    if (i.allow === 'owner') return me.owner;
    return me.role ? i.allow(me.role) : i.href === '/';
  }) })).filter((g) => g.items.length);
}
export const isActive = (path: string, it: NavItem) => (it.exact ? path === it.href : path === it.href || path.startsWith(it.href + '/'));
