import { describe, expect, it } from 'vitest';
import { canonicalUrl, extractTitle, parseInstagramInput, parseInstagramUrl } from '@/lib/instagram';

describe('parseInstagramUrl', () => {
  it.each([
    ['https://www.instagram.com/reel/C2xYz_12345/', 'reel'],
    ['https://instagram.com/reel/C2xYz_12345', 'reel'],
    ['https://www.instagram.com/reels/C2xYz_12345/', 'reel'],
    ['https://m.instagram.com/p/C2xYz_12345/?img_index=2', 'post'],
    ['http://instagr.am/p/C2xYz_12345/', 'post'],
    ['https://www.instagram.com/tv/C2xYz_12345/', 'video'],
    ['https://www.instagram.com/food.lab/reel/C2xYz_12345/', 'reel'],
    ['https://www.instagram.com/food.lab/p/C2xYz_12345/', 'post'],
  ])('%s → %s', (url, kind) => {
    const r = parseInstagramUrl(url);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.link.kind).toBe(kind);
      expect(r.link.contentKey).toBe('C2xYz_12345');
    }
  });

  it('drops tracking params and fragments and produces one canonical URL', () => {
    const a = parseInstagramUrl('https://www.instagram.com/reel/C2xYz_12345/?igsh=MWQ1ZGUxMzBkMA==&utm_source=ig_web_copy_link#comments');
    const b = parseInstagramUrl('https://instagram.com/reel/C2xYz_12345?igsh=OTHER');
    expect(a.ok && b.ok).toBe(true);
    if (a.ok && b.ok) {
      expect(a.link).toEqual(b.link);
      expect(a.link.url).toBe('https://www.instagram.com/reel/C2xYz_12345/');
    }
  });

  it('treats /p/ and /reel/ with the same shortcode as the same content id', () => {
    const a = parseInstagramUrl('https://www.instagram.com/p/C2xYz_12345/');
    const b = parseInstagramUrl('https://www.instagram.com/reel/C2xYz_12345/');
    expect(a.ok && b.ok && a.link.contentKey === b.link.contentKey).toBe(true);
  });

  it.each([
    ['https://evil.com/reel/C2xYz_12345/', 'unsupported_host'],
    ['https://instagram.com.evil.com/reel/C2xYz_12345/', 'unsupported_host'],
    ['https://user:pw@instagram.com/reel/C2xYz_12345/', 'unsupported_host'],
    ['https://www.instagram.com:8443/reel/C2xYz_12345/', 'unsupported_host'],
    ['javascript:alert(1)', 'unsupported_host'],
    ['https://www.instagram.com/food.lab/', 'unsupported_path'],
    ['https://www.instagram.com/stories/food.lab/123/', 'unsupported_path'],
    ['https://www.instagram.com/reel/abc/', 'unsupported_path'],
    ['https://www.instagram.com/share/reel/BAabc123/', 'share_link'],
    ['https://www.instagram.com/share/_xyz123/', 'share_link'],
  ])('rejects %s (%s)', (url, reason) => {
    const r = parseInstagramUrl(url);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe(reason);
  });
});

describe('parseInstagramInput', () => {
  it('finds a link embedded in shared text', () => {
    const r = parseInstagramInput('תראה את זה 😍 https://www.instagram.com/reel/C2xYz_12345/?igsh=abc, מדהים');
    expect(r.ok && r.link.url).toBe(canonicalUrl('reel', 'C2xYz_12345'));
  });
  it('accepts a link without scheme', () => {
    const r = parseInstagramInput('instagram.com/p/C1aBcDeFgHi');
    expect(r.ok && r.link.kind).toBe('post');
  });
  it('reports no_url for plain text', () => {
    const r = parseInstagramInput('just words');
    expect(!r.ok && r.reason).toBe('no_url');
  });
  it('reports non-Instagram links as unsupported', () => {
    const r = parseInstagramInput('https://www.tiktok.com/@a/video/1');
    expect(!r.ok && r.reason).toBe('unsupported_host');
  });
});

describe('extractTitle', () => {
  it('strips URLs and keeps the text', () => {
    expect(extractTitle('פסטה בעשר דקות https://www.instagram.com/reel/C2xYz_12345/')).toBe('פסטה בעשר דקות');
    expect(extractTitle('https://www.instagram.com/reel/C2xYz_12345/')).toBeNull();
  });
});
