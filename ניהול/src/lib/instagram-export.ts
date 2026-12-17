/**
 * Parser for Instagram's official "Download your information" export (JSON).
 * Runs in the browser: the file never leaves the device, only the extracted
 * links are sent to the server.
 *
 * Supported sections (file → top-level key):
 *   your_instagram_activity/likes/liked_posts.json   → likes_media_likes
 *   your_instagram_activity/saved/saved_posts.json   → saved_saved_media
 *   your_instagram_activity/saved/saved_collections.json → saved_saved_collections
 *   newer exports: a top-level array of { label_values: [{ label, value|href }] }
 * Inside each entry we only read `href` / `value` fields of the entry itself
 * (string_list_data, string_map_data, label_values), never arbitrary text.
 */
import { parseInstagramInput, type NormalizedLink } from './instagram';

export interface ExportParseResult {
  status: 'ok' | 'unrecognized' | 'no_links' | 'invalid_json';
  sections: string[];
  valid: NormalizedLink[];
  invalidCount: number;
  duplicateCount: number;
}

const SECTION_KEYS: Record<string, string> = {
  likes_media_likes: 'לייקים לפוסטים',
  saved_saved_media: 'פוסטים שמורים',
  saved_saved_collections: 'אוספים שמורים',
};

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

function isObj(v: Json | undefined): v is { [k: string]: Json } {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

/** Candidate link strings in one export entry. */
function entryCandidates(entry: Json): string[] {
  if (!isObj(entry)) return [];
  const out: string[] = [];
  const take = (o: Json | undefined) => {
    if (!isObj(o)) return;
    for (const key of ['href', 'value'] as const) {
      const v = o[key];
      if (typeof v === 'string' && /instagram\.com|instagr\.am/i.test(v)) out.push(v);
    }
  };
  const sld = entry.string_list_data;
  if (Array.isArray(sld)) sld.forEach(take);
  const smd = entry.string_map_data;
  if (isObj(smd)) Object.values(smd).forEach(take);
  const lv = entry.label_values;
  if (Array.isArray(lv)) lv.forEach(take);
  take(entry);
  return out;
}

export function parseInstagramExport(text: string): ExportParseResult {
  const empty = (status: ExportParseResult['status']): ExportParseResult => ({
    status, sections: [], valid: [], invalidCount: 0, duplicateCount: 0,
  });

  let data: Json;
  try {
    data = JSON.parse(text) as Json;
  } catch {
    return empty('invalid_json');
  }

  const entries: Json[] = [];
  const sections: string[] = [];
  if (isObj(data)) {
    for (const [key, label] of Object.entries(SECTION_KEYS)) {
      const v = data[key];
      if (Array.isArray(v)) {
        sections.push(label);
        entries.push(...v);
      }
    }
  } else if (Array.isArray(data) && data.some((e) => isObj(e) && Array.isArray(e.label_values))) {
    sections.push('פעילות (פורמט חדש)');
    entries.push(...data.filter((e) => isObj(e) && Array.isArray(e.label_values)));
  }

  if (!sections.length) return empty('unrecognized');

  return collect(entries.map(entryCandidates), sections);
}

/** Free-form list of links (one per line or separated by spaces). */
export function parseLinkList(text: string): ExportParseResult {
  const tokens = text.split(/[\s,]+/).filter(Boolean);
  return collect(tokens.map((t) => [t]), ['רשימת קישורים']);
}

function collect(groups: string[][], sections: string[]): ExportParseResult {
  const seen = new Map<string, NormalizedLink>();
  let invalid = 0;
  let dup = 0;
  for (const candidates of groups) {
    if (!candidates.length) {
      invalid++;
      continue;
    }
    let found: NormalizedLink | null = null;
    for (const c of candidates) {
      const r = parseInstagramInput(c);
      if (r.ok) {
        found = r.link;
        break;
      }
    }
    if (!found) {
      invalid++;
      continue;
    }
    if (seen.has(found.contentKey)) dup++;
    else seen.set(found.contentKey, found);
  }
  const valid = [...seen.values()];
  return {
    status: valid.length ? 'ok' : 'no_links',
    sections,
    valid,
    invalidCount: invalid,
    duplicateCount: dup,
  };
}
