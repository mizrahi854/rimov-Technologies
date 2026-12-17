/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck — pixel/matrix hot loops index typed arrays directly; covered by tests/unit/studio-engine.test.ts
/**
 * Projective (homography) maths for Mockup Studio.
 * A homography is a 3×3 matrix that maps one 4-point quadrilateral onto another,
 * which is what lets a flat screenshot lie correctly on a tilted device screen.
 */
export type Pt = readonly [number, number];
export type Mat3 = readonly [number, number, number, number, number, number, number, number, number];

/** Solves the 8 unknowns of the homography mapping src[i] → dst[i] (Gaussian elimination). */
export function homographyFromPoints(src: readonly Pt[], dst: readonly Pt[]): Mat3 {
  if (src.length !== 4 || dst.length !== 4) throw new Error('four points are required');
  const A: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i];
    const [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  const n = 8;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-12) throw new Error('degenerate quad');
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] / A[c][c];
      for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k];
    }
  }
  const h = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = A[r][n];
    for (let k = r + 1; k < n; k++) s -= A[r][k] * h[k];
    h[r] = s / A[r][r];
  }
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
}

export function applyHomography(m: Mat3, x: number, y: number): [number, number] {
  const w = m[6] * x + m[7] * y + m[8];
  return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w];
}
