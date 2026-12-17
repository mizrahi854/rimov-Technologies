import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseInstagramExport, parseLinkList } from '@/lib/instagram-export';

const fx = (name: string) => readFileSync(path.join(import.meta.dirname, '../fixtures', name), 'utf8');

describe('parseInstagramExport', () => {
  it('reads liked_posts.json (likes_media_likes)', () => {
    const r = parseInstagramExport(fx('liked_posts.json'));
    expect(r.status).toBe('ok');
    expect(r.valid.map((l) => l.contentKey)).toEqual(['C1aBcDeFgHi', 'C2xYz_12345']);
    expect(r.duplicateCount).toBe(1);
    expect(r.invalidCount).toBe(2); // profile link + entry without href
  });

  it('reads saved_posts.json and rejects non-Instagram hosts', () => {
    const r = parseInstagramExport(fx('saved_posts.json'));
    expect(r.valid).toEqual([{ contentKey: 'CtV9876543a', kind: 'video', url: 'https://www.instagram.com/tv/CtV9876543a/' }]);
    expect(r.invalidCount).toBe(1);
  });

  it('reads the newer label_values format', () => {
    const r = parseInstagramExport(fx('liked_posts_new_format.json'));
    expect(r.status).toBe('ok');
    expect(r.valid[0]?.contentKey).toBe('DAbcdefGHIJ');
    expect(r.invalidCount).toBe(1);
  });

  it('refuses unsupported sections instead of guessing', () => {
    expect(parseInstagramExport(fx('followers.json')).status).toBe('unrecognized');
  });

  it('says when a supported file has no URLs', () => {
    const r = parseInstagramExport(fx('liked_no_links.json'));
    expect(r.status).toBe('no_links');
    expect(r.invalidCount).toBe(1);
  });

  it('handles invalid JSON and HTML exports', () => {
    expect(parseInstagramExport('<html>').status).toBe('invalid_json');
  });
});

describe('parseLinkList', () => {
  it('parses a pasted list and counts bad lines', () => {
    const r = parseLinkList('https://www.instagram.com/reel/C2xYz_12345/?igsh=1\nhttps://instagram.com/p/C2xYz_12345\nnot-a-link\nhttps://www.instagram.com/p/C1aBcDeFgHi/');
    expect(r.valid).toHaveLength(2);
    expect(r.duplicateCount).toBe(1);
    expect(r.invalidCount).toBe(1);
  });
});
