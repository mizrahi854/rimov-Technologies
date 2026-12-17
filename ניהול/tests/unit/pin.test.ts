import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

describe('pin crypto', () => {
  it('opens only with the same code and secret', async () => {
    process.env.RIMOV_PIN_SECRET = 'x'.repeat(48);
    const { lookupFor, open, seal } = await import('@/server/pin');
    const box = seal('1306', 'Secret-Pass');
    expect(open('1306', box)).toBe('Secret-Pass');
    expect(open('1307', box)).toBeNull();
    expect(lookupFor('1306')).toMatch(/^[0-9a-f]{64}$/);
    expect(lookupFor('1306')).not.toBe(lookupFor('1307'));
  });
});
