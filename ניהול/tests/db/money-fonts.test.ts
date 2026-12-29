import { randomUUID } from 'node:crypto';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, expect, it } from 'vitest';
import { summary } from '@/lib/crm/money';
import type { Expenses, Fonts, Ledger } from '@/lib/crm/types';
import { localRpc, openLocalDb, type LocalAuth } from '@/server/db/pglite';

let db: PGlite; let OWNER: LocalAuth; let OTHER: LocalAuth;
const rpc = <T = any>(auth: LocalAuth, fn: string, args: Record<string, unknown> = {}) => localRpc<T>(db, auth, fn, args); // eslint-disable-line @typescript-eslint/no-explicit-any
const code = async (p: Promise<unknown>) => { try { await p; return 'ok'; } catch (e) { return (e as { code?: string }).code ?? 'err'; } };
const user = async (email: string): Promise<LocalAuth> => ({ role: 'authenticated',
  userId: (await db.query<{ id: string }>('insert into auth.users (email, email_confirmed_at) values ($1, now()) returning id', [email])).rows[0]!.id });

beforeAll(async () => {
  db = await openLocalDb(undefined, path.resolve(import.meta.dirname, '../..'));
  OWNER = await user('owner@rimov.test'); OTHER = await user('other@rimov.test');
  await rpc(OWNER, 'site_me'); await rpc(OWNER, 'crm_me');
}, 120_000);

const money = async () => summary(await rpc<Ledger>(OWNER, 'crm_ledger'), (await rpc<Expenses>(OWNER, 'crm_expenses')).items);

it('counts every shekel once, whichever way it arrived', async () => {
  const c = await rpc(OWNER, 'crm_client_save', { p_id: null, p_revision: null, p_data: { name: 'לקוח' } });
  const today = (await rpc<Ledger>(OWNER, 'crm_ledger')).today;
  const charge = await rpc(OWNER, 'crm_charge_save', { p_data: { clientId: c.id, title: 'אתר תדמית', amountAgorot: 300000, dueOn: today } });
  expect(await money()).toMatchObject({ total: 0, waiting: 300000 });
  await rpc(OWNER, 'crm_payment_record', { p_charge: charge.id, p_amount_agorot: 100000, p_happened_at: new Date().toISOString(), p_method: 'bit', p_reference: null, p_note: null, p_operation_key: randomUUID() });
  expect(await money()).toMatchObject({ total: 100000, waiting: 200000, month: 100000, change: null });

  const typed = await rpc(OWNER, 'crm_income_save', { p_id: null, p_data: { title: 'אתר שפיתחתי', amountAgorot: 100000, status: 'expected', category: 'site', date: '' } });
  expect(await money()).toMatchObject({ total: 100000, expected: 100000 });
  await rpc(OWNER, 'crm_income_save', { p_id: typed.id, p_data: { status: 'received' } });
  expect(await money()).toMatchObject({ total: 200000, expected: 0, month: 100000, undated: 1 });

  await rpc(OWNER, 'crm_expense_add', { p_data: { vendor: 'אחסון', issuedOn: today, amountAgorot: 5000, currency: 'ILS', method: 'card', note: 'שנתי', clientId: c.id, projectId: '' } });
  expect(await money()).toMatchObject({ spentMonth: 5000, profitMonth: 95000 });
  expect((await rpc(OWNER, 'crm_expenses')).items[0]).toMatchObject({ method: 'card', note: 'שנתי', clientId: c.id, projectId: null });

  await rpc(OWNER, 'crm_charge_tag', { p_id: charge.id, p_category: 'system', p_project: null });
  const l = await rpc<Ledger>(OWNER, 'crm_ledger');
  expect(l.entries.filter((e) => e.chargeId === charge.id).map((e) => e.category)).toEqual(['system', 'system']);

  await rpc(OWNER, 'crm_income_save', { p_id: typed.id, p_data: { archived: true } });
  await rpc(OWNER, 'crm_finance_goal', { p_agorot: 1000000 });
  expect((await rpc<Ledger>(OWNER, 'crm_ledger')).goalAgorot).toBe(1000000);
  expect((await money()).total).toBe(100000);
});

it('keeps fonts, with their projects, license and source', async () => {
  const f = await rpc(OWNER, 'crm_file_begin', { p_data: { name: 'Michal-Bold.woff2', mime: 'font/woff2', bytes: 900 } });
  expect(f.objectKey).toMatch(/\.woff2$/);
  expect(await code(rpc(OWNER, 'crm_font_save', { p_id: null, p_data: { family: 'Michal', fileId: f.id } }))).toBe('22023');
  await rpc(OWNER, 'crm_file_ready', { p_id: f.id, p_bytes: 900 });
  const saved = await rpc(OWNER, 'crm_font_save', { p_id: null, p_data: { family: 'Michal', weight: 700, fileId: f.id, license: 'שלי', source: 'https://example.test' } });
  await rpc(OWNER, 'crm_font_save', { p_id: saved.id, p_data: { projectIds: [], style: 'display' } });
  expect((await rpc<Fonts>(OWNER, 'crm_fonts_list')).fonts[0]).toMatchObject({ family: 'Michal', weight: 700, style: 'display', license: 'שלי', file: { name: 'Michal-Bold.woff2' } });
  await rpc(OWNER, 'crm_font_save', { p_id: saved.id, p_data: { archived: true } });
  expect((await rpc<Fonts>(OWNER, 'crm_fonts_list')).fonts).toHaveLength(0);
});

it('keeps everyone else out', async () => {
  for (const [fn, args] of [['crm_ledger', {}], ['crm_income_save', { p_id: null, p_data: {} }], ['crm_finance_goal', { p_agorot: 5 }], ['crm_fonts_list', {}]] as const) {
    expect(await code(rpc(OTHER, fn, args))).toBe('42501');
    expect(await code(rpc({ role: 'anon' }, fn, args))).not.toBe('ok');
  }
});
