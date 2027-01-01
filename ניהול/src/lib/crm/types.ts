/* Shapes returned by the crm_* SQL functions (camelCase JSON). */

export type ClientStatus = 'active' | 'retainer' | 'finished' | 'inactive';
export type ProjectKind = 'brand' | 'shop' | 'crm' | 'landing' | 'automation' | 'maintenance' | 'other';
export type ProjectStatus = 'draft' | 'active' | 'waiting_client' | 'done' | 'cancelled';
export type StageStatus = 'pending' | 'in_progress' | 'waiting_client' | 'done' | 'skipped';
export type StageKey = 'spec' | 'design' | 'design_approval' | 'dev' | 'content' | 'qa' | 'launch' | 'care';
export type TaskStatus = 'open' | 'in_progress' | 'waiting_client' | 'done' | 'cancelled';
export type DocKind = 'quote' | 'agreement' | 'maintenance_annex' | 'payment_notice';
export type DocStatus = 'draft' | 'sent' | 'viewed' | 'signed' | 'cancelled';

export interface Contact {
  id: string; clientId: string; name: string; email: string | null; phone: string | null; phoneDisplay: string | null;
  roleTitle: string | null; primary: boolean;
}

export interface Client {
  id: string; createdAt: string; updatedAt: string; revision: number; name: string; status: ClientStatus;
  industry: string | null; source: string | null; idKind: string | null; legalId: string | null; address: string | null;
  notes: string | null; tags: string[]; archivedAt: string | null;
  primaryContact?: Contact | null; openProjects?: number; openTasks?: number;
}

export interface Stage {
  id: string; position: number; key: StageKey; label: string; status: StageStatus; dueOn: string | null;
  needsApproval: boolean; required: boolean; skipReason: string | null; publishedAt: string | null;
  startedAt: string | null; finishedAt: string | null;
}

export interface Flag { code: 'overdue' | 'stalled' | 'waiting'; label: string; since?: string; reason?: string }

export interface Project {
  id: string; clientId: string; clientName: string; kind: ProjectKind; title: string; scope: string | null; status: ProjectStatus;
  priceAgorot: number | null; dueOn: string | null; publishedAt: string | null; lastProgressAt: string; waitReason: string | null;
  revision: number; createdAt: string; archivedAt: string | null; currentStage: Stage | null; stageCount: number; stagesDone: number;
  flags: Flag[];
  startsOn: string | null; doneOn: string | null; plannedMinutes: number | null; demoUrl: string | null; liveUrl: string | null;
  handover: { label: string; doneAt: string | null }[]; tasksTotal: number; tasksDone: number;
}

export interface ChecklistItem { id: string; label: string; required: boolean; checked: boolean }

export interface Task {
  id: string; clientId: string | null; clientName: string | null; projectId: string | null; projectTitle: string | null;
  stageId: string | null; siteId: string | null; assigneeContactId: string | null; assigneeName: string | null;
  title: string; description: string | null; status: TaskStatus; dueAt: string | null; publishedAt: string | null;
  completedAt: string | null; completedByKind: 'owner' | 'portal' | null; revision: number; overdue: boolean; checklist: ChecklistItem[];
}

export interface Reminder {
  id: string; label: string; kind: 'call' | 'followup' | 'task' | 'other'; dueAt: string; state: string; taskId: string | null;
  clientId: string | null; clientName: string | null; projectId: string | null; siteId: string | null;
}

export interface TimelineEntry {
  id: string; at: string; kind: string; source: 'crm' | 'lead' | 'portal' | 'system'; by: string | null; note: string | null;
  projectId?: string | null; siteId?: string | null; leadId?: string; body?: Record<string, unknown>;
}

export interface LeadRef {
  leadId: string; convertedAt: string; status: string; source: string; message: string | null; nextAction: string | null;
  nextActionAt: string | null; hasQuiz: boolean;
}

export interface FileRow {
  id: string; createdAt: string; clientId: string | null; clientName: string | null; projectId: string | null; projectTitle: string | null;
  siteId: string | null; taskId: string | null; name: string; mime: string; bytes: number; state: string; visibility: 'internal' | 'client';
  uploadedByKind: string;
}

export interface Approval {
  id: string; stageId: string; version: number; fileId: string | null; fileName: string | null; mime: string | null; linkUrl: string | null; fileSha256: string | null; message: string | null;
  state: 'draft' | 'open' | 'approved' | 'changes' | 'replaced'; publishedAt: string | null; createdAt: string;
  decision: { outcome: 'approved' | 'changes'; reason: string | null; by: string; at: string } | null;
}

/** A change the client asked for from the portal, outside a specific draft. */
export interface ChangeRequest { id: string; at: string; by: string; body: string; reply: string | null; doneAt: string | null }

export interface ClientDetail extends Client {
  contacts: Contact[]; projects: Project[]; tasks: Task[]; reminders: Reminder[]; leads: LeadRef[]; timeline: TimelineEntry[];
}

export interface ProjectDetail extends Project {
  stages: Stage[]; tasks: Task[]; contacts: Contact[]; timeline: { id: string; at: string; kind: string; by: string; note: string | null }[];
}

export interface Template { id: string; kind: ProjectKind; title: string; version: number; stages: { key: StageKey; label: string; needsApproval?: boolean; required?: boolean }[] }

export interface SiteAsset {
  id: string; kind: 'domain' | 'hosting' | 'ssl'; label: string; provider: string | null; renewOn: string | null;
  payer: 'studio' | 'client' | 'unknown' | null; autoRenew: boolean | null; lastVerifiedAt: string | null; source: string; daysLeft: number | null;
  siteId?: string; siteName?: string; clientName?: string;
}

export interface Site {
  id: string; clientId: string; clientName: string; projectId: string | null; projectTitle: string | null; name: string; url: string;
  platform: string; githubUrl: string | null; vercelProject: string | null; lifecycle: 'building' | 'live' | 'paused' | 'archived';
  health: 'unknown' | 'up' | 'suspect' | 'down' | 'limited'; monitorEnabled: boolean; monitorPath: string; plan: 'none' | 'basic' | 'full';
  maintenanceStartedAt: string | null; maintenanceUntil: string | null; lastProbeAt: string | null; lastServiceAt: string | null;
  publishedAt: string | null; revision: number; monitorStale: boolean; daysSinceUpdate: number | null;
  nextRenewal: { kind: string; label: string; renewOn: string; payer: string } | null; missingDates: number;
  openIncident: { openedAt: string; cause: string } | null;
  sslExpiresOn: string | null; backupOn: string | null; backupNote: string | null; hosting: string | null;
  domain: { label: string; provider: string | null; renewOn: string | null } | null; avgMs: number | null; uptime: number | null; checks: number;
  ideas: number; openTasks: number; care: { monthlyAgorot: number; state: 'paid' | 'late' | 'open' | null } | null;
}

export interface MaintenanceEntry {
  id: string; kind: string; performedAt: string; title: string; internalNotes: string | null; clientSummary: string | null;
  publishedAt: string | null; countsAsUpdate: boolean; fileId: string | null;
}

export interface Suggestion { id: string; title: string; state: string; evidence: Record<string, unknown>; observedAt: string; snoozedUntil: string | null; taskId: string | null }

export interface SiteDetail extends Omit<Site, 'checks'> {
  assets: SiteAsset[]; maintenance: MaintenanceEntry[]; suggestions: Suggestion[];
  checks: { at: string; category: 'ok' | 'fail' | 'limited'; status: number | null; ms: number | null; detail: string | null; worker: string }[];
  checkCounts: { total: number; fail: number }; incidents: { openedAt: string; closedAt: string | null; cause: string }[]; tasks: Task[];
}

export interface Payment { id: string; kind: 'receipt' | 'reversal'; amountAgorot: number; at: string; method: string; reference: string | null;
  note: string | null; reversesId: string | null; reversed: boolean; noticeId: string | null }

export interface Charge {
  id: string; clientId: string; clientName: string; projectId: string | null; projectTitle: string | null; stageId: string | null;
  retainerId: string | null; periodMonth: string | null; title: string; amountAgorot: number; dueOn: string; cancelledAt: string | null;
  cancelReason: string | null; publishedAt: string | null; paidAgorot: number; balanceAgorot: number;
  status: 'open' | 'partial' | 'paid' | 'cancelled'; late: boolean; payments: Payment[];
}

export interface Retainer { id: string; clientId: string; clientName: string; siteId: string | null; name: string; monthlyAgorot: number;
  billingDay: number; startsOn: string; endsOn: string | null; state: string; scope: string | null; publishedAt: string | null }

export interface Finance { year: number; charges: Charge[]; retainers: Retainer[]; months: { month: string; receivedAgorot: number }[];
  openAgorot: number; lateAgorot: number }

export interface Business {
  displayName: string; legalName: string | null; legalId: string | null; signerName: string | null; signerTitle: string | null;
  address: string | null; email: string | null; phone: string | null; website: string | null;
  registrationStatus: 'none' | 'osek_patur' | 'osek_murshe' | 'company'; paymentNoticeEnabled: boolean; signingEnabled: boolean;
  reviewedAt: string | null; reviewedNote: string | null; updatedAt: string;
}

export interface DocBlock { id: string; type: 'heading' | 'paragraph' | 'list' | 'amounts' | 'signature' | 'notice'; title?: string; text?: string; items?: string[] }

export interface DocumentRow {
  id: string; clientId: string; clientName: string; projectId: string | null; projectTitle: string | null; siteId: string | null;
  paymentEventId: string | null; kind: DocKind; title: string; status: DocStatus; number: string | null; needsSignature: boolean;
  revision: number; createdAt: string; updatedAt: string; cancelledReason: string | null; supersedesId: string | null; signedAt: string | null;
}

export type DocData = Record<string, string | number | { title: string; amount: string; due: string }[] | undefined>;

export interface DocumentDetail extends DocumentRow {
  version: { id: string; version: number; blocks: DocBlock[]; frozenAt: string | null; htmlSha256: string | null };
  data: DocData; missing: string[]; business: Business;
  contacts: { membershipId: string; contactName: string; email: string; canSign: boolean; canFinance: boolean }[];
  recipients: { id: string; purpose: 'signer' | 'reader'; contactName: string; publishedAt: string; firstViewedAt: string | null; revokedAt: string | null }[];
  signature: { signedAt: string; signer: Record<string, string>; preSignSha256: string; evidenceSha256: string; consentVersion: string; method: string; device: string | null } | null;
  versions: { id: string; version: number; frozenAt: string | null }[];
  restrictions: { signingEnabled: boolean; paymentNoticeEnabled: boolean; canPublish: boolean };
}

export interface PortalAccount {
  id: string; email: string; displayName: string; state: 'unverified' | 'pending' | 'active' | 'blocked' | 'deleted'; createdAt: string;
  verifiedAt: string | null; hasLogin: boolean;
  memberships: { id: string; clientId: string; clientName: string; contactId: string; contactName: string; contactEmail: string | null;
    canFinance: boolean; canApprove: boolean; canSign: boolean; approvedAt: string }[];
  suggestions: { contactId: string; contactName: string; clientId: string; clientName: string }[];
}

export interface Dashboard {
  generatedAt: string; sitesDown: Site[]; overdue: Task[];
  today: { reminders: Reminder[]; tasks: Task[]; leadCalls: { id: string; name: string; nextAction: string | null; at: string; phone: string | null }[] };
  newLeads: { id: string; name: string; source: string; createdAt: string; message: string | null; phone: string | null }[];
  wonNotConverted: { id: string; name: string }[];
  stuck: Project[];
  money: { late: Charge[]; dueSoon: Charge[] };
  renewals: SiteAsset[]; missingRenewalDates: number; maintenance: Site[];
  clientUpdates: { id: string; at: string; clientId: string; clientName: string; note: string; kind: string; projectId: string | null }[];
  portalPending: number;
}

export interface SearchHit { type: 'client' | 'project' | 'task' | 'file' | 'site' | 'document'; id: string; title: string; sub: string | null }

/* Portal */
export interface PortalMe {
  id: string; state: PortalAccount['state']; displayName: string; email: string;
  clients: { clientId: string; clientName: string; contactName: string; canFinance: boolean; canApprove: boolean; canSign: boolean }[];
}
export interface PortalTask { id: string; title: string; description: string | null; status: TaskStatus; dueAt: string | null; projectId: string | null;
  projectTitle: string | null; completedAt: string | null; checklist: ChecklistItem[] }
export interface PortalProject { id: string; title: string; kind: ProjectKind; status: ProjectStatus; dueOn: string | null; waitReason: string | null;
  stages: { id: string; label: string; status: StageStatus; dueOn: string | null; needsApproval: boolean }[] }
export interface PortalHome {
  clientName: string; permissions: { finance: boolean; approve: boolean; sign: boolean };
  waiting: { tasks: PortalTask[]; approvals: { id: string; version: number; stageLabel: string; projectTitle: string; publishedAt: string }[];
    documents: { id: string; title: string; number: string }[] };
  projects: PortalProject[];
  updates: { id: string; siteName: string; title: string; summary: string; at: string }[];
}

export type Expense = { id: string; vendor: string; subject: string | null; issuedOn: string; amountAgorot: number | null; currency: 'ILS' | 'USD' | 'EUR'; status: 'pending' | 'approved'; category: ExpenseKind; fileName: string | null; hasFile: boolean; files: { id: string; name: string | null }[]; method: string | null; note: string | null; clientId: string | null; projectId: string | null };
export type ExpenseKind = 'subscription' | 'domain' | 'other';
export interface ShelfItem {
  id: string; area: 'asset' | 'doc'; category: string; title: string; note: string | null; url: string | null; renewsOn: string | null;
  amountAgorot: number | null; currency: 'ILS' | 'USD' | 'EUR'; period: 'month' | 'year' | 'once' | null; pinned: boolean; createdAt: string;
  file: { id: string; name: string; mime: string; bytes: number } | null;
}
export type Expenses = { items: Expense[]; connectedAt: string | null; lastSyncAt: string | null };

export type IncomeStatus = 'expected' | 'agreed' | 'received';
export type IncomeCategory = 'site' | 'system' | 'care' | 'promo' | 'other';
/** One line of income. `source`: a recorded payment, the open part of a charge, or one the owner typed in. */
export interface LedgerEntry {
  id: string; source: 'payment' | 'charge' | 'manual'; status: IncomeStatus; amountAgorot: number; date: string | null;
  title: string; category: IncomeCategory; method: string | null; note: string | null;
  clientId: string | null; clientName: string | null; projectId: string | null; projectTitle: string | null; chargeId: string | null;
}
export interface Ledger {
  today: string; goalAgorot: number | null; recurringAgorot: number; entries: LedgerEntry[];
  clients: { id: string; name: string }[]; projects: { id: string; name: string; clientId: string }[];
}
export interface Font {
  id: string; family: string; weight: number; italic: boolean; variable: boolean; style: 'sans' | 'serif' | 'display' | 'script' | 'mono';
  license: string | null; source: string | null; projectIds: string[]; createdAt: string; file: { id: string; name: string; bytes: number };
}
export interface Fonts { fonts: Font[]; projects: { id: string; name: string }[] }
