'use server';

import type { CalSource, NoticeRules, ReviewsAll, SiteIdea, WorkTemplate } from '@/lib/crm/os';
import type { Project } from '@/lib/crm/types';
import { rpc } from '@/server/session';
import { mutate, run, text, uuid, uuidOrNull } from './_lib/run';

type Ok = { ok: true };
type Id = { id: string };
type Data = Record<string, unknown>;

// ─── Calendar ───
export async function saveEvent(id: string | null, data: Data) { return mutate(() => rpc<Id>('crm_event_save', { p_id: uuidOrNull(id), p_data: data })); }
export async function deleteEvent(id: string, day: string | null) { return mutate(() => rpc<Ok>('crm_event_delete', { p_id: uuid(id), p_day: day })); }
export async function moveItem(source: CalSource, id: string, from: string, to: string) { return mutate(() => rpc<Ok>('crm_calendar_move', { p_source: source, p_id: uuid(id), p_from: text(from, 10), p_to: text(to, 10) })); }
export async function setFeed(on: boolean) { return mutate(() => rpc<{ feed: string | null }>('crm_calendar_feed_set', { p_on: !!on })); }

// ─── Notifications ───
export async function actNotice(id: string | null, act: 'read' | 'unread' | 'snooze', until: string | null = null) { return mutate(() => rpc<{ open: number }>('crm_notification_act', { p_id: uuidOrNull(id), p_act: act, p_until: until })); }
export async function saveNoticeRules(rules: NoticeRules) { return mutate(() => rpc<NoticeRules>('crm_notify_rules', { p_rules: rules })); }

// ─── Goals ───
export async function saveGoal(id: string | null, data: Data) { return mutate(() => rpc<Id>('crm_goal_save', { p_id: uuidOrNull(id), p_data: data })); }
export async function markGoal(id: string, day: string, value: number) { return mutate(() => rpc<Ok>('crm_goal_mark', { p_id: uuid(id), p_day: text(day, 10), p_value: value })); }
export async function saveMetric(metric: string, day: string, value: number) { return mutate(() => rpc<Ok>('crm_metric_set', { p_metric: text(metric, 40), p_day: text(day, 10), p_value: value })); }

// ─── Reviews ───
export async function importReviews(list: Data[], publish: boolean, stats: { rating: number; total: number } | null) { return mutate(() => rpc<{ added: number; known: number }>('crm_reviews_import', { p_list: list, p_publish: !!publish, p_stats: stats })); }
export async function setReview(id: string, data: Data) { return mutate(() => rpc<Ok>('crm_review_set', { p_id: uuid(id), p_data: data })); }
export async function saveReviewRules(rules: ReviewsAll['rules']) { return mutate(() => rpc<ReviewsAll['rules']>('crm_review_rules', { p_rules: rules })); }
/** Makes (or finds) the client's link. */
export async function reviewLink(client: string, project: string | null = null) { return mutate(() => rpc<{ id: string; token: string }>('crm_review_request', { p_client: uuid(client), p_project: uuidOrNull(project) })); }
export async function reviewSent(id: string, channel: 'whatsapp' | 'email' | 'link') { return mutate(() => rpc<Id>('crm_review_request', { p_client: null, p_id: uuid(id), p_channel: channel })); }

// ─── Time ───
export async function startTimer(project: string) { return mutate(() => rpc<Ok>('crm_time_start', { p_project: uuid(project) })); }
export async function stopTimer(note = '') { return mutate(() => rpc<Ok>('crm_time_stop', { p_note: text(note, 500) })); }
export async function saveTime(id: string | null, data: { projectId: string; day: string; minutes: number; note: string }) { return mutate(() => rpc<Id>('crm_time_save', { p_id: uuidOrNull(id), p_data: data })); }
export async function deleteTime(id: string) { return mutate(() => rpc<Ok>('crm_time_delete', { p_id: uuid(id) })); }

// ─── Leads ───
export async function saveDeal(id: string, data: { dealAgorot?: number | ''; chance?: number | ''; lostReason?: string }) { return mutate(() => rpc<Ok>('crm_lead_deal', { p_id: uuid(id), p_data: data })); }
export async function leadHistory(id: string) { return run(() => rpc<{ at: string; kind: string; text: string | null; body: Data }[]>('crm_lead_history', { p_id: uuid(id) })); }

// ─── Projects and sites ───
export async function saveProjectExtra(id: string, data: Data) { return mutate(() => rpc<Project>('crm_project_extra', { p_id: uuid(id), p_data: data })); }
export async function runTemplate(id: string) { return mutate(() => rpc<{ added: number }>('crm_project_template_run', { p_id: uuid(id) })); }
export async function saveTemplate(kind: string, data: Omit<WorkTemplate, 'kind'>) { return mutate(() => rpc<Ok>('crm_work_template_save', { p_kind: text(kind, 20), p_data: data })); }
export async function siteIdea(site: string, id: string | null, data: Data) { return mutate(() => rpc<SiteIdea[]>('crm_site_idea', { p_site: uuid(site), p_id: uuidOrNull(id), p_data: data })); }
export async function saveBackup(site: string, day: string, note: string) { return mutate(() => rpc<Ok>('crm_site_backup', { p_site: uuid(site), p_day: text(day, 10), p_note: text(note, 200) })); }

// ─── Marketing and reports ───
export async function saveContent(id: string | null, data: Data) { return mutate(() => rpc<Id>('crm_content_save', { p_id: uuidOrNull(id), p_data: data })); }
export async function saveCampaign(id: string | null, data: Data) { return mutate(() => rpc<Id>('crm_campaign_save', { p_id: uuidOrNull(id), p_data: data })); }
export async function makeReport(period: 'week' | 'month', from: string) { return mutate(() => rpc<Id>('crm_report_make', { p_period: period, p_from: text(from, 10) })); }
