import type { DocBlock, DocData, DocKind } from './types';

/**
 * Renders a document's content to HTML, deterministically: the same blocks + data always give the
 * same string. That string's sha256 is frozen at publish and checked again at signing, so the
 * signer signs exactly the text they saw. Number and issue date sit in the page header, outside
 * the hashed content (they are assigned by the database at publish).
 * Text is plain: everything is escaped, only {{variables}} are substituted. No HTML from templates.
 */
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Keeps e-mails, URLs, amounts and long numbers in their own direction inside Hebrew lines. */
function isolate(html: string) {
  return html.replace(/(https?:\/\/[^\s<]+|[\w.+-]+@[\w-]+\.[\w.-]+|₪\d(?:[\d,]*\d)?(?:\.\d+)?|\+?\d[\d\s\-/.]{5,}\d)/g, '<bdi dir="ltr">$1</bdi>');
}

export function fill(text: string, data: DocData) {
  return text.replace(/\{\{\s*([a-z_]+\.[a-z_]+)\s*\}\}/g, (_, k: string) => {
    const v = data[k];
    return typeof v === 'string' || typeof v === 'number' ? String(v) : `[חסר: ${k}]`;
  });
}

function para(text: string, data: DocData) {
  return fill(text, data).split(/\n+/).filter(Boolean).map((l) => `<p>${isolate(esc(l))}</p>`).join('');
}

function amounts(kind: DocKind, data: DocData) {
  const rows: string[] = [];
  const ms = Array.isArray(data.milestones) ? data.milestones : [];
  if (kind === 'maintenance_annex' && typeof data['retainer.monthly'] === 'string') {
    rows.push(`<tr><td>${esc(String(data['retainer.name'] ?? 'תחזוקה חודשית'))}</td><td>חודשי</td><td class="n"><bdi dir="ltr">${esc(data['retainer.monthly'])}</bdi></td></tr>`);
  } else {
    for (const m of ms) rows.push(`<tr><td>${esc(m.title)}</td><td><bdi dir="ltr">${esc(m.due)}</bdi></td><td class="n"><bdi dir="ltr">${esc(m.amount)}</bdi></td></tr>`);
  }
  const total = kind === 'maintenance_annex' ? data['retainer.monthly'] : data['project.price'];
  return `<table class="doc-amounts"><thead><tr><th>פריט</th><th>מועד</th><th class="n">סכום</th></tr></thead><tbody>${rows.join('') ||
    '<tr><td colspan="3" class="muted">לא הוגדרו אבני דרך</td></tr>'}</tbody>` +
    `<tfoot><tr><td colspan="2">סה״כ${kind === 'maintenance_annex' ? ' לחודש' : ''}</td><td class="n"><bdi dir="ltr">${esc(String(total ?? '[חסר: מחיר]'))}</bdi></td></tr></tfoot></table>`;
}

function signature(data: DocData) {
  const side = (who: string, name: unknown, sub: unknown) =>
    `<div class="doc-sign"><span class="doc-sign__who">${esc(who)}</span><b>${esc(String(name ?? '[חסר]'))}</b>${sub ? `<span>${esc(String(sub))}</span>` : ''}<span class="doc-sign__line">חתימה אלקטרונית בפורטל RIMOV</span></div>`;
  return `<div class="doc-signs">${side('הספק', data['business.legal_name'], data['business.signer_name'])}${side('הלקוח', data['client.name'], data['contact.name'])}</div>`;
}

export function renderDocumentBody(kind: DocKind, title: string, blocks: DocBlock[], data: DocData) {
  const parts: string[] = [];
  parts.push(`<h1 class="doc-title">${esc(title)}</h1>`);
  parts.push(`<div class="doc-parties"><div><span>מאת</span><b>${esc(String(data['business.legal_name'] ?? data['business.display_name'] ?? ''))}</b>` +
    `${data['business.legal_id'] ? `<small>מזהה: <bdi dir="ltr">${esc(String(data['business.legal_id']))}</bdi></small>` : ''}` +
    `${data['business.email'] ? `<small><bdi dir="ltr">${esc(String(data['business.email']))}</bdi></small>` : ''}</div>` +
    `<div><span>עבור</span><b>${esc(String(data['client.name'] ?? ''))}</b>` +
    `${data['contact.name'] ? `<small>${esc(String(data['contact.name']))}</small>` : ''}` +
    `${data['client.legal_id'] ? `<small>מזהה: <bdi dir="ltr">${esc(String(data['client.legal_id']))}</bdi></small>` : ''}</div></div>`);
  for (const b of blocks) {
    const h = b.title ? `<h2>${esc(b.title)}</h2>` : '';
    if (b.type === 'heading') parts.push(`<h2>${esc(fill(b.text ?? b.title ?? '', data))}</h2>`);
    else if (b.type === 'paragraph') parts.push(`<section>${h}${para(b.text ?? '', data)}</section>`);
    else if (b.type === 'list') parts.push(`<section>${h}<ul>${(b.items ?? []).map((i) => `<li>${isolate(esc(fill(i, data)))}</li>`).join('')}</ul></section>`);
    else if (b.type === 'amounts') parts.push(`<section>${h}${amounts(kind, data)}</section>`);
    else if (b.type === 'signature') parts.push(`<section>${h}${signature(data)}</section>`);
    else if (b.type === 'notice') parts.push(`<aside class="doc-notice">${isolate(esc(fill(b.text ?? '', data)))}</aside>`);
  }
  return `<article class="doc-body" dir="rtl" lang="he">${parts.join('')}</article>`;
}
