/** Every JSON inside a ZIP (or a plain .json file), parsed. Reads the archive in the browser; nothing is uploaded. */
export async function jsonsIn(file: File): Promise<unknown[]> {
  const buf = await file.arrayBuffer();
  const v = new DataView(buf);
  const parse = (t: string) => { try { return [JSON.parse(t.replace(/^\uFEFF/, '')) as unknown]; } catch { return []; } };
  if (buf.byteLength < 22 || v.getUint32(0, true) !== 0x04034b50) return parse(new TextDecoder().decode(buf));
  let end = buf.byteLength - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) return [];
  const out: unknown[] = [];
  let p = v.getUint32(end + 16, true);
  for (let i = v.getUint16(end + 10, true); i > 0 && p + 46 <= buf.byteLength && v.getUint32(p, true) === 0x02014b50; i--) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), full = v.getUint32(p + 24, true), at = v.getUint32(p + 42, true);
    const nameLen = v.getUint16(p + 28, true);
    const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nameLen));
    p += 46 + nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (!/\.json$/i.test(name) || full > 30_000_000) continue;
    const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
    const raw = new Blob([new Uint8Array(buf, from, size)]);
    const text = method === 0 ? await raw.text() : method === 8 ? await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : '';
    out.push(...parse(text));
  }
  return out;
}
