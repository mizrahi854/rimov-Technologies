import { ImageResponse } from 'next/og';
import { WORDMARK_PATH } from './wordmark-path';

/** Brand icon: white RIMOV wordmark on ink. `crop` shows only the R for tiny sizes. */
export function iconResponse(size: number, opts: { maskable?: boolean; crop?: boolean } = {}) {
  const pad = opts.maskable ? 0.24 : 0.16;
  const w = Math.round(size * (1 - pad * 2));
  const viewBox = opts.crop ? '0 0 232 173' : '0 0 1239 173';
  const ratio = opts.crop ? 232 / 173 : 1239 / 173;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0b0b0b' }}>
        <svg width={opts.crop ? Math.round(size * 0.62) : w} height={Math.round((opts.crop ? size * 0.62 : w) / ratio)} viewBox={viewBox} fill="#ffffff">
          <path d={WORDMARK_PATH} />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
