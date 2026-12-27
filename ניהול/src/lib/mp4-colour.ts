/**
 * Safari labels a film drawn on a canvas as full-range although the picture inside is ordinary, limited-range BT.709
 * (its own stream header says so). A player that believes the label washes the colours out, so it is put right in
 * place: same length, nothing else in the file moves.
 */
export function labelColour(file: ArrayBuffer): ArrayBuffer {
  const b = new Uint8Array(file), v = new DataView(file);
  const is = (at: number, name: string) => [...name].every((c, i) => b[at + i] === c.charCodeAt(0));
  // the label sits in the index (moov), which comes before the picture data
  for (let at = 0; at + 8 <= b.length;) {
    const size = v.getUint32(at);
    if (is(at + 4, 'moov')) {
      for (let i = at + 8; i + 15 <= Math.min(at + size, b.length); i++) {
        // primaries, transfer, matrix (1 = BT.709), then the full-range bit
        if (is(i, 'colrnclx') && v.getUint16(i + 8) === 1 && v.getUint16(i + 12) === 1 && b[i + 14]) { v.setUint16(i + 10, 1); b[i + 14] = 0; }
      }
      break;
    }
    if (size < 8) break;
    at += size;
  }
  return file;
}
