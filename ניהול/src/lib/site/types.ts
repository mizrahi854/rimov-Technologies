import type { Data, ItemType } from './content';

export type SiteRole = 'admin' | 'editor' | 'sales';

export interface SiteMe {
  id: string;
  email: string;
  name: string | null;
  role: SiteRole;
}

export const ROLE_LABEL: Record<SiteRole, string> = { admin: 'מנהל', editor: 'עורך תוכן', sales: 'מכירות' };

export const can = {
  leads: (r: SiteRole) => r === 'admin' || r === 'sales',
  content: (r: SiteRole) => r === 'admin' || r === 'editor',
  team: (r: SiteRole) => r === 'admin',
  demoLinks: (r: SiteRole) => r === 'admin' || r === 'sales',
  analytics: (r: SiteRole) => r === 'admin' || r === 'sales',
};

export type LeadStatus = 'new' | 'contacted' | 'discovery' | 'quoting' | 'proposal' | 'thinking' | 'waiting' | 'won' | 'irrelevant';
export type LeadTemp = 'hot' | 'warm' | 'cold';
export type LeadSource = 'contact' | 'service' | 'quiz' | 'manual';

export const STATUSES: { id: LeadStatus; label: string }[] = [
  { id: 'new', label: 'חדש' },
  { id: 'contacted', label: 'נוצר קשר' },
  { id: 'discovery', label: 'בטיפול' },
  { id: 'quoting', label: 'הכנת הצעת מחיר' },
  { id: 'proposal', label: 'קיבלו הצעה' },
  { id: 'thinking', label: 'חושבים על זה' },
  { id: 'waiting', label: 'בהמתנה' },
  { id: 'won', label: 'נסגר בהצלחה' },
  { id: 'irrelevant', label: 'לא רלוונטי' },
];
export const STATUS_LABEL = Object.fromEntries(STATUSES.map((s) => [s.id, s.label])) as Record<LeadStatus, string>;

export const SOURCE_LABEL: Record<LeadSource, string> = {
  contact: 'טופס יצירת קשר',
  service: 'עמוד שירות',
  quiz: 'שאלון והדמיה',
  manual: 'נפתחה ידנית',
};

export interface Lead {
  id: string;
  createdAt: string;
  updatedAt: string;
  source: LeadSource;
  sourceDetail: string | null;
  businessName: string | null;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  message: string | null;
  industry: string | null;
  needs: string[];
  quizVersion: number | null;
  demoToken: string | null;
  status: LeadStatus;
  temp?: LeadTemp | null;
  ownerId: string | null;
  ownerEmail: string | null;
  nextAction: string | null;
  nextActionAt: string | null;
  page?: string | null;
  channel?: string | null;
  referrer?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  firstReplyAt: string | null;
}

export interface LeadEvent {
  id: number;
  at: string;
  by: string | null;
  kind: 'created' | 'note' | 'status' | 'owner' | 'next' | 'contact' | 'edit';
  body: Record<string, unknown>;
}

export interface LeadDetail extends Lead {
  events: LeadEvent[];
  quiz: {
    answers: Record<string, string | string[]>;
    result: { capabilities?: string[]; discovery?: string[]; industryLabel?: string | null; template?: string } | null;
    version: number | null;
    startedAt: string;
    completedAt: string | null;
    demoSeenAt: string | null;
    questions: { id: string; title: string; questions: { id: string; label: string; type: string; options: { id: string; label: string }[] }[] }[] | null;
  } | null;
  demo: { token: string; template: string; businessName: string; capabilities: string[]; views: number; lastViewedAt: string | null; revokedAt: string | null } | null;
  team: { id: string; email: string; name: string | null }[];
}

export interface Dashboard {
  role: SiteRole;
  leads: {
    new: number;
    newToday: number;
    awaiting: number;
    today: number;
    overdue: number;
    open: number;
    won30: number;
    byStatus: Partial<Record<LeadStatus, number>>;
    bySource: Partial<Record<LeadSource, number>>;
    series: { day: string; n: number }[];
    attention: Lead[];
  } | null;
  quiz: { started: number; completed: number; sawDemo: number; requestedCall: number };
  content: { drafts: number; projects: number; services: number; media: number };
}

export interface VersionRef {
  id: number;
  version: number;
  at: string;
  by: string | null;
}

export interface SiteDoc<T = Data> {
  key: string;
  draft: T;
  published: T | null;
  publishedAt: string | null;
  version: number;
  dirty: boolean;
  updatedAt: string;
  updatedBy: string | null;
  versions: VersionRef[];
}

export interface DocSummary {
  key: string;
  title: string | null;
  publishedAt: string | null;
  version: number;
  dirty: boolean;
  updatedAt: string;
  updatedBy: string | null;
}

export interface SiteItem {
  id: string;
  type: ItemType;
  draft: Data;
  published: Data | null;
  publishedAt: string | null;
  version: number;
  sort: number;
  featured: boolean;
  dirty: boolean;
  createdAt: string;
  updatedAt: string;
  updatedBy: string | null;
  versions?: VersionRef[];
}

export interface MediaFile {
  id: string;
  path: string;
  name: string;
  type: string;
  size: number;
  alt: string;
  createdAt: string;
  createdBy: string | null;
  usage: { kind: 'doc' | 'item'; key: string; title: string }[];
  url?: string;
}

export interface DemoLink {
  token: string;
  template: string;
  businessName: string;
  capabilities: string[];
  createdAt: string;
  createdBy: string | null;
  revokedAt: string | null;
  views: number;
  lastViewedAt: string | null;
  leadId: string | null;
  leadName: string | null;
}

export interface TeamData {
  members: { id: string; email: string; name: string | null; role: SiteRole; createdAt: string }[];
  audit: { id: number; at: string; by: string | null; action: string; target: string | null; detail: Record<string, unknown> }[];
}

export const AUDIT_LABEL: Record<string, string> = {
  'team.bootstrap': 'הפך למנהל הראשון',
  'team.role': 'שינה הרשאה',
  'team.remove': 'הסיר מהצוות',
  'doc.publish': 'פרסם',
  'doc.restore': 'שחזר גרסה',
  'item.create': 'יצר',
  'item.publish': 'פרסם',
  'item.unpublish': 'הסתיר מהאתר',
  'item.delete': 'מחק',
  'items.arrange': 'שינה סדר',
  'media.upload': 'העלה קובץ',
  'media.delete': 'מחק קובץ',
  'demo.link_create': 'יצר קישור להדמיה',
  'demo.link_revoke': 'ביטל קישור להדמיה',
  'demo.link_restore': 'החזיר קישור להדמיה',
  'lead.delete': 'מחק פנייה',
  'content.seed': 'טען תוכן התחלתי',
};
