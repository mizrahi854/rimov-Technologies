import {
  Archive, BarChart3, Bell, CalendarDays, CalendarRange, ClipboardList, Newspaper, PhoneCall, Star, Target, Timer, TrendingUp, BriefcaseBusiness, Clapperboard, Coffee, FileSignature, FileText, Folder, FolderKanban, FolderPlus, Gem, Globe, Images, Inbox, KeyRound, Layers, LayoutTemplate, Link2, ListChecks, Megaphone,
  MessageCircleQuestion, MessageSquareQuote, MonitorPlay, MonitorSmartphone, PanelsTopLeft, PencilRuler, Phone, Settings, ShieldCheck, Sun, Users, Wallet, Zap,
} from 'lucide-react';
import { can, type SiteRole } from '@/lib/site/types';

export interface NavItem {
  href: string;
  label: string;
  Icon: typeof Sun;
  exact?: boolean;
  /** `owner` = the business side (CRM). A function = who in the site team may see it. */
  allow: 'owner' | ((r: SiteRole) => boolean);
  /** Another address that belongs to this item. */
  also?: string;
  count?: 'newLeads' | 'portalPending' | 'notices';
}
export interface NavArea { id: string; label: string; Icon: typeof Sun; items: NavItem[]; /** sits next to the search, as an icon */ tool?: boolean }

const all = () => true;

/**
 * Three systems in one frame. CRM: people, work and money. שיווק: who to write to, the stories to post, and what came of it. ניהול האתר: what the site shows and what it sends.
 * שיווק and CRM share the lead: whoever answers there is the same record here (see crm_prospect_sync).
 * They meet in one place: a form sent from the site is listed under טפסים and is the same record as the lead in the CRM.
 */
export const CRM: NavArea[] = [
  { id: 'today', label: 'היום', Icon: Sun, items: [
    { href: '/crm', label: 'היום', Icon: Sun, exact: true, allow: 'owner' },
    { href: '/crm/calendar', label: 'יומן', Icon: CalendarDays, allow: 'owner' },
    { href: '/crm/followup', label: 'למי לחזור', Icon: PhoneCall, allow: 'owner' },
    { href: '/crm/notifications', label: 'התראות', Icon: Bell, allow: 'owner', count: 'notices' },
    { href: '/crm/morning', label: 'סיכום בוקר', Icon: Coffee, allow: 'owner' },
  ] },
  { id: 'leads', label: 'לידים', Icon: Inbox, items: [
    { href: '/crm/leads', label: 'לידים', Icon: Inbox, allow: 'owner', count: 'newLeads' },
    { href: '/crm/quotes', label: 'הצעות מחיר', Icon: FileText, allow: 'owner' },
  ] },
  { id: 'clients', label: 'לקוחות', Icon: Users, items: [
    { href: '/crm/clients', label: 'לקוחות', Icon: Users, allow: 'owner' },
    { href: '/crm/sites', label: 'האתרים שלהם', Icon: Globe, allow: 'owner' },
    { href: '/crm/reviews', label: 'ביקורות', Icon: Star, allow: 'owner' },
    { href: '/crm/files', label: 'קבצים', Icon: Folder, allow: 'owner' },
    { href: '/crm/vault', label: 'סיסמאות', Icon: KeyRound, allow: 'owner' },
  ] },
  { id: 'projects', label: 'פרויקטים', Icon: FolderKanban, items: [
    { href: '/crm/projects', label: 'פרויקטים', Icon: FolderKanban, allow: 'owner' },
    { href: '/crm/tasks', label: 'משימות', Icon: ListChecks, allow: 'owner' },
    { href: '/crm/time', label: 'זמן ורווחיות', Icon: Timer, allow: 'owner' },
    { href: '/crm/templates', label: 'תבניות עבודה', Icon: ClipboardList, allow: 'owner' },
    { href: '/crm/automations', label: 'אוטומציות', Icon: Zap, allow: 'owner' },
  ] },
  { id: 'money', label: 'כספים', Icon: Wallet, items: [
    { href: '/crm/finance', label: 'כספים', Icon: Wallet, allow: 'owner' },
    { href: '/crm/agreements', label: 'הסכמים', Icon: FileSignature, allow: 'owner' },
    { href: '/crm/documents', label: 'מסמכים', Icon: FileText, allow: 'owner' },
  ] },
  { id: 'business', label: 'העסק שלי', Icon: BriefcaseBusiness, items: [
    { href: '/crm/goals', label: 'יעדים', Icon: Target, allow: 'owner' },
    { href: '/crm/reports', label: 'דוחות', Icon: Newspaper, allow: 'owner' },
    { href: '/crm/assets', label: 'נכסים', Icon: Gem, allow: 'owner' },
    { href: '/crm/library', label: 'המסמכים שלי', Icon: Archive, allow: 'owner' },
  ] },
  { id: 'settings', label: 'הגדרות', Icon: Settings, tool: true, items: [{ href: '/crm/settings', label: 'הגדרות', Icon: Settings, allow: 'owner', count: 'portalPending' }] },
];

export const MARKETING: NavArea[] = [
  { id: 'list', label: 'עסקים', Icon: Megaphone, items: [{ href: '/marketing', label: 'עסקים', Icon: Megaphone, exact: true, allow: 'owner' }] },
  { id: 'content', label: 'לוח תוכן', Icon: CalendarRange, items: [{ href: '/marketing/content', label: 'לוח תוכן', Icon: CalendarRange, allow: 'owner' }] },
  { id: 'story', label: 'סטורי', Icon: Clapperboard, items: [{ href: '/marketing/story', label: 'סטורי', Icon: Clapperboard, allow: 'owner' }] },
  { id: 'results', label: 'תוצאות', Icon: BarChart3, items: [
    { href: '/marketing/growth', label: 'צמיחה', Icon: TrendingUp, allow: 'owner' },
    { href: '/marketing/results', label: 'תוצאות פנייה', Icon: BarChart3, allow: 'owner' },
  ] },
];

export const SITE: NavArea[] = [
  { id: 'overview', label: 'סקירה', Icon: PanelsTopLeft, items: [{ href: '/site', label: 'סקירה', Icon: PanelsTopLeft, exact: true, allow: all }] },
  { id: 'forms', label: 'טפסים', Icon: Inbox, items: [
    { href: '/site/leads', label: 'מה נשלח', Icon: Inbox, allow: can.leads, count: 'newLeads' },
    { href: '/site/content/form', label: 'הטופס באתר', Icon: PencilRuler, allow: can.content },
    { href: '/site/quiz', label: 'שאלון התאמה', Icon: ListChecks, allow: can.content },
    { href: '/site/demos', label: 'דמו ללידים', Icon: MonitorPlay, allow: all },
  ] },
  { id: 'pages', label: 'עמודים', Icon: LayoutTemplate, items: [
    { href: '/site/content/home', label: 'דף הבית', Icon: LayoutTemplate, allow: can.content },
    { href: '/site/content/plans', label: 'מסלולים', Icon: Layers, allow: can.content },
    { href: '/site/content/faq', label: 'שאלות ותשובות', Icon: MessageCircleQuestion, allow: can.content },
    { href: '/site/content/contact', label: 'פרטי קשר', Icon: Phone, allow: can.content },
    { href: '/site/media', label: 'תמונות', Icon: Images, allow: can.content },
  ] },
  { id: 'work', label: 'עבודות', Icon: FolderPlus, items: [
    { href: '/site/projects', label: 'פרויקטים באתר', Icon: Images, allow: can.content },
    { href: '/site/showcase', label: 'הוספה מקישור', Icon: Link2, allow: can.content },
    { href: '/site/studio', label: 'הדמיות', Icon: MonitorSmartphone, allow: can.content },
    { href: '/crm/reviews', label: 'ביקורות', Icon: MessageSquareQuote, allow: 'owner' },
  ] },
  { id: 'data', label: 'מי נכנס לאתר', Icon: BarChart3, items: [{ href: '/site/analytics', label: 'מי נכנס לאתר', Icon: BarChart3, allow: can.analytics }] },
  { id: 'settings', label: 'צוות והרשאות', Icon: ShieldCheck, tool: true, items: [{ href: '/site/team', label: 'צוות והרשאות', Icon: ShieldCheck, allow: can.team }] },
];
/** Older editors that were never connected to the public site: no longer in the menu, still open from a direct link. */
const OFFLINE = ['/site/pages', '/site/services', '/site/posts', '/site/settings'];

export interface NavMe { owner: boolean; role: SiteRole | null; name: string }

export type SystemId = 'crm' | 'marketing' | 'site';
export const systemOf = (path: string): SystemId => (under(path, '/site') ? 'site' : under(path, '/marketing') ? 'marketing' : 'crm');

export function areasFor(me: NavMe, system: SystemId): NavArea[] {
  return ({ crm: CRM, marketing: MARKETING, site: SITE })[system].map((g) => ({ ...g, items: g.items.filter((i) => (i.allow === 'owner' ? me.owner : !!me.role && i.allow(me.role))) }))
    .filter((g) => g.items.length);
}
const under = (path: string, href: string) => path === href || path.startsWith(href + '/');
export const isActive = (path: string, it: NavItem) => (it.exact ? path === it.href : under(path, it.href) || (!!it.also && under(path, it.also)));
export const isOffline = (path: string) => OFFLINE.some((h) => under(path, h));
