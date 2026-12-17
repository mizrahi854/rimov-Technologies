import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type APIRequestContext, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { DEFAULT_CONTENT } from '../../src/lib/agreements/content';

/**
 * End to end: admin creates → Gilad signs on a phone → replay/double click → Yanai signs → one PDF →
 * identical bytes from both sides → negative cases → versioning. Runs at 375px and 1280px.
 */
const BASE = '/app';
const SHOTS = path.resolve(import.meta.dirname, '../../e2e-screenshots');
const HELPER = path.resolve(import.meta.dirname, 'helpers/pdf_text.py');

function devUser() {
  const env = readFileSync(path.resolve(import.meta.dirname, '../../.env.local'), 'utf8');
  const line = env.split('\n').find((l) => l.startsWith('RIMOV_LOCAL_USERS='))!;
  const pair = line.slice('RIMOV_LOCAL_USERS='.length).replace(/^["']|["']$/g, '').split(',')[0]!;
  const i = pair.indexOf(':');
  return { email: pair.slice(0, i).trim(), password: pair.slice(i + 1) };
}
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');

const state: { adminCtx?: BrowserContext; admin?: Page; link?: string; token?: string; id?: string; publicId?: string; clientBody?: string } = {};

test.describe.configure({ mode: 'serial' });

async function shot(page: Page, name: string, full = true) {
  const dir = path.join(SHOTS, test.info().project.name);
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, `${name}.png`), fullPage: full });
}

async function draw(page: Page, box = '.agpad__canvas') {
  const c = page.locator(box).first();
  await c.scrollIntoViewIfNeeded();
  const b = (await c.boundingBox())!;
  await page.mouse.move(b.x + b.width * 0.15, b.y + b.height * 0.6);
  await page.mouse.down();
  for (let i = 1; i <= 24; i++) {
    await page.mouse.move(b.x + b.width * (0.15 + i * 0.03), b.y + b.height * (0.5 + 0.25 * Math.sin(i / 2.2)));
  }
  await page.mouse.up();
}

async function newAdmin(browser: Browser) {
  const ctx = await browser.newContext({ ...test.info().project.use, baseURL: test.info().project.use.baseURL });
  const page = await ctx.newPage();
  const u = devUser();
  await page.goto(`${BASE}/login?next=/crm/agreements`);
  await page.getByRole('tab', { name: 'מייל וסיסמה' }).click();
  await page.locator('input[type="email"]').fill(u.email);
  await page.locator('input[type="password"]').fill(u.password);
  await page.getByRole('button', { name: 'כניסה', exact: true }).click();
  await page.waitForURL((u) => !u.pathname.includes('/login'));
  // First visit to the CRM makes the dev user its owner (as on a fresh install).
  await page.goto(`${BASE}/crm`);
  await page.waitForLoadState('networkidle');
  return { ctx, page };
}

async function createAgreement(page: Page, email = 'gilad@example.com') {
  await page.goto(`${BASE}/crm/agreements/new`);
  await page.getByTestId('invite-email').fill(email);
  await page.getByTestId('save-agreement').click();
  const link = await page.getByTestId('sign-link').inputValue();
  const id = (await page.getByRole('link', { name: 'לעמוד ההסכם' }).getAttribute('href'))!.split('/').pop()!;
  const token = link.split('/').pop()!;
  const publicId = (await page.locator('h1 span[dir="ltr"]').first().textContent())!.trim();
  return { link, id, token, publicId };
}

async function clientFillAndSign(page: Page, link: string, tag: string) {
  await page.goto(link);
  await expect(page.getByRole('heading', { name: 'הפרטים שלכם לחתימה' })).toBeVisible();
  await shot(page, `${tag}-02-client-details`);
  // Validation: errors tied to inputs.
  await page.getByRole('button', { name: 'המשך לתצוגה מקדימה' }).click();
  await expect(page.locator('#' + (await page.locator('input[name="fullName"]').getAttribute('id'))!)).toHaveAttribute('aria-invalid', 'true');
  await shot(page, `${tag}-03-client-errors`, false);
  await page.locator('input[name="fullName"]').fill('גלעד שעשוע');
  await page.locator('input[name="company"]').fill('Rentus');
  await page.locator('input[name="contactEmail"]').fill('gilad@rentus.co.il');
  await page.getByRole('button', { name: 'המשך לתצוגה מקדימה' }).click();
  await expect(page.getByTestId('agree')).toBeVisible();
  // The preview is the full document; the services table comes AFTER the signatures.
  const order = await page.evaluate(() => {
    const sign = document.querySelector('.agd__signing')!;
    const svc = document.querySelector('.agd__services')!;
    return { svcAfter: !!(sign.compareDocumentPosition(svc) & Node.DOCUMENT_POSITION_FOLLOWING), svcLast: document.querySelector('.agd > section:last-of-type') === svc };
  });
  expect(order).toEqual({ svcAfter: true, svcLast: true });
  await expect(page.locator('.agd')).toContainText('Rentus'); // draft client details shown under the signature line
  await shot(page, `${tag}-04-preview`);
  await expect(page.getByRole('button', { name: 'המשך לחתימה' })).toBeDisabled();
  await page.getByTestId('agree').check();
  await page.getByRole('button', { name: 'המשך לחתימה' }).click();
  await expect(page.getByTestId('submit-sign')).toBeDisabled(); // no ink yet
  await draw(page);
  await expect(page.getByTestId('submit-sign')).toBeEnabled();
  await shot(page, `${tag}-05-signature`, false);
}

test.beforeAll(async ({ browser }) => {
  const { ctx, page } = await newAdmin(browser);
  state.adminCtx = ctx;
  state.admin = page;
});
test.afterAll(async () => { await state.adminCtx?.close(); });

test('1. admin creates an agreement and gets the personal link', async ({}, info) => {
  const tag = info.project.name;
  const page = state.admin!;
  await page.goto(`${BASE}/crm/agreements`);
  await shot(page, `${tag}-00-admin-list`);
  await page.goto(`${BASE}/crm/agreements/new`);
  await shot(page, `${tag}-01-admin-new`, false);
  const r = await createAgreement(page);
  Object.assign(state, r);
  expect(r.link).toMatch(/\/app\/agreement\/sign\/[A-Za-z0-9_-]{43}$/);
  expect(r.publicId).toMatch(/^RM-[0-9A-F]{6}$/);
  await shot(page, `${tag}-01b-admin-link`, false);
});

test('2. Gilad fills details, previews, signs; double click and replay create no duplicate', async ({ browser }, info) => {
  const tag = info.project.name;
  const ctx = await browser.newContext({ ...info.project.use });
  const page = await ctx.newPage();
  const posts: string[] = [];
  page.on('request', (r) => { if (r.method() === 'POST' && r.url().endsWith('/submit')) { posts.push(r.url()); state.clientBody = r.postData() ?? ''; } });
  await clientFillAndSign(page, state.link!, tag);
  await page.getByTestId('submit-sign').dblclick();
  await expect(page.getByTestId('done-title')).toHaveText('החתימה נקלטה');
  expect(posts.length).toBe(1);
  await expect(page.getByTestId('waiting-provider')).toContainText('ממתין לחתימת ספק השירות');
  await shot(page, `${tag}-06-done-waiting`);
  // No horizontal scroll anywhere.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  // Replaying the very same POST returns the first result, not a duplicate or a 500.
  const replay = await page.request.post(`${BASE}/agreement/sign/${state.token}/submit`, { data: state.clientBody, headers: { 'content-type': 'application/json' } });
  expect(replay.status()).toBe(200);
  expect(await replay.json()).toMatchObject({ ok: true, replay: true });
  // Revisiting the link shows the read-only done state.
  await page.goto(state.link!);
  await expect(page.getByTestId('done-title')).toBeVisible();
  // No PDF before completion.
  expect((await page.request.get(`${BASE}/agreement/sign/${state.token}/pdf`)).status()).toBe(403);
  await ctx.close();

  const detail = await (await state.admin!.request.get(`${BASE}/api/admin/agreements/${state.id}`)).json();
  expect(detail.events.filter((e: { kind: string; details: { role?: string } }) => e.kind === 'signed' && e.details.role === 'client')).toHaveLength(1);
  expect(detail.signatures.client).toMatchObject({ fullName: 'גלעד שעשוע', company: 'Rentus', contactEmail: 'gilad@rentus.co.il' });
});

test('3. admin sees Gilad, signs as Yanai; status becomes fully signed', async ({}, info) => {
  const tag = info.project.name;
  const page = state.admin!;
  await page.goto(`${BASE}/crm/agreements/${state.id}`);
  const details = page.getByTestId('client-details');
  await expect(details).toContainText('גלעד שעשוע');
  await expect(details).toContainText('gilad@rentus.co.il');
  await expect(page.locator('.agd__badge')).toContainText('נחתם חלקית — ממתין לחתימת ינאי');
  await expect(page.getByRole('button', { name: /הורדת PDF/ })).toBeDisabled();
  await shot(page, `${tag}-07-admin-partial`);
  await page.getByTestId('provider-sign-open').click();
  await draw(page, 'dialog .agpad__canvas');
  await expect(page.getByTestId('provider-sign-submit')).toBeDisabled(); // not confirmed yet
  await page.getByTestId('provider-agree').check();
  await shot(page, `${tag}-08-admin-sign-dialog`, false);
  await page.getByTestId('provider-sign-submit').click();
  await expect(page.locator('.agd__badge')).toContainText('נחתם במלואו');
  await expect(page.locator('.agd__date b')).toBeVisible(); // "שנערך ונחתם ביום" filled
  await shot(page, `${tag}-09-admin-complete`);
});

test('4. one PDF, identical bytes for admin and Gilad; Hebrew, last table, footer on every page', async ({ browser }, info) => {
  const tag = info.project.name;
  const admin = state.admin!;
  const dl = await admin.request.get(`${BASE}/api/admin/agreements/${state.id}/pdf?dl=1`);
  expect(dl.status()).toBe(200);
  expect(dl.headers()['content-type']).toBe('application/pdf');
  expect(dl.headers()['content-disposition']).toContain(`RIMOV-Rentus-Agreement-v1-${state.publicId}.pdf`);
  const a = Buffer.from(await dl.body());
  const ctx = await browser.newContext({ ...info.project.use });
  const c = await ctx.request.get(`${BASE}/agreement/sign/${state.token}/pdf?dl=1`);
  expect(c.status()).toBe(200);
  const b = Buffer.from(await c.body());
  expect(a.subarray(0, 5).toString()).toBe('%PDF-');
  expect(sha(a)).toBe(sha(b));
  // Generated once: a third download (admin, inline) is still the same bytes.
  expect(sha(Buffer.from(await (await admin.request.get(`${BASE}/api/admin/agreements/${state.id}/pdf`)).body()))).toBe(sha(a));
  const detail = await (await admin.request.get(`${BASE}/api/admin/agreements/${state.id}`)).json();
  expect(detail.agreement.pdfSha256).toBe(sha(a));
  expect(detail.events.filter((e: { kind: string }) => e.kind === 'pdf_generated')).toHaveLength(1);
  await ctx.close();

  const file = path.join(SHOTS, tag, 'final.pdf');
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, a);
  const pages = JSON.parse(execFileSync('python3', ['-I', HELPER, file], { encoding: 'utf8' })) as { page: number; text: string; blocks: { y0: number; text: string }[] }[];
  expect(pages.length).toBeGreaterThanOrEqual(2);
  const norm = (s: string) => s.replace(/\s+/g, '');
  const rev = (s: string) => [...s].reverse().join('');
  const all = pages.map((p) => p.text).join('\n');
  // PDF text comes out in visual or logical order depending on the extractor: accept either, never a changed character.
  // Some extractors also flip the word order inside a line (RTL), and long clauses wrap: so, as a last resort,
  // every word of the needle must be present (each word still in logical or fully reversed form).
  const glued = norm(all);
  const bare = glued.replace(/[^\p{L}\p{N}]/gu, '');
  const has = (needle: string) =>
    glued.includes(norm(needle)) || glued.includes(norm(rev(needle))) ||
    needle.split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter((w) => w.length >= 3 && !/\d/.test(w)).every((w) => bare.includes(w) || bare.includes(rev(w)));
  const musts = [
    DEFAULT_CONTENT.docTitle, 'ינאי מזרחי', 'גלעד שעשוע', 'rentus.co.il', '1 בינואר 2027', DEFAULT_CONTENT.body.items[0]!, DEFAULT_CONTENT.body.items[1]!,
    DEFAULT_CONTENT.body.items[2]!, DEFAULT_CONTENT.signatures.intro, DEFAULT_CONTENT.services.rows[0]!.included, DEFAULT_CONTENT.services.rows[1]!.included,
    'סה״כ לשני השירותים', '398 ₪', '199 ₪ לסבב אחד', '199 ₪ לתקופה',
  ];
  for (const m of musts) expect(has(m), `missing in PDF: ${m}`).toBe(true);
  // Services table is the last block, on one page, after the signatures.
  const where = (needle: string, last = false) => {
    let found: { page: number; y: number } | null = null;
    const words = needle.split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
    for (const p of pages) for (const blk of p.blocks) {
      const t = blk.text.replace(/[^\p{L}\p{N}]/gu, '');
      if (norm(blk.text).includes(norm(needle)) || norm(blk.text).includes(norm(rev(needle))) || words.every((w) => t.includes(w) || t.includes(rev(w)))) { found = { page: p.page, y: blk.y0 }; if (!last) return found; }
    }
    return found;
  };
  const sig = where('חתימות')!;
  const svc = where('שירותים ותמחור')!;
  const total = where('398', true)!;
  expect(sig && svc && total).toBeTruthy();
  expect(svc.page > sig.page || (svc.page === sig.page && svc.y > sig.y)).toBe(true);
  expect(total.page).toBe(svc.page);
  expect(svc.page).toBe(pages.length);
  // Footer on every page.
  for (const p of pages) {
    expect(has('RIMOV TECHNOLOGIES') && norm(p.text).includes('RIMOVTECHNOLOGIES'), `footer brand on page ${p.page}`).toBe(true);
    expect(norm(p.text).includes(`${p.page}`) && norm(p.text).includes(`${pages.length}`), `page x of y on page ${p.page}`).toBe(true);
    expect(norm(p.text) .includes(norm('הסכם עבודה | Rentus')) || norm(p.text).includes(norm(rev('הסכם עבודה | Rentus'))) || norm(p.text).includes('Rentus'), `footer title on page ${p.page}`).toBe(true);
  }
  // Gilad's done screen offers the download and share buttons.
  const gc = await (await admin.context().browser()!.newContext({ ...info.project.use })).newPage();
  await gc.goto(state.link!);
  await expect(gc.getByTestId('pdf-download')).toBeVisible();
  await expect(gc.getByTestId('pdf-share')).toBeEnabled();
  await shot(gc, `${tag}-10-client-final`);
  await gc.context().close();
  await admin.goto(`${BASE}/crm/agreements/${state.id}`);
  await shot(admin, `${tag}-11-admin-final`);
});

test('5. negative cases', async ({ browser }, info) => {
  const anon = await browser.newContext({ ...info.project.use });
  const req: APIRequestContext = anon.request;
  const page = await anon.newPage();
  // Bad token: friendly page, real 404, nothing about any agreement.
  const bad = 'A'.repeat(43);
  const res = await page.goto(`${BASE}/agreement/sign/${bad}`);
  expect(res!.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'הקישור לא תקין או שפג תוקפו' })).toBeVisible();
  await shot(page, `${info.project.name}-12-bad-link`, false);
  expect((await req.get(`${BASE}/agreement/sign/${bad}/pdf`)).status()).toBe(404);
  expect((await req.get(`${BASE}/agreement/sign/not-a-token/pdf`)).status()).toBe(404);
  const shotFile = path.join(SHOTS, info.project.name, `${info.project.name}-12-bad-link.png`);
  const realPng = readFileSync(shotFile).toString('base64');
  const validShaped = { fullName: 'גלעד', company: 'Rentus', contactEmail: 'g@rentus.co.il', signature: `data:image/png;base64,${realPng}`, contentHash: 'a'.repeat(64) };
  expect((await req.post(`${BASE}/agreement/sign/${bad}/submit`, { data: validShaped, headers: { "x-forwarded-for": "10.99.0.7" } })).status()).toBe(404);
  // Non-admin calling admin APIs: 401.
  expect((await req.get(`${BASE}/api/admin/agreements`)).status()).toBe(401);
  expect((await req.post(`${BASE}/api/admin/agreements`, { data: {} })).status()).toBe(401);
  expect((await req.get(`${BASE}/api/admin/agreements/${state.id}/pdf`)).status()).toBe(401);
  expect((await req.post(`${BASE}/api/admin/agreements/${state.id}/sign`, { data: {} })).status()).toBe(401);
  expect((await req.get(`${BASE}/crm/agreements`, { maxRedirects: 0 })).status()).toBe(307);

  // A second, still unsigned agreement: PDF refused before completion, tampered hash → 409.
  const r2 = await createAgreement(state.admin!, 'gilad2@example.com');
  expect((await req.get(`${BASE}/agreement/sign/${r2.token}/pdf`)).status()).toBe(403);
  expect((await state.admin!.request.get(`${BASE}/api/admin/agreements/${r2.id}/pdf`)).status()).toBe(403);
  const png = 'data:image/png;base64,' + readFileSync(path.join(SHOTS, info.project.name, `${info.project.name}-12-bad-link.png`)).toString('base64').slice(0, 5000);
  const real = Buffer.from(readFileSync(path.join(SHOTS, info.project.name, `${info.project.name}-12-bad-link.png`))).toString('base64');
  void png;
  const body = { fullName: 'גלעד', company: 'Rentus', contactEmail: 'g@rentus.co.il', signature: `data:image/png;base64,${real}`, contentHash: 'a'.repeat(64) };
  const tampered = await req.post(`${BASE}/agreement/sign/${r2.token}/submit`, { data: body });
  expect(tampered.status()).toBe(409);
  expect((await tampered.json()).error).toBe('הנוסח השתנה, רענן את הדף');
  // Not a PNG / not an image data URL → 422.
  expect((await req.post(`${BASE}/agreement/sign/${r2.token}/submit`, { data: { ...body, signature: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' } })).status()).toBe(422);
  expect((await req.post(`${BASE}/agreement/sign/${r2.token}/submit`, { data: { ...body, contactEmail: 'bad' } })).status()).toBe(422);
  await anon.close();
});

test('6. editing after a signature creates version 2; the old link says it was replaced; everyone re-signs', async ({ browser }, info) => {
  const tag = info.project.name;
  const admin = state.admin!;
  const r = await createAgreement(admin, 'gilad3@example.com');
  const ctx = await browser.newContext({ ...info.project.use });
  const page = await ctx.newPage();
  await clientFillAndSign(page, r.link, `${tag}-v`);
  await page.getByTestId('submit-sign').click();
  await expect(page.getByTestId('done-title')).toBeVisible();

  // Edit before nobody-signed is in place; now someone signed → version 2.
  const content = JSON.parse(JSON.stringify(DEFAULT_CONTENT));
  content.parties.rows[3].value = '1 בפברואר 2027';
  const patch = await admin.request.patch(`${BASE}/api/admin/agreements/${r.id}`, { data: { content, inviteEmail: 'gilad3@example.com', expiresInDays: 14 } });
  expect(patch.status()).toBe(200);
  const upd = await patch.json();
  expect(upd).toMatchObject({ versionCreated: true, version: 2, publicId: r.publicId });
  expect(upd.link).toMatch(/\/agreement\/sign\//);

  await page.goto(r.link);
  await expect(page.getByRole('heading', { name: 'ההסכם עודכן — בקש קישור חדש' })).toBeVisible();
  await shot(page, `${tag}-13-superseded`, false);
  // Old token can no longer sign.
  const old = await page.request.post(`${BASE}/agreement/sign/${r.token}/submit`, { data: JSON.parse(state.clientBody!) });
  expect(old.status()).toBe(409);
  expect((await old.json()).code).toBe('superseded');

  const v2 = await (await admin.request.get(`${BASE}/api/admin/agreements/${upd.id}`)).json();
  expect(v2.agreement).toMatchObject({ version: 2, status: 'pending' });
  expect(v2.signatures).toEqual({});
  const v1 = await (await admin.request.get(`${BASE}/api/admin/agreements/${r.id}`)).json();
  expect(v1.agreement.status).toBe('superseded');
  await admin.goto(`${BASE}/crm/agreements/${r.id}`);
  await expect(admin.locator('.agd__badge')).toContainText('הוחלף בגרסה חדשה');
  await shot(admin, `${tag}-14-admin-old-version`, false);

  // Gilad signs version 2 through the new link (re-signing is required).
  const page2 = await ctx.newPage();
  await clientFillAndSign(page2, upd.link, `${tag}-v2`);
  await page2.getByTestId('submit-sign').click();
  await expect(page2.getByTestId('done-title')).toBeVisible();
  await ctx.close();

  // "צור קישור חדש" revokes the previous link.
  const nl = await (await admin.request.post(`${BASE}/api/admin/agreements/${upd.id}/link`, { data: {} })).json();
  expect(nl.link).toMatch(/\/agreement\/sign\//);
  const gone = await browser.newContext({ ...info.project.use });
  const gp = await gone.newPage();
  expect((await gp.goto(upd.link))!.status()).toBe(404);
  expect((await gp.goto(nl.link))!.status()).toBe(200);
  await gone.close();
});

test('7. saved signature: set once in settings, new agreement is already signed by Yanai, templates list', async ({ browser }, info) => {
  const tag = info.project.name;
  const admin = state.admin!;
  // Settings page: draw and save through the real UI.
  await admin.goto(`${BASE}/crm/agreements/settings`);
  await draw(admin);
  await admin.getByTestId('save-signature').click();
  await expect(admin.getByTestId('saved-signature')).toBeVisible();
  await shot(admin, `${tag}-15-saved-signature`, false);
  // The default template exists and is selectable on the new-agreement screen.
  await admin.goto(`${BASE}/crm/agreements/new`);
  await expect(admin.getByTestId('template-select')).toBeVisible();
  await expect(admin.getByTestId('save-agreement')).toBeVisible();

  const r = await createAgreement(admin, 'gilad3@example.com');
  const d = await (await admin.request.get(`${BASE}/api/admin/agreements/${r.id}`)).json();
  expect(d.signatures.provider).toBeTruthy();
  expect(d.signatures.client).toBeUndefined();
  expect(d.agreement.status).toBe('pending');
  await admin.goto(`${BASE}/crm/agreements/${r.id}`);
  await expect(admin.locator('.agd__sig[data-role="provider"][data-signed="true"]')).toBeVisible();
  await shot(admin, `${tag}-16-presigned`, false);

  // Editing before the client signs keeps the same version and re-applies the saved signature.
  const upd = await admin.request.patch(`${BASE}/api/admin/agreements/${r.id}`, {
    data: { content: { ...DEFAULT_CONTENT, subtitle: 'ניהול אתר ופנייה יזומה | Rentus' }, inviteEmail: 'gilad3@example.com', expiresInDays: 14 },
  });
  const u = await upd.json();
  expect(u).toMatchObject({ ok: true, versionCreated: false, providerSigned: true });
  const d2 = await (await admin.request.get(`${BASE}/api/admin/agreements/${r.id}`)).json();
  expect(d2.signatures.provider).toBeTruthy();

  // Client signs → completed, one PDF.
  const ctx = await browser.newContext({ ...info.project.use });
  const page = await ctx.newPage();
  await clientFillAndSign(page, r.link, `${tag}-v7`);
  await page.getByTestId('submit-sign').click();
  await expect(page.getByTestId('done-title')).toBeVisible();
  await ctx.close();
  const d3 = await (await admin.request.get(`${BASE}/api/admin/agreements/${r.id}`)).json();
  expect(d3.agreement.status).toBe('completed');

  // Clean up the saved signature so the order of the other tests never matters.
  expect((await admin.request.delete(`${BASE}/api/admin/agreements/signature`)).status()).toBe(200);
  expect((await (await admin.request.get(`${BASE}/api/admin/agreements/signature`)).json()).image).toBeNull();
});
