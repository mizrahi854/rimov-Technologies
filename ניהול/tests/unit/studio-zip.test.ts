import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { makeZip } from '@/app/site/studio/_lib/zip';

describe('makeZip', () => {
  it('produces a valid archive with the exact file contents (nested folders)', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'mk-zip-'));
    const a = new Uint8Array(70000).map((_, i) => (i * 31) % 251);
    const zip = await makeZip([
      { name: 'mockups/rimov-01.png', data: new Blob([a]) },
      { name: 'originals/desktop-02-hero.webp', data: new Blob(['hello']) },
    ]);
    const file = path.join(dir, 't.zip');
    writeFileSync(file, Buffer.from(await zip.arrayBuffer()));
    const out = execFileSync('unzip', ['-t', file]).toString();
    expect(out).toMatch(/No errors detected/);
    execFileSync('unzip', ['-o', '-q', file, '-d', path.join(dir, 'x')]);
    expect(Buffer.compare(readFileSync(path.join(dir, 'x/mockups/rimov-01.png')), Buffer.from(a))).toBe(0);
    expect(readFileSync(path.join(dir, 'x/originals/desktop-02-hero.webp'), 'utf8')).toBe('hello');
  });
});
