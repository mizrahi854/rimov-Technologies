import { describe, expect, it } from 'vitest';
import { toIcs } from '@/lib/crm/ics';
import { addMonths, advice, byGroup, draftFor, goalState, monthGrid, parseMinutes, profit, reportCsv, spanOf, weekOf, type Followup, type Goal, type Report, type TimeProject } from '@/lib/crm/os';

const goal = (o: Partial<Goal>): Goal => ({ id: 'g', title: 'יעד', scope: 'business', period: 'year', startsOn: '2027-01-01', endsOn: '2027-12-31', metric: 'income', unit: 'ils', target: 1000, note: null, achievedAt: null, archivedAt: null, value: 0, start: 0, series: null, ...o });
const report = (o: Partial<Report['data']> = {}): Report => ({ id: 'r', period: 'week', startsOn: '2027-03-07', endsOn: '2027-03-13', createdAt: '2027-03-14T05:00:00Z', data: {
  income: 1000, expenses: 250, dealsClosed: 0, newLeads: 1, lostLeads: 0, openQuotes: 0, pipelineAgorot: 0, projectsDone: [], upcoming: [], tasksNext: 0, lateTasks: [], unpaid: [], careClients: 0, mrr: 0, hours: 0, reviews: 0, reviewsAsked: 0, sitesDown: 0,
  marketing: { from: '', to: '', visits: 0, visitors: 0, channels: [], leads: 0, siteLeads: 0, won: 0, sources: [], published: 1, reach: 0 }, instagram: null, goals: [], before: { income: 0, expenses: 0, dealsClosed: 0, newLeads: 0, hours: 0, reviews: 0 }, ...o } });

describe('dates', () => {
  it('builds weeks from Sunday and months that keep the last day', () => {
    expect(weekOf('2027-01-01')[0]).toBe('2026-12-27');
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    const g = monthGrid('2027-02-10');
    expect(g[0]![0]).toBe('2027-01-31');
    expect(g.flat()).toContain('2027-02-28');
  });
  it('knows the span of every goal period', () => {
    expect(spanOf('quarter', '2027-05-09')).toEqual(['2027-04-01', '2027-06-30']);
    expect(spanOf('month', '2028-02-03')).toEqual(['2028-02-01', '2028-02-29']);
  });
});

describe('goals', () => {
  it('does not forecast a year from its first days', () => expect(goalState(goal({ value: 5 }), '2027-01-02')).toMatchObject({ forecast: null, status: 'ok' }));
  it('sees a lag and a forecast from the pace', () => {
    const s = goalState(goal({ value: 200 }), '2027-07-02');
    expect(s.status).toBe('behind');
    expect(s.forecast).toBeGreaterThan(390);
    expect(s.forecast).toBeLessThan(410);
    expect(s.left).toBe(800);
  });
  it('counts a level from where the year started', () => expect(goalState(goal({ metric: 'instagram_followers', unit: 'count', start: 500, value: 1000, target: 2000 }), '2027-04-30').status).toBe('ok'));
  it('marks done and missed', () => {
    expect(goalState(goal({ value: 1000 }), '2027-02-01').status).toBe('done');
    expect(goalState(goal({ value: 999 }), '2028-01-01').status).toBe('missed');
  });
});

describe('time and profit', () => {
  const p = (o: Partial<TimeProject>): TimeProject => ({ id: 'p', title: 't', kind: 'brand', status: 'active', clientId: 'c', clientName: 'לקוח', priceAgorot: null, plannedMinutes: null, minutes: 0, receivedAgorot: 0, waitingAgorot: 0, expensesAgorot: 0, ...o });
  it('reads hours the way people write them', () => expect(['2:30', '2.5', '45 דק', '', 'x', '0'].map(parseMinutes)).toEqual([150, 150, 45, null, null, null]));
  it('never adds waiting money to the profit', () => expect(profit(p({ receivedAgorot: 10000, waitingAgorot: 90000, expensesAgorot: 2000, minutes: 120, plannedMinutes: 60 }))).toEqual({ net: 8000, margin: 80, perHour: 4000, over: 60 }));
  it('groups without losing an agora', () => expect(byGroup([p({ receivedAgorot: 1 }), p({ receivedAgorot: 2 })], (x) => x.kind)[0]).toMatchObject({ receivedAgorot: 3, n: 2 }));
});

describe('follow-up drafts', () => {
  const f = (o: Partial<Followup>): Followup => ({ kind: 'quote', type: 'lead', id: 'l', name: 'דנה כהן', business: null, phone: null, email: null, since: '2027-01-01', action: null, amountAgorot: null, lastContactAt: null, path: '/', last: null, ...o });
  it('greets by first name and adds the link', () => expect(draftFor(f({}), { quote: 'https://x.test/q' })).toMatch(/^היי דנה,[\s\S]*https:\/\/x\.test\/q$/));
  it('never copies the internal summary into the message', () => expect(draftFor(f({ kind: 'due', last: 'לקוח קשה', action: 'לבדוק אם יש תקציב' }))).not.toMatch(/קשה|תקציב/));
});

describe('report', () => {
  it('recommends only what the numbers show', () => {
    expect(advice(report())).toEqual([]);
    expect(advice(report({ newLeads: 0, lateTasks: ['לשלוח טיוטה'] })).map((a) => a.href)).toEqual(['/crm/tasks', '/marketing']);
  });
  it('exports a sheet that cannot run formulas', () => {
    const csv = reportCsv(report({ goals: [{ title: 'x"y', unit: 'count', target: 2, value: 1, startsOn: '2027-01-01', endsOn: '2027-12-31' }] }));
    expect(csv).toContain('"יעד: x""y"');
    expect(csv).toContain('"הכנסות","10.00"');
  });
});

describe('calendar feed', () => {
  it('writes lines a calendar app accepts', () => {
    const ics = toIcs([{ key: 'event:1:2027-01-05', title: 'פגישה, עם; לקוח '.repeat(8), day: '2027-01-05', endDay: '2027-01-05', at: '2027-01-05T08:00:00Z', endsAt: null, place: null, clientName: null, path: '/', done: false },
      { key: 'project:2', title: 'מסירה', day: '2027-01-31', endDay: '2027-01-31', at: null, endsAt: null, place: null, clientName: 'לקוח', path: '/', done: true }], '2027-01-01T00:00:00Z');
    expect(ics).toContain('DTSTART:20270105T080000Z\r\nDTEND:20270105T090000Z');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270131\r\nDTEND;VALUE=DATE:20270201');
    expect(ics).toContain('\\,');
    expect(Math.max(...ics.split('\r\n').map((l) => new TextEncoder().encode(l).length))).toBeLessThanOrEqual(75);
  });
});
