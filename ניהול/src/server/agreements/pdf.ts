import 'server-only';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { AgreementDocument } from '@/components/agreements/AgreementDocument';
import { hashToken as tokenHash } from '@/lib/agreements/hash';
import { toSignatureMap, type AdminAgreement, type AgreementRecord, type PublicAgreement, type RawSignatureMap } from '@/lib/agreements/types';
import { anonRpc, DbError, rpc } from '@/server/session';
import { adminGet, contentIsIntact, loadPublic } from './data';

/**
 * Final copy: one PDF per completed agreement, generated once on the server with headless Chromium
 * from the very same <AgreementDocument>, stored in the database, and returned byte for byte on every
 * later download (admin or client link). Generation is guarded by a claim (none|failed|stale → generating).
 */
export type PdfSource = { kind: 'admin'; id: string } | { kind: 'token'; token: string };
export type EnsureResult = 'ready' | 'not_completed' | 'invalid' | 'failed' | 'timeout';

const ROOT = process.cwd();
const FONT_DIR = path.join(ROOT, 'src/server/agreements/fonts');
const CSS_FILE = path.join(ROOT, 'src/components/agreements/document.css');
const MAC_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const font = (subset: 'hebrew' | 'latin', weight: number) =>
  `data:font/woff2;base64,${readFileSync(path.join(FONT_DIR, `heebo-${subset}-${weight}-normal.woff2`)).toString('base64')}`;
const RANGE = {
  hebrew: 'U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F',
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
};
/** @font-face for the PDF body and footer: the output never depends on system fonts. */
export function fontFaces(weights: number[]) {
  return (['hebrew', 'latin'] as const)
    .flatMap((subset) => weights.map((w) =>
      `@font-face{font-family:'Heebo';font-style:normal;font-weight:${w};font-display:block;src:url(${font(subset, w)}) format('woff2');unicode-range:${RANGE[subset]};}`))
    .join('');
}

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

// Next bundles route handlers with the react-server condition, where react-dom/server is a stub.
// The PDF only needs plain static markup, so load the real renderer through Node at runtime.
const nodeRequire = createRequire(path.join(ROOT, 'package.json'));
type ServerRenderer = { renderToStaticMarkup: (el: unknown) => string };
type Reactish = { createElement: (type: unknown, props: unknown) => unknown };

export function renderAgreementHtml(agreement: AgreementRecord, rawSignatures: RawSignatureMap): string {
  const { renderToStaticMarkup } = nodeRequire('react-dom/server') as ServerRenderer;
  const { createElement } = nodeRequire('react') as Reactish;
  const body = renderToStaticMarkup(
    createElement(AgreementDocument, {
      content: agreement.content, publicId: agreement.publicId, version: agreement.version, contentHash: agreement.contentHash,
      status: agreement.status, signatures: toSignatureMap(rawSignatures), mode: 'pdf',
    }),
  );
  return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>${esc(agreement.content.docTitle)} · ${esc(agreement.publicId)}</title>
<style>${fontFaces([400, 500, 700, 800])}
:root{--f-he:'Heebo';--f-mono:ui-monospace,'SF Mono',Menlo,monospace}
html,body{margin:0;padding:0;background:#fff;color:#0b0b0c}
${readFileSync(CSS_FILE, 'utf8')}</style></head><body>${body}</body></html>`;
}

function footerTemplate(agreement: AgreementRecord) {
  const f = agreement.content.footer;
  return `<style>${fontFaces([400, 700])}</style>
<div style="box-sizing:border-box;width:100%;padding:0 18mm;font-family:'Heebo',sans-serif;font-size:8.5px;color:#5d5e66;direction:rtl;display:flex;justify-content:space-between;align-items:center;">
<span>${esc(f.left)}</span><span>עמוד <span class="pageNumber"></span> מתוך <span class="totalPages"></span></span><span dir="ltr" style="letter-spacing:.08em;font-weight:700">${esc(f.right)}</span></div>`;
}

export async function launchBrowser() {
  const puppeteer = (await import('puppeteer-core')).default;
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    const chromium = (await import('@sparticuz/chromium')).default;
    return puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: 'shell' });
  }
  const local = process.env.CHROME_PATH || (existsSync(MAC_CHROME) ? MAC_CHROME : '');
  if (!local) throw new Error('No Chrome found: set CHROME_PATH');
  return puppeteer.launch({ executablePath: local, headless: true, args: ['--no-sandbox', '--font-render-hinting=none'] });
}

export async function renderPdf(agreement: AgreementRecord, signatures: RawSignatureMap): Promise<Buffer> {
  const html = renderAgreementHtml(agreement, signatures);
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const pdf = await page.pdf({
      format: 'A4', printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: footerTemplate(agreement), margin: { top: '16mm', bottom: '20mm', left: '18mm', right: '18mm' },
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close().catch(() => {});
  }
}

type Claim = { state: 'claimed'; claim: string; id: string } | { state: 'ready' | 'busy' | 'not_completed' | 'invalid' | 'revoked' | 'expired' | 'superseded' };
const claimOf = (s: PdfSource) =>
  s.kind === 'admin' ? rpc<Claim>('agreement_admin_pdf_claim', { p_id: s.id }) : anonRpc<Claim>('agreement_pdf_claim_token', { p_token_hash: tokenHash(s.token) });

/** Makes sure the final PDF exists. Safe to call concurrently: one caller generates, the others wait. */
export async function ensurePdf(source: PdfSource, waitMs = 55_000): Promise<EnsureResult> {
  const deadline = Date.now() + waitMs;
  for (;;) {
    let c: Claim;
    try {
      c = await claimOf(source);
    } catch (e) {
      if (e instanceof DbError && e.code === 'not_found') return 'invalid';
      throw e;
    }
    if (c.state === 'ready') return 'ready';
    if (c.state === 'not_completed') return 'not_completed';
    if (c.state === 'busy') {
      if (Date.now() > deadline) return 'timeout';
      await new Promise((r) => setTimeout(r, 1200));
      continue;
    }
    if (c.state !== 'claimed') return 'invalid';

    // We hold the claim: generate, store, or release it as failed.
    let data: { agreement: AgreementRecord; signatures: RawSignatureMap } | null = null;
    try {
      if (source.kind === 'admin') {
        const a: AdminAgreement = await adminGet(source.id);
        data = { agreement: a.agreement, signatures: a.signatures };
      } else {
        const p: PublicAgreement = await loadPublic(source.token);
        if (p.state === 'ok') data = { agreement: p.agreement, signatures: p.signatures };
      }
      if (!data || !contentIsIntact(data.agreement) || !data.signatures.client || !data.signatures.provider) throw new Error('agreement not renderable');
      const pdf = await renderPdf(data.agreement, data.signatures);
      await anonRpc('agreement_pdf_store', { p_id: c.id, p_claim: c.claim, p_pdf: pdf.toString('base64') });
      return 'ready';
    } catch (e) {
      console.error('[agreement pdf] generation failed:', e instanceof Error ? e.message : 'unknown');
      await anonRpc('agreement_pdf_fail', { p_id: c.id, p_claim: c.claim }).catch(() => {});
      return 'failed';
    }
  }
}

export type FetchedPdf = { bytes: Buffer; sha256: string; publicId: string; version: number };
export async function fetchPdf(source: PdfSource, log: boolean): Promise<FetchedPdf | null> {
  const r = source.kind === 'admin'
    ? await rpc<{ ready: boolean; pdf?: string; sha256?: string; publicId?: string; version?: number }>('agreement_admin_pdf_fetch', { p_id: source.id, p_log: log })
    : await anonRpc<{ ready: boolean; pdf?: string; sha256?: string; publicId?: string; version?: number }>('agreement_pdf_fetch_token', { p_token_hash: tokenHash(source.token), p_log: log });
  if (!r.ready || !r.pdf || !r.sha256 || !r.publicId || !r.version) return null;
  return { bytes: Buffer.from(r.pdf, 'base64'), sha256: r.sha256, publicId: r.publicId, version: r.version };
}
