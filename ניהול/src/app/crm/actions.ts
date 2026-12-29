'use server';

import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { renderDocumentBody } from '@/lib/crm/doc-render';
import type { Morning } from '@/lib/crm/morning';
import type {
  Business, Charge, ClientDetail, Contact, DocBlock, DocumentDetail, FileRow, Finance, PortalAccount, ProjectDetail, Reminder,
  SearchHit, ShelfItem, SiteDetail, Task, Template, TimelineEntry,
} from '@/lib/crm/types';
import { CRM_MAX_BYTES, CRM_TYPES, inspectUploaded, uploadTarget } from '@/server/crm-files';
import { probe } from '@/server/crm-monitor';
import { MIN_PASSWORD } from '@/server/crm-vault-crypto';
import {
  vaultAccess, vaultArchive, vaultList, vaultLock, vaultPut, vaultRecover, vaultReset, vaultSetup, vaultUnlock,
} from '@/server/crm-vault';
import { portalSendReset } from '@/server/portal-auth';
import { DbError, rpc } from '@/server/session';
import { int, mutate, run, text, uuid, uuidOrNull } from './_lib/run';

type J = Record<string, unknown>;
const obj = (v: unknown): J => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new DbError('invalid');
  return v as J;
};

// ─── Clients & contacts ───

export async function saveClient(id: string | null, revision: number | null, data: J) {
  return mutate(() => rpc<{ id: string }>('crm_client_save', { p_id: uuidOrNull(id), p_revision: revision, p_data: obj(data) }));
}
export async function archiveClient(id: string, archived: boolean) {
  return mutate(() => rpc('crm_client_archive', { p_id: uuid(id), p_archived: !!archived }));
}
export async function saveContact(clientId: string, id: string | null, data: J) {
  return mutate(() => rpc<Contact>('crm_contact_save', { p_client: uuid(clientId), p_id: uuidOrNull(id), p_data: obj(data) }));
}
export async function archiveContact(id: string) {
  return mutate(() => rpc('crm_contact_archive', { p_id: uuid(id) }));
}
export async function addTimeline(clientId: string, kind: string, note: string, projectId: string | null = null) {
  return mutate(() => rpc<TimelineEntry[]>('crm_timeline_add', { p_client: uuid(clientId), p_kind: text(kind, 30), p_note: note ? text(note) : null, p_project: uuidOrNull(projectId) }));
}
export async function getClient(id: string) {
  return run(() => rpc<ClientDetail>('crm_client_get', { p_id: uuid(id) }));
}

// ─── Lead conversion (called from ניהול האתר) ───

export async function convertLead(leadId: string, opts: { clientId?: string | null; businessName?: string | null; forceNew?: boolean } = {}) {
  return mutate(() => rpc<{ clientId?: string; created?: boolean; already?: boolean; needs?: 'choice' | 'name'; candidates?: { id: string; name: string }[]; suggestion?: string }>(
    'crm_lead_convert', { p_lead: uuid(leadId), p_client: uuidOrNull(opts.clientId), p_business_name: opts.businessName ? text(opts.businessName, 120) : null, p_force_new: !!opts.forceNew }));
}
export async function leadLink(leadId: string) {
  return run(() => rpc<{ clientId: string; clientName: string; convertedAt: string } | null>('crm_lead_link', { p_lead: uuid(leadId) }));
}

// ─── Projects ───

export async function createProject(clientId: string, kind: string, title: string, priceAgorot: number | null, dueOn: string | null, scope: string | null) {
  return mutate(() => rpc<ProjectDetail>('crm_project_create', {
    p_client: uuid(clientId), p_kind: text(kind, 20), p_title: text(title, 120), p_price_agorot: priceAgorot, p_due_on: dueOn || null, p_scope: scope || null }));
}
export async function updateProject(id: string, revision: number, patch: J) {
  return mutate(() => rpc<ProjectDetail>('crm_project_update', { p_id: uuid(id), p_revision: int(revision), p_patch: obj(patch) }));
}
export async function moveProject(id: string, revision: number, key: string) {
  return mutate(() => rpc<ProjectDetail>('crm_project_move', { p_id: uuid(id), p_revision: int(revision), p_key: text(key, 30) }));
}
export async function updateStage(stageId: string, patch: J) {
  return mutate(() => rpc<ProjectDetail>('crm_stage_update', { p_stage: uuid(stageId), p_patch: obj(patch) }));
}
export async function archiveProject(id: string) {
  return mutate(() => rpc('crm_project_archive', { p_id: uuid(id) }));
}
export async function saveTemplate(kind: string, title: string, stages: unknown[]) {
  return mutate(() => rpc<Template[]>('crm_template_save', { p_kind: text(kind, 20), p_title: text(title, 80), p_stages: stages }));
}

// ─── Tasks & reminders ───

export async function saveTask(id: string | null, revision: number | null, data: J) {
  return mutate(() => rpc<Task>('crm_task_save', { p_id: uuidOrNull(id), p_revision: revision, p_data: obj(data) }));
}
export async function setTaskStatus(id: string, status: string, dueAt: string | null = null) {
  return mutate(() => rpc<Task>('crm_task_status', { p_id: uuid(id), p_status: text(status, 20), p_due_at: dueAt }));
}
export async function toggleChecklist(itemId: string, checked: boolean) {
  return mutate(() => rpc<Task>('crm_checklist_toggle', { p_item: uuid(itemId), p_checked: !!checked }));
}
export async function saveReminder(data: J) {
  return mutate(() => rpc<Reminder>('crm_reminder_save', { p_data: obj(data) }));
}
export async function reminderAct(id: string, action: 'done' | 'cancel' | 'snooze', until: string | null = null) {
  return mutate(() => rpc<Reminder>('crm_reminder_act', { p_id: uuid(id), p_action: action, p_until: until }));
}

// ─── Search ───

export async function search(q: string) {
  return run(() => rpc<SearchHit[]>('crm_search', { p_q: text(q, 80) }));
}

// ─── Files ───

export async function beginUpload(meta: { name: string; mime: string; bytes: number; clientId?: string | null; projectId?: string | null; taskId?: string | null }) {
  return run(async () => {
    if (!CRM_TYPES[meta.mime]) throw new DbError('invalid', 'type');
    if (!(meta.bytes > 0 && meta.bytes <= CRM_MAX_BYTES)) throw new DbError('invalid', 'size');
    const f = await rpc<FileRow & { objectKey: string }>('crm_file_begin', { p_data: {
      name: text(meta.name, 200), mime: meta.mime, bytes: meta.bytes,
      clientId: uuidOrNull(meta.clientId), projectId: uuidOrNull(meta.projectId), taskId: uuidOrNull(meta.taskId) } });
    const target = await uploadTarget(f.objectKey);
    return { id: f.id, ...target };
  });
}
export async function finishUpload(id: string) {
  return mutate(async () => {
    const key = await pendingKey(uuid(id));
    const got = await inspectUploaded(key);
    if (!got) throw new DbError('invalid', 'size');
    return rpc<FileRow>('crm_file_ready', { p_id: id, p_bytes: got.bytes, p_sha256: got.sha256 });
  });
}
async function pendingKey(id: string) {
  const r = await rpc<{ objectKey: string }>('crm_file_access_pending', { p_id: id });
  return r.objectKey;
}
export async function setFile(id: string, action: 'share' | 'hide' | 'archive') {
  return mutate(() => rpc<FileRow>('crm_file_set', { p_id: uuid(id), p_action: action }));
}

// ─── Assets and docs of the business ───

export async function saveIncome(id: string | null, data: J) {
  return mutate(() => rpc<{ id: string }>('crm_income_save', { p_id: uuidOrNull(id), p_data: obj(data) }));
}
export async function tagCharge(chargeId: string, category: string, projectId: string | null) {
  return mutate(() => rpc('crm_charge_tag', { p_id: uuid(chargeId), p_category: text(category, 20), p_project: uuidOrNull(projectId) }));
}
export async function setGoal(agorot: number | null) {
  return mutate(() => rpc('crm_finance_goal', { p_agorot: agorot === null ? null : int(agorot) }));
}
export async function saveFont(id: string | null, data: J) {
  return mutate(() => rpc<{ id: string }>('crm_font_save', { p_id: uuidOrNull(id), p_data: obj(data) }));
}

export async function saveShelf(id: string | null, data: J) {
  return mutate(() => rpc<ShelfItem>('crm_shelf_save', { p_id: uuidOrNull(id), p_data: obj(data) }));
}

// ─── Morning summary ───

export async function setMorning(data: { at?: string; enabled?: boolean; story?: boolean; reel?: boolean; next?: boolean }) {
  return mutate(() => rpc<Morning>('crm_morning_set', { p_data: obj(data) }));
}

// ─── Approvals ───

export async function sendDraft(projectId: string, d: { stageId: string | null; fileId: string | null; link: string; message: string }) {
  return mutate(() => {
    let link = text(d.link, 1000).trim();
    if (link) {
      if (!/^https?:\/\//i.test(link)) link = `https://${link}`;
      let u: URL;
      try { u = new URL(link); } catch { throw new DbError('invalid', 'draft_link'); }
      if (u.protocol !== 'https:' || !u.hostname.includes('.') || u.username) throw new DbError('invalid', 'draft_link');
      link = u.href;
    }
    return rpc('crm_draft_send', { p_project: uuid(projectId), p_stage: uuidOrNull(d.stageId), p_file: uuidOrNull(d.fileId), p_link: link || null, p_message: text(d.message, 2000) || null });
  });
}
export async function setChangeRequest(id: string, done: boolean, reply: string | null) {
  return mutate(() => rpc('crm_change_request_set', { p_id: uuid(id), p_done: !!done, p_reply: reply ? text(reply, 1000) : null }));
}

// ─── Portal accounts ───

export async function linkAccount(accountId: string, contactId: string, perms: { finance: boolean; approve: boolean; sign: boolean }) {
  return mutate(() => rpc<PortalAccount[]>('crm_portal_link', { p_account: uuid(accountId), p_contact: uuid(contactId),
    p_finance: !!perms.finance, p_approve: !!perms.approve, p_sign: !!perms.sign }));
}
export async function unlinkMembership(id: string) {
  return mutate(() => rpc<PortalAccount[]>('crm_portal_unlink', { p_membership: uuid(id) }));
}
export async function accountAct(id: string, action: 'block' | 'unblock' | 'delete') {
  return mutate(() => rpc<PortalAccount[]>('crm_portal_account_act', { p_account: uuid(id), p_action: action }));
}
export async function sendAccountReset(id: string) {
  return run(async () => {
    const email = await rpc<string>('crm_portal_reset_requested', { p_account: uuid(id) });
    const r = await portalSendReset(email);
    if (!r.ok) throw new DbError('unavailable');
    return { sent: true };
  });
}

// ─── Sites ───

export async function saveSite(id: string | null, revision: number | null, data: J) {
  return mutate(() => rpc<{ id: string }>('crm_site_save', { p_id: uuidOrNull(id), p_revision: revision, p_data: obj(data) }));
}
export async function saveAsset(siteId: string, id: string | null, data: J) {
  return mutate(() => rpc<SiteDetail>('crm_asset_save', { p_site: uuid(siteId), p_id: uuidOrNull(id), p_data: obj(data) }));
}
export async function deleteAsset(id: string) {
  return mutate(() => rpc<SiteDetail>('crm_asset_delete', { p_id: uuid(id) }));
}
export async function addMaintenance(siteId: string, data: J) {
  return mutate(() => rpc<SiteDetail>('crm_maintenance_add', { p_site: uuid(siteId), p_data: obj(data) }));
}
export async function publishMaintenance(id: string, publish: boolean, summary: string | null) {
  return mutate(() => rpc<SiteDetail>('crm_maintenance_publish', { p_id: uuid(id), p_publish: !!publish, p_client_summary: summary }));
}
export async function suggestionAct(id: string, action: 'task' | 'snooze' | 'dismiss', reason: string | null = null) {
  return mutate(() => rpc<SiteDetail>('crm_suggestion_act', { p_id: uuid(id), p_action: action, p_reason: reason }));
}
/** "בדוק עכשיו": a real HTTPS request from this server, recorded as a check. */
export async function checkSiteNow(siteId: string, url: string, path: string) {
  return mutate(async () => {
    const r = await probe(text(url, 300), text(path, 200));
    return rpc<SiteDetail>('crm_monitor_record', { p_site: uuid(siteId), p_category: r.category, p_status: r.status, p_ms: r.ms, p_detail: r.detail });
  });
}
/** New scheduler token; shown once. Only its sha256 is stored. */
export async function rotateMonitorToken() {
  return mutate(async () => {
    const token = randomBytes(24).toString('base64url');
    await rpc('crm_monitor_token_set', { p_token_sha256: createHash('sha256').update(token).digest('hex') });
    return { token };
  });
}

// ─── Money ───

export async function saveCharge(data: J) {
  return mutate(() => rpc<Charge>('crm_charge_save', { p_data: obj(data) }));
}
export async function cancelCharge(id: string, reason: string) {
  return mutate(() => rpc<Charge>('crm_charge_cancel', { p_id: uuid(id), p_reason: text(reason, 300) }));
}
export async function recordPayment(chargeId: string, amountAgorot: number, happenedAt: string, method: string, reference: string | null, note: string | null, operationKey: string) {
  return mutate(() => rpc<Charge>('crm_payment_record', { p_charge: uuid(chargeId), p_amount_agorot: int(amountAgorot), p_happened_at: happenedAt,
    p_method: text(method, 20), p_reference: reference, p_note: note, p_operation_key: uuid(operationKey) }));
}
export async function reversePayment(paymentId: string, reason: string, operationKey: string) {
  return mutate(() => rpc<Charge>('crm_payment_reverse', { p_payment: uuid(paymentId), p_reason: text(reason, 300), p_operation_key: uuid(operationKey) }));
}
export async function saveRetainer(id: string | null, data: J) {
  return mutate(() => rpc<Finance>('crm_retainer_save', { p_id: uuidOrNull(id), p_data: obj(data) }));
}
export async function saveBusiness(data: J) {
  return mutate(() => rpc<Business>('crm_business_save', { p_data: obj(data) }));
}

// ─── Documents ───

export async function createDocument(data: J) {
  return mutate(() => rpc<DocumentDetail>('crm_document_create', { p_data: obj(data) }));
}
export async function saveDocument(id: string, revision: number, title: string, blocks: DocBlock[]) {
  return mutate(() => rpc<DocumentDetail>('crm_document_save', { p_id: uuid(id), p_revision: int(revision), p_title: text(title, 160), p_blocks: blocks }));
}
/**
 * Renders the frozen content on the server from the database's own data, hashes it, and publishes.
 * If anything fails after this point the document stays a draft and can be published again
 * without consuming a second number.
 */
export async function publishDocument(id: string, revision: number, recipients: { membershipId: string; purpose: 'signer' | 'reader' }[]) {
  return mutate(async () => {
    const d = await rpc<DocumentDetail>('crm_document_get', { p_id: uuid(id) });
    if (d.revision !== revision) throw new DbError('conflict');
    const html = renderDocumentBody(d.kind, d.title, d.version.blocks, d.data);
    const sha = createHash('sha256').update(html, 'utf8').digest('hex');
    return rpc<DocumentDetail>('crm_document_publish', { p_id: id, p_revision: revision, p_html_sha256: sha, p_snapshot: d.data,
      p_recipients: recipients.map((r) => ({ membershipId: uuid(r.membershipId), purpose: r.purpose === 'signer' ? 'signer' : 'reader' })) });
  });
}
export async function supersedeDocument(id: string) {
  return mutate(() => rpc<DocumentDetail>('crm_document_supersede', { p_id: uuid(id) }));
}
export async function cancelDocument(id: string, reason: string) {
  return mutate(() => rpc<DocumentDetail>('crm_document_cancel', { p_id: uuid(id), p_reason: text(reason, 300) }));
}
export async function saveDocTemplate(kind: string, title: string, blocks: DocBlock[]) {
  return mutate(() => rpc('crm_doc_template_save', { p_kind: text(kind, 30), p_title: text(title, 120), p_blocks: blocks }));
}

// ─── Vault ───

export async function vaultSetupAction(password: string, confirm: string, withRecovery: boolean) {
  return mutate(async () => {
    if (password !== confirm) throw new DbError('invalid', 'mismatch');
    if (password.length < MIN_PASSWORD) throw new DbError('invalid', 'password_short');
    return vaultSetup(password, !!withRecovery);
  });
}
export async function vaultUnlockAction(password: string) {
  return mutate(() => vaultUnlock(text(password, 500)));
}
export async function vaultRecoverAction(recoveryKey: string, password: string) {
  return mutate(() => vaultRecover(text(recoveryKey, 200), text(password, 500)));
}
export async function vaultLockAction() {
  return mutate(() => vaultLock());
}
export async function vaultListAction() {
  return run(() => vaultList());
}
export async function vaultPutAction(id: string | null, secret: { title: string; username: string; url: string; password: string; notes: string },
                                     clientId: string | null, siteId: string | null) {
  return run(async () => {
    const s = { title: text(secret.title, 120).trim(), username: text(secret.username, 200), url: text(secret.url, 300),
                password: text(secret.password, 500), notes: text(secret.notes, 2000) };
    if (!s.title) throw new DbError('invalid');
    return { id: await vaultPut(uuidOrNull(id), s, uuidOrNull(clientId), uuidOrNull(siteId)) };
  });
}
export async function vaultRevealAction(id: string, action: 'reveal' | 'copy') {
  return run(() => vaultAccess(uuid(id), action === 'copy' ? 'copy' : 'reveal'));
}
export async function vaultArchiveAction(id: string) {
  return run(() => vaultArchive(uuid(id)));
}
export async function vaultResetAction(confirm: string) {
  return mutate(() => vaultReset(text(confirm, 40)));
}

export async function newOperationKey() {
  return randomUUID();
}

// ─── Expenses (invoices received) ───

export async function saveExpense(id: string, data: J) {
  return mutate(() => rpc('crm_expense_save', { p_id: uuid(id), p_data: obj(data) }));
}
export async function addExpense(data: J) {
  return mutate(() => rpc('crm_expense_add', { p_data: obj(data) }));
}
/** A new Gmail connection. The token is returned once; the database keeps only its hash. */
export async function connectExpenses() {
  return mutate(async () => {
    const token = randomBytes(32).toString('base64url');
    await rpc('crm_expense_token_set', { p_token: token });
    return { token };
  });
}
