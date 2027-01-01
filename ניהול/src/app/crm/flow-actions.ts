'use server';

import { revalidatePath } from 'next/cache';
import type { BriefQuestion, CrmLead, ProjectKit, Automation } from '@/lib/crm/flow';
import type { PhoneInfo, Prospect, ProspectInput, ProspectStatus } from '@/lib/crm/outreach';
import { cleanQuote, draftQuote, type Quote, type QuoteData, type QuoteSource } from '@/lib/crm/quote';
import type { ProjectDetail } from '@/lib/crm/types';
import type { Lead, LeadStatus, LeadTemp } from '@/lib/site/types';
import { DbError, getUser, rpc } from '@/server/session';
import { peekSite } from '@/server/site-peek';
import { int, mutate, run, text, uuid, uuidOrNull } from './_lib/run';

export interface NavCounts { newLeads: number; latestLeadAt: string | null; today: number; portalPending: number; notices: number }

export async function navCounts() {
  return run(() => rpc<NavCounts>('crm_nav_counts'));
}

// ─── Leads ───

const STATUS: LeadStatus[] = ['new', 'contacted', 'thinking', 'waiting', 'discovery', 'quoting', 'proposal', 'won', 'irrelevant'];

export async function listCrmLeads() {
  return run(() => rpc<CrmLead[]>('crm_leads'));
}
/** One lead or many. Leads that became clients stay as they are (`kept`). */
const ids = (list: string[]) => { if (!Array.isArray(list) || !list.length || list.length > 500) throw new DbError('invalid'); return list.map(uuid); };
export async function setLeadsStatus(list: string[], status: LeadStatus) {
  return mutate(() => {
    if (!STATUS.includes(status) || status === 'won') throw new DbError('invalid');
    return rpc<{ done: number; kept: number }>('crm_leads_status', { p_ids: ids(list), p_status: status });
  });
}
export async function deleteLeads(list: string[]) {
  return mutate(() => rpc<{ done: number; kept: number }>('crm_leads_delete', { p_ids: ids(list) }));
}
/** Leads that never answered and were removed on their own (lead_expire). Kept 30 days. */
export async function restoreLead(id: string) {
  return mutate(() => rpc<{ id: string }>('crm_lead_restore', { p_id: uuid(id) }));
}
export async function setLeadTemp(id: string, temp: LeadTemp | null) {
  return mutate(() => rpc<Lead>('site_lead_temp', { p_id: uuid(id), p_temp: temp ?? '' }));
}
export async function setLeadNext(id: string, action: string, at: string) {
  return mutate(() => rpc<Lead>('site_lead_update', { p_id: uuid(id), p_patch: { nextAction: text(action, 200), nextActionAt: text(at, 40) } }));
}
export async function logLeadCall(id: string, note: string) {
  return mutate(() => rpc<Lead>('site_lead_note', { p_id: uuid(id), p_kind: 'contact', p_text: text(note, 4000) }));
}
export async function addLead(data: { contactName: string; businessName: string; phone: string; message: string; sourceDetail: string }) {
  return mutate(() => {
    if (!data.phone.trim()) throw new DbError('invalid', 'phone');
    return rpc<Lead>('site_lead_create', { p_data: {
      contactName: text(data.contactName, 120), businessName: text(data.businessName, 120), phone: text(data.phone, 40), message: text(data.message, 2000), sourceDetail: text(data.sourceDetail, 120) } });
  });
}
/** Marks the lead as closed and opens the client file. When a similar client exists, asks instead of merging. */
export async function closeLead(id: string, clientId: string | null = null, forceNew = false) {
  const r = await mutate(() => rpc<{ clientId?: string; created?: boolean; already?: boolean; needs?: 'choice' | 'name'; candidates?: { id: string; name: string }[] }>(
    'crm_lead_close', { p_lead: uuid(id), p_client: uuidOrNull(clientId), p_force_new: !!forceNew }));
  if (r.ok) revalidatePath('/site', 'layout');
  return r;
}

// ─── Project kit ───

export async function finishProject(id: string, revision: number) {
  return mutate(() => rpc<ProjectDetail>('crm_project_finish', { p_id: uuid(id), p_revision: int(revision) }));
}
export async function approveOffline(stageId: string) {
  return mutate(() => rpc<ProjectDetail>('crm_stage_approve_offline', { p_stage: uuid(stageId) }));
}
export async function saveBrief(projectId: string, questions: BriefQuestion[]) {
  return mutate(() => {
    if (!Array.isArray(questions) || !questions.length || questions.length > 60) throw new DbError('invalid');
    const clean = questions.map((q) => ({ id: text(q.id, 40), label: text(q.label, 300).trim(), hint: text(q.hint ?? '', 300).trim(), group: text(q.group ?? '', 80).trim(), long: !!q.long }));
    if (clean.some((q) => !q.label || !q.id) || new Set(clean.map((q) => q.id)).size !== clean.length) throw new DbError('invalid');
    return rpc<ProjectKit>('crm_brief_save', { p_project: uuid(projectId), p_questions: clean });
  });
}
export async function markBriefSent(projectId: string) {
  return mutate(() => rpc<ProjectKit>('crm_brief_sent', { p_project: uuid(projectId) }));
}
export async function saveMockups(projectId: string, siteUrl: string, images: string[], itemId: string | null) {
  return mutate(() => {
    if (!Array.isArray(images) || images.length > 12) throw new DbError('invalid');
    return rpc<ProjectKit>('crm_mockups_save', { p_project: uuid(projectId), p_site_url: text(siteUrl, 400), p_mockups: images.map((s) => ({ src: text(s, 300) })), p_item: uuidOrNull(itemId) });
  });
}
export async function askReview(projectId: string, sent: boolean) {
  return mutate(() => rpc<ProjectKit>('crm_review_ask', { p_project: uuid(projectId), p_sent: !!sent }));
}

// ─── Automations ───

export async function setAutomation(key: string, enabled: boolean, days: number) {
  return mutate(() => {
    if (!/^[a-z_]{3,40}$/.test(key) || !Number.isInteger(days) || days < 0 || days > 90) throw new DbError('invalid');
    if (key === 'lead_expire' && days < 7) throw new DbError('invalid');
    return rpc<Automation[]>('crm_automation_set', { p_key: key, p_enabled: !!enabled, p_days: days });
  });
}

// ─── שיווק ───

const LIMIT: Record<keyof ProspectInput, number> = { name: 120, phone: 40, kind: 10, category: 80, city: 80, website: 400, issue: 200, note: 2000, message: 3000, reply: 2000 };
export async function saveProspect(id: string | null, data: ProspectInput) {
  return mutate(() => {
    const clean = Object.fromEntries((Object.keys(LIMIT) as (keyof ProspectInput)[]).filter((k) => data[k] !== undefined).map((k) => [k, text(data[k] ?? '', LIMIT[k])]));
    if ((id === null || 'name' in clean) && !clean.name?.trim()) throw new DbError('invalid');
    return rpc<Prospect>('crm_prospect_save', { p_id: uuidOrNull(id), p_data: clean });
  });
}
export async function setProspectStatus(id: string, status: ProspectStatus) {
  return mutate(() => {
    if (!['ready', 'sent', 'replied', 'no'].includes(status)) throw new DbError('invalid');
    return rpc<Prospect>('crm_prospect_status', { p_id: uuid(id), p_status: status });
  });
}
export async function prospectToLead(id: string) {
  return mutate(() => rpc<Prospect>('crm_prospect_lead', { p_id: uuid(id) }));
}
export async function deleteProspect(id: string) {
  return mutate(() => rpc<{ deleted: boolean }>('crm_prospect_delete', { p_id: uuid(id) }));
}
export async function lookupPhone(phone: string) {
  return run(() => rpc<PhoneInfo>('crm_phone_lookup', { p_phone: text(phone, 40) }));
}
export async function peekProspectSite(url: string) {
  return run(async () => {
    if (!(await getUser()) || !(await rpc('crm_me'))) throw new DbError('unauthorized');
    return peekSite(text(url, 400));
  });
}

// ─── Price quote of a lead ───

/** Writes the draft from what is known about the lead. A quote that already exists is left as it is. */
export async function prepareQuote(lead: string) {
  return mutate(async () => {
    const src = await rpc<QuoteSource>('crm_quote_get', { p_lead: uuid(lead) });
    return rpc<Quote>('crm_quote_save', { p_lead: uuid(lead), p_data: draftQuote(src) as never, p_new: true });
  });
}
export async function saveQuote(lead: string, data: QuoteData) {
  return mutate(() => rpc<Quote>('crm_quote_save', { p_lead: uuid(lead), p_data: cleanQuote(data) as never, p_new: false }));
}
/** Saves and turns the link on; `sent` also moves the lead to "קיבלו הצעה". */
export async function sendQuote(lead: string, data: QuoteData, sent: boolean) {
  return mutate(async () => {
    await rpc('crm_quote_save', { p_lead: uuid(lead), p_data: cleanQuote(data) as never, p_new: false });
    return rpc<Quote>('crm_quote_send', { p_lead: uuid(lead), p_sent: sent === true });
  });
}
