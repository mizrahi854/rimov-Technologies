import { describe, expect, it } from 'vitest';
import { buildPrompt, claudeUrl } from '@/lib/build-prompt';
import { parseLinkInput } from '@/lib/links';
import { parseTikTokUrl, tiktokId } from '@/lib/tiktok';

const ID = '6718335390845095173';

describe('parseTikTokUrl', () => {
  it.each([
    [`https://www.tiktok.com/@scout2015/video/${ID}`, `https://www.tiktok.com/@scout2015/video/${ID}`],
    [`https://tiktok.com/@scout2015/video/${ID}?is_from_webapp=1&sender_device=pc`, `https://www.tiktok.com/@scout2015/video/${ID}`],
    [`https://m.tiktok.com/v/${ID}.html`, `https://www.tiktok.com/@/video/${ID}`],
    [`https://www.tiktok.com/@/video/${ID}?_r=1`, `https://www.tiktok.com/@/video/${ID}`],
    [`https://www.tiktok.com/@garden.ideas/photo/${ID}`, `https://www.tiktok.com/@garden.ideas/photo/${ID}`],
  ])('%s', (url, canonical) => {
    const r = parseTikTokUrl(url);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.link).toEqual({ contentKey: `tt_${ID}`, kind: 'tiktok', url: canonical });
      expect(tiktokId(r.link.contentKey)).toBe(ID);
    }
  });

  it.each([
    ['https://vm.tiktok.com/ZMabc123/', 'share_link'],
    ['https://vt.tiktok.com/ZSabc123/', 'share_link'],
    ['https://www.tiktok.com/t/ZTabc123/', 'share_link'],
    ['https://www.tiktok.com/@scout2015', 'unsupported_path'],
    ['https://www.tiktok.com/@scout2015/video/abc', 'unsupported_path'],
    [`https://tiktok.com.evil.com/@x/video/${ID}`, 'unsupported_host'],
  ])('%s → %s', (url, reason) => {
    const r = parseTikTokUrl(url);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe(reason);
  });
});

describe('parseLinkInput', () => {
  it('finds a TikTok link inside share-sheet text', () => {
    const r = parseLinkInput(`גינה מדהימה 🌿 https://www.tiktok.com/@garden/video/${ID}?_t=8x&_r=1`);
    expect(r.ok && r.link.kind).toBe('tiktok');
  });
  it('still parses Instagram', () => {
    const r = parseLinkInput('https://www.instagram.com/reel/C2xYz_12345/?igsh=x');
    expect(r.ok && r.link.kind).toBe('reel');
  });
  it('reports a TikTok short link as a share link (resolved on the server)', () => {
    const r = parseLinkInput('בדוק את זה https://vm.tiktok.com/ZMabc123/');
    expect(!r.ok && r.reason).toBe('share_link');
  });
});

describe('buildPrompt', () => {
  const items = [
    { kind: 'tiktok' as const, media: null, url: `https://www.tiktok.com/@g/video/${ID}`, title: 'דשא סינטטי', note: 'אהבתי את  השפה\nשל האבנים' },
    { kind: 'reel' as const, media: null, url: 'https://www.instagram.com/reel/C2xYz_12345/', title: null, note: null },
    { kind: 'file' as const, media: null, url: null, title: null, note: null }, // nothing to say: skipped
  ];

  it('includes every link, title and note, and the build ask', () => {
    const p = buildPrompt({ goal: 'גינה מלאכותית במרפסת', categoryName: 'גינות', items });
    expect(p).toContain('אני רוצה לבנות: גינה מלאכותית במרפסת.');
    expect(p).toContain('אספתי 2 רפרנסים בקטגוריה "גינות"');
    expect(p).toContain(`1. https://www.tiktok.com/@g/video/${ID}`);
    expect(p).toContain('סוג: סרטון מטיקטוק');
    expect(p).toContain('ההערה שלי: אהבתי את השפה של האבנים');
    expect(p).toContain('2. https://www.instagram.com/reel/C2xYz_12345/');
    expect(p).toContain('שלב אחרי שלב');
    expect(p.split('מה אני צריך ממך')[0]).not.toMatch(/\n3\. /); // the empty file item is skipped
  });

  it('falls back to the category name when no goal is typed', () => {
    expect(buildPrompt({ goal: '  ', categoryName: 'גינות', items })).toContain('אני רוצה לבנות: גינות.');
  });

  it('builds a Claude link', () => {
    expect(claudeUrl('שלום')).toBe('https://claude.ai/new?q=%D7%A9%D7%9C%D7%95%D7%9D');
  });
});
