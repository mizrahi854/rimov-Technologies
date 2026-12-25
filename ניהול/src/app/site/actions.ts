'use server';

import { revalidatePath } from 'next/cache';
import type { ActionResult } from '@/lib/types';
import { LIVE_DEFAULTS } from '@/lib/site/live';
import { DEFAULT_GLOBALS, DEFAULT_PAGES, PAGE_KEYS, SEED_ITEMS, type Data, type ItemType } from '@/lib/site/content';
import { DEFAULT_DEMOS } from '@/lib/site/demos';
import { DEFAULT_QUIZ } from '@/lib/site/quiz';
import type {
  Dashboard,
  DemoLink,
  DocSummary,
  Lead,
  LeadDetail,
  MediaFile,
  SiteDoc,
  SiteItem,
  SiteMe,
  TeamData,
} from '@/lib/site/types';
import { DbError, rpc } from '@/server/session';
import { createSiteUpload, removeSiteFile, SITE_MAX_BYTES, SITE_TYPES, siteMediaUrl } from '@/server/site-media';

const ERR: Record<string, string> = {
  unauthorized: 'אין לך הרשאה לפעולה הזו',
  not_found: 'הפריט כבר לא קיים',
  exists: 'כבר קיים',
  invalid: 'הנתונים לא תקינים',
  unavailable: 'השרת לא זמין כרגע. השינוי טרם נשמר',
};

async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    const code = e instanceof DbError ? e.code : 'unavailable';
    if (!(e instanceof DbError)) console.error('[site action] unexpected error');
    return { ok: false, code, error: ERR[code] ?? ERR.unavailable! };
  }
}

/** A write: on success the phone's cached admin pages are marked stale. */
async function mutate<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  const r = await run(fn);
  if (r.ok) revalidatePath('/site', 'layout');
  return r;
}

const isUuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v);
function uuid(v: unknown) {
  if (!isUuid(v)) throw new DbError('invalid');
  return v;
}
const DOC_KEY = /^[a-z0-9:_-]{2,60}$/;
function docKey(v: unknown) {
  if (typeof v !== 'string' || !DOC_KEY.test(v)) throw new DbError('invalid');
  return v;
}
const TYPES: ItemType[] = ['project', 'service', 'testimonial', 'post'];
function itemType(v: unknown) {
  if (!TYPES.includes(v as ItemType)) throw new DbError('invalid');
  return v as ItemType;
}

// ─── Me & first run ───

export async function getMe() {
  return run(() => rpc<SiteMe | null>('site_me'));
}

/** Loads the starting content (the site's current copy) the first time. Safe to call again. */
export async function ensureSeed() {
  return run(async () => {
    const docs: Record<string, Data> = {};
    for (const k of PAGE_KEYS) docs[k] = DEFAULT_PAGES[k] as unknown as Data;
    for (const [k, v] of Object.entries(DEFAULT_GLOBALS)) docs[k] = v;
    Object.assign(docs, LIVE_DEFAULTS);
    docs.quiz = DEFAULT_QUIZ as unknown as Data;
    docs.demos = { title: 'תבניות הדמיה', ...DEFAULT_DEMOS } as unknown as Data;
    // Live from day one: the content the site shows today, plus the questionnaire and demos
    // (they only appear on the site once linked from it).
    const live = [...Object.keys(LIVE_DEFAULTS), ...PAGE_KEYS.filter((k) => DEFAULT_PAGES[k].live), 'settings', 'nav', 'footer', 'redirects', 'blog', 'quiz', 'demos'];
    return rpc<{ added: number }>('site_seed', { p_docs: docs, p_items: SEED_ITEMS, p_live: live });
  });
}

export async function getDashboard() {
  return run(() => rpc<Dashboard>('site_dashboard'));
}

// ─── Leads ───

export async function listLeads(filter: string, query = '') {
  return run(() => {
    if (!['open', 'new', 'today', 'mine', 'closed', 'all'].includes(filter)) throw new DbError('invalid');
    return rpc<Lead[]>('site_leads_list', { p_filter: filter, p_query: query.slice(0, 120) || null });
  });
}

export async function getLead(id: string) {
  return run(() => rpc<LeadDetail>('site_lead_get', { p_id: uuid(id) }));
}

export async function updateLead(id: string, patch: Partial<Record<'status' | 'ownerId' | 'nextAction' | 'nextActionAt' | 'businessName' | 'contactName' | 'phone' | 'email' | 'industry', string | null>>) {
  return mutate(() => {
    const allowed = ['status', 'ownerId', 'nextAction', 'nextActionAt', 'businessName', 'contactName', 'phone', 'email', 'industry'];
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(patch)) {
      if (!allowed.includes(k)) throw new DbError('invalid');
      clean[k] = v == null ? '' : String(v).slice(0, 400);
    }
    return rpc<LeadDetail>('site_lead_update', { p_id: uuid(id), p_patch: clean });
  });
}

export async function addLeadNote(id: string, kind: 'note' | 'contact', text: string) {
  return mutate(() => rpc<LeadDetail>('site_lead_note', { p_id: uuid(id), p_kind: kind === 'contact' ? 'contact' : 'note', p_text: String(text ?? '').slice(0, 4000) }));
}

export async function createLead(data: { businessName?: string; contactName?: string; phone?: string; email?: string; message?: string; industry?: string; sourceDetail?: string }) {
  return mutate(() => {
    if (!data.phone?.trim() && !data.email?.trim()) throw new DbError('invalid');
    return rpc<LeadDetail>('site_lead_create', { p_data: data });
  });
}

export async function deleteLead(id: string) {
  return mutate(() => rpc<{ deleted: boolean }>('site_lead_delete', { p_id: uuid(id) }));
}

// ─── Docs ───

export async function listDocs() {
  return run(() => rpc<DocSummary[]>('site_docs_list'));
}

export async function getDoc<T = Data>(key: string) {
  return run(() => rpc<SiteDoc<T>>('site_doc_get', { p_key: docKey(key) }));
}

export async function saveDoc<T = Data>(key: string, draft: T) {
  return mutate(() => rpc<SiteDoc<T>>('site_doc_save', { p_key: docKey(key), p_draft: draft as unknown as Data }));
}

export async function publishDoc<T = Data>(key: string) {
  return mutate(() => rpc<SiteDoc<T>>('site_doc_publish', { p_key: docKey(key) }));
}

export async function restoreDoc<T = Data>(key: string, version: number) {
  return mutate(() => rpc<SiteDoc<T>>('site_doc_restore', { p_key: docKey(key), p_version: Math.floor(version) }));
}

export async function getVersion(key: string, version: number) {
  return run(() => rpc<{ version: number; data: Data; at: string; by: string | null } | null>('site_version_get', { p_key: key, p_version: Math.floor(version) }));
}

// ─── Items ───

export async function listItems(type: ItemType) {
  return run(() => rpc<SiteItem[]>('site_items_list', { p_type: itemType(type) }));
}

export async function getItem(id: string) {
  return run(() => rpc<SiteItem>('site_item_get', { p_id: uuid(id) }));
}

export async function saveItem(id: string | null, type: ItemType, draft: Data) {
  return mutate(() => rpc<SiteItem>('site_item_save', { p_id: id ? uuid(id) : null, p_type: itemType(type), p_draft: draft }));
}

export async function publishItem(id: string, live: boolean) {
  return mutate(() => rpc<SiteItem>('site_item_publish', { p_id: uuid(id), p_live: !!live }));
}

export async function restoreItem(id: string, version: number) {
  return mutate(() => rpc<SiteItem>('site_item_restore', { p_id: uuid(id), p_version: Math.floor(version) }));
}

export async function deleteItem(id: string) {
  return mutate(() => rpc<{ deleted: boolean }>('site_item_delete', { p_id: uuid(id) }));
}

export async function arrangeItems(type: ItemType, order: string[], featured: string[]) {
  return mutate(() => rpc<SiteItem[]>('site_items_arrange', { p_type: itemType(type), p_order: order.map(uuid), p_featured: featured.map(uuid) }));
}

// ─── Media ───

const withUrl = (m: MediaFile): MediaFile => ({ ...m, url: siteMediaUrl(m.path) });

export async function listMedia(query = '') {
  return run(async () => (await rpc<MediaFile[]>('site_media_list', { p_query: query.slice(0, 80) || null })).map(withUrl));
}

export async function requestSiteUpload(type: string, size: number) {
  return run(async () => {
    if (!SITE_TYPES[type] || !(size > 0 && size <= SITE_MAX_BYTES)) throw new DbError('invalid');
    return createSiteUpload(type);
  });
}

export async function registerMedia(path: string, name: string, type: string, size: number) {
  return mutate(async () => withUrl(await rpc<MediaFile>('site_media_add', { p_path: path, p_name: name || 'קובץ', p_type: type, p_size: Math.floor(size) })));
}

export async function updateMedia(id: string, name: string, alt: string) {
  return mutate(() => rpc<{ updated: boolean }>('site_media_update', { p_id: uuid(id), p_name: name, p_alt: alt }));
}

export async function deleteMedia(id: string, force = false) {
  return mutate(async () => {
    const r = await rpc<{ deleted: boolean; path?: string; usage?: MediaFile['usage'] }>('site_media_delete', { p_id: uuid(id), p_force: !!force });
    if (r.deleted && r.path) await removeSiteFile(r.path);
    return r;
  });
}

/** Removes an uploaded file that was never registered (cancelled upload). */
export async function discardSiteUpload(path: string) {
  return run(async () => {
    await removeSiteFile(path);
    return true;
  });
}

// ─── Demo links ───

export async function listDemoLinks() {
  return run(() => rpc<DemoLink[]>('site_demo_links_list'));
}

export async function createDemoLink(template: string, business: string, capabilities: string[], leadId?: string | null) {
  return mutate(() => {
    if (!/^[a-z0-9_-]{2,40}$/.test(template) || !business.trim()) throw new DbError('invalid');
    return rpc<{ token: string }>('site_demo_link_create', {
      p_template: template,
      p_business: business.slice(0, 120),
      p_capabilities: capabilities.filter((c) => /^[a-z0-9_-]{1,40}$/.test(c)).slice(0, 20),
      p_lead: leadId ? uuid(leadId) : null,
    });
  });
}

export async function revokeDemoLink(token: string, revoked: boolean) {
  return mutate(() => {
    if (!/^[0-9a-f]{32}$/.test(token)) throw new DbError('invalid');
    return rpc<{ ok: boolean }>('site_demo_link_revoke', { p_token: token, p_revoked: revoked });
  });
}

// ─── Team ───

export async function getTeam() {
  return run(() => rpc<TeamData>('site_members_list'));
}

export async function setMember(email: string, role: string, name = '') {
  return mutate(() => {
    if (!['admin', 'editor', 'sales'].includes(role) || !/^\S+@\S+\.\S+$/.test(email)) throw new DbError('invalid');
    return rpc<TeamData>('site_member_set', { p_email: email, p_role: role, p_name: name || null });
  });
}

export async function removeMember(userId: string) {
  return mutate(() => rpc<TeamData>('site_member_remove', { p_user: uuid(userId) }));
}
