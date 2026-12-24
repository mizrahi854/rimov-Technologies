'use client';

import { useId, useMemo, useRef, useState } from 'react';
import { dayLabel, dayLong, fmt } from '@/lib/site/analytics';

export interface Pt { day: string; a: number; b?: number; marks?: number }

/** Smooth path through points (monotone-ish Catmull-Rom → Bezier). */
function smooth(pts: [number, number][]) {
  if (pts.length < 2) return pts.length ? `M${pts[0]![0]},${pts[0]![1]}` : '';
  let d = `M${pts[0]![0]},${pts[0]![1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[i + 2] ?? p2;
    const t = 0.18;
    const lo = Math.min(p1[1], p2[1]);
    const hi = Math.max(p1[1], p2[1]);
    const clamp = (v: number) => Math.min(hi, Math.max(lo, v)); // never overshoot: no dip below zero between points
    const c1 = [p1[0] + (p2[0] - p0[0]) * t, clamp(p1[1] + (p2[1] - p0[1]) * t)];
    const c2 = [p2[0] - (p3[0] - p1[0]) * t, clamp(p2[1] - (p3[1] - p1[1]) * t)];
    d += ` C${c1[0]!.toFixed(1)},${c1[1]!.toFixed(1)} ${c2[0]!.toFixed(1)},${c2[1]!.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

/** Two-series area chart with a hover read-out. `marks` draws a dot per day (e.g. leads). RTL: the latest day is on the left. */
export function AreaChart({ points, aLabel, bLabel, markLabel, height = 260 }: { points: Pt[]; aLabel: string; bLabel?: string; markLabel?: string; height?: number }) {
  const uid = useId().replace(/:/g, '');
  const box = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const W = 800;
  const H = 240;
  const padT = 18;
  const padB = 8;
  const max = Math.max(4, ...points.map((p) => Math.max(p.a, p.b ?? 0)));
  const nice = Math.ceil(max / 4) * 4;
  const n = points.length;
  const x = (i: number) => (n <= 1 ? W / 2 : W - (i / (n - 1)) * W);
  const y = (v: number) => padT + (1 - v / nice) * (H - padT - padB);
  const A = useMemo(() => points.map((p, i) => [x(i), y(p.a)] as [number, number]), [points]); // eslint-disable-line react-hooks/exhaustive-deps
  const B = useMemo(() => (points.some((p) => p.b != null) ? points.map((p, i) => [x(i), y(p.b ?? 0)] as [number, number]) : null), [points]); // eslint-disable-line react-hooks/exhaustive-deps
  const pathA = smooth(A);
  const area = A.length > 1 ? `${pathA} L${A[A.length - 1]![0]},${H - padB} L${A[0]![0]},${H - padB} Z` : '';
  const move = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    const rel = 1 - (e.clientX - r.left) / r.width; // RTL
    setHover(Math.min(n - 1, Math.max(0, Math.round(rel * (n - 1)))));
  };
  const hp = hover != null ? points[hover]! : null;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const labelEvery = Math.max(1, Math.ceil(n / 7));
  return (
    <div className="an-chart" style={{ height }}>
      <div className="an-chart__plot" ref={box} onPointerMove={move} onPointerLeave={() => setHover(null)} role="img"
        aria-label={`${aLabel}${bLabel ? ` ו${bLabel}` : ''} לפי יום. ${points.map((p) => `${dayLabel(p.day)}: ${p.a}`).join(', ')}`}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id={`g${uid}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--a-line1)" stopOpacity="0.28" />
              <stop offset="1" stopColor="var(--a-line1)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((t) => <line key={t} x1="0" x2={W} y1={padT + t * (H - padT - padB)} y2={padT + t * (H - padT - padB)} stroke="var(--a-grid)" strokeDasharray={t === 1 ? '' : '3 6'} vectorEffect="non-scaling-stroke" />)}
          {area && <path d={area} fill={`url(#g${uid})`} className="an-chart__area" />}
          {B && <path d={smooth(B)} fill="none" stroke="var(--a-line2)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinecap="round" opacity=".9" />}
          <path d={pathA} fill="none" stroke="var(--a-line1)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" className="an-chart__line" />
          {hover != null && <line x1={x(hover)} x2={x(hover)} y1="0" y2={H} stroke="var(--a-ink)" strokeOpacity=".25" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />}
        </svg>
        <div className="an-chart__yaxis" aria-hidden>{ticks.map((t) => <span key={t}>{fmt(nice * (1 - t))}</span>)}</div>
        {points.map((p, i) => (p.marks ? <i key={p.day} className="an-chart__mark" style={{ insetInlineStart: `${(n <= 1 ? 50 : (i / (n - 1)) * 100)}%`, top: `${(y(p.a) / H) * 100}%` }} title={`${markLabel ?? ''} ${p.marks}`} /> : null))}
        {hover != null && (
          <i className="an-chart__dot" style={{ insetInlineStart: `${n <= 1 ? 50 : (hover / (n - 1)) * 100}%`, top: `${(y(points[hover]!.a) / H) * 100}%` }} />
        )}
        {hp && (
          <div className="an-chart__tip" style={{ insetInlineStart: `${n <= 1 ? 50 : (hover! / (n - 1)) * 100}%` }}>
            <b>{dayLong(hp.day)}</b>
            <span><i style={{ background: 'var(--a-line1)' }} />{aLabel}<strong>{fmt(hp.a)}</strong></span>
            {bLabel && <span><i style={{ background: 'var(--a-line2)' }} />{bLabel}<strong>{fmt(hp.b ?? 0)}</strong></span>}
            {markLabel && hp.marks != null && <span><i className="an-chart__mark-key" />{markLabel}<strong>{fmt(hp.marks)}</strong></span>}
          </div>
        )}
      </div>
      <div className="an-chart__xaxis" aria-hidden>
        {points.map((p, i) => <span key={p.day}>{i % labelEvery === 0 || i === n - 1 ? dayLabel(p.day) : ''}</span>)}
      </div>
    </div>
  );
}

export function Spark({ values, up = true }: { values: number[]; up?: boolean }) {
  const W = 96;
  const H = 30;
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => [values.length <= 1 ? W / 2 : W - (i / (values.length - 1)) * W, H - 3 - (v / max) * (H - 6)] as [number, number]);
  if (values.length < 2 || max === 0) return <svg className="an-spark" viewBox={`0 0 ${W} ${H}`} aria-hidden><line x1="0" x2={W} y1={H - 3} y2={H - 3} stroke="var(--a-grid)" strokeWidth="2" strokeLinecap="round" /></svg>;
  return (
    <svg className="an-spark" viewBox={`0 0 ${W} ${H}`} aria-hidden>
      <path d={smooth(pts)} fill="none" stroke={up ? 'var(--a-spark)' : 'var(--a-down)'} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function Donut({ rows, total, label }: { rows: { label: string; n: number; color: string }[]; total: number; label: string }) {
  const R = 52;
  const C = 2 * Math.PI * R;
  const nonzero = rows.filter((r) => r.n > 0);
  const sum = nonzero.reduce((a, r) => a + r.n, 0) || 1;
  const before = (i: number) => (nonzero.slice(0, i).reduce((a, r) => a + r.n, 0) / sum) * C;
  return (
    <svg className="an-donut" viewBox="0 0 132 132" role="img" aria-label={`${fmt(total)} ${label}`}>
      <circle cx="66" cy="66" r={R} fill="none" stroke="var(--a-grid)" strokeWidth="14" />
      {nonzero.map((r, i) => {
        const len = (r.n / sum) * C;
        const off = before(i);
        return <circle key={r.label} cx="66" cy="66" r={R} fill="none" stroke={r.color} strokeWidth="14" strokeDasharray={`${Math.max(0, len - 3)} ${C}`} strokeDashoffset={-off} transform="rotate(-90 66 66)" strokeLinecap="round" />;
      })}
      <text x="66" y="64" textAnchor="middle" className="an-donut__n">{fmt(total)}</text>
      <text x="66" y="82" textAnchor="middle" className="an-donut__l">{label}</text>
    </svg>
  );
}

/** Horizontal bars with a label, a value and an optional sub-line. */
export function HBars({ rows, color = 'var(--a-bar)', empty = 'אין עדיין נתונים בטווח הזה.' }: { rows: { label: string; value: number; sub?: string; color?: string; href?: string }[]; color?: string; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="an-empty-line">{empty}</p>;
  return (
    <ul className="an-hbars">
      {rows.map((r) => (
        <li key={r.label}>
          <span className="an-hbars__top"><span className="an-hbars__label">{r.label}</span><b>{fmt(r.value)}</b></span>
          <span className="an-hbars__track"><span style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, background: r.color ?? color }} /></span>
          {r.sub && <small>{r.sub}</small>}
        </li>
      ))}
    </ul>
  );
}
