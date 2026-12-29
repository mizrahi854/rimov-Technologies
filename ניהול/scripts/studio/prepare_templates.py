#!/usr/bin/env python3
"""
Mockup Studio — template preparation (run once, outputs are committed).

Input : the six green-screen concept PNGs (RIMOV-Mockup-Templates).
Output: src/studio/assets/templates.generated.ts containing, per template:
  - base   : PNG with the green screens removed (filled with the neighbouring frame colour)
             and green reflections on the floor neutralised
  - mattes : one soft alpha mask per screen (exact screen shape incl. rounded corners and
             anything standing in front of it), at template resolution
  - screens: four perspective corners per screen (TL, TR, BR, BL), measured by fitting
             lines to the visible screen edges, so the homography is exact.

Usage: python3 prepare_templates.py <templates-dir> <out.ts>
"""
import base64
import io
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

GREEN = np.array([4.0, 229.0, 2.0])
GS_FULL = 225.0  # g - max(r, b) of the pure keying green

META = {
    '01-macbook-front': ('macbook-front', 'מקבוק · חזית', ['laptop']),
    '02-iphone-angled': ('iphone-angled', 'אייפון · זווית', ['phone']),
    '03-macbook-iphone': ('macbook-iphone', 'מקבוק ואייפון', ['laptop', 'phone']),
    '04-dual-iphone': ('dual-iphone', 'שני אייפונים', ['phone', 'phone']),
    '05-macbook-perspective': ('macbook-perspective', 'מקבוק · פרספקטיבה', ['laptop']),
    '06-iphone-macbook-layered': ('iphone-before-macbook', 'אייפון לפני מקבוק', ['laptop', 'phone']),
}


def png_b64(arr, mode):
    buf = io.BytesIO()
    Image.fromarray(arr, mode).save(buf, 'PNG', optimize=True)
    return base64.b64encode(buf.getvalue()).decode()


def fit_line(pts):
    vx, vy, x0, y0 = cv2.fitLine(pts.astype(np.float32), cv2.DIST_HUBER, 0, 0.01, 0.01).ravel()
    return np.array([x0, y0]), np.array([vx, vy])


def intersect(l1, l2):
    (p1, d1), (p2, d2) = l1, l2
    A = np.array([d1, -d2]).T
    t = np.linalg.solve(A, p2 - p1)
    return p1 + t[0] * d1


def dense_polyline(poly):
    pts = []
    n = len(poly)
    for i in range(n):
        a, b = poly[i], poly[(i + 1) % n]
        L = max(1, int(np.linalg.norm(b - a) * 2))
        for t in np.linspace(0, 1, L, endpoint=False):
            pts.append(a + (b - a) * t)
    return np.array(pts)


def order_quad(pts):
    pts = np.asarray(pts, dtype=np.float64)
    s = pts.sum(1)
    d = pts[:, 0] - pts[:, 1]
    return np.array([pts[np.argmin(s)], pts[np.argmax(d)], pts[np.argmax(s)], pts[np.argmin(d)]])


def quad_for(comp_mask, occluders):
    """Four corners (TL,TR,BR,BL): lines fitted to the visible straight parts of the 4 edges.
    Rounded corners and the dynamic-island notch are ignored (convex hull + middle of each side);
    sides hidden behind another device inherit the direction of the opposite side."""
    cnts, _ = cv2.findContours(comp_mask.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    cnt = max(cnts, key=cv2.contourArea)
    hull = cv2.convexHull(cnt)[:, 0, :].astype(np.float64)
    dense = dense_polyline(hull)
    keep = np.ones(len(dense), bool)
    for (x0, y0, x1, y1) in occluders:
        m = 14
        keep &= ~((dense[:, 0] > x0 - m) & (dense[:, 0] < x1 + m) & (dense[:, 1] > y0 - m) & (dense[:, 1] < y1 + m))
    peri = cv2.arcLength(hull.astype(np.float32), True)
    init = None
    for eps in np.linspace(0.01, 0.25, 80):
        ap = cv2.approxPolyDP(hull.astype(np.float32), eps * peri, True)[:, 0, :]
        if len(ap) == 4:
            init = ap
            break
    if init is None:
        init = cv2.boxPoints(cv2.minAreaRect(hull.astype(np.float32)))
    corners = order_quad(init)
    for it in range(4):
        tol = 9.0 if it == 0 else 2.5
        fits = []
        for i in range(4):
            a, b = corners[i], corners[(i + 1) % 4]
            L = np.linalg.norm(b - a)
            n = (b - a) / L
            rel = dense - a
            t = rel @ n
            dist = np.abs(rel @ np.array([-n[1], n[0]]))
            sel = keep & (t > 0.2 * L) & (t < 0.8 * L) & (dist < tol)
            fits.append((dense[sel], L))
        lines = []
        for i, (pts, L) in enumerate(fits):
            span = 0 if len(pts) < 4 else np.ptp(pts @ ((corners[(i + 1) % 4] - corners[i]) / L))
            if len(pts) >= 4 and span > 0.35 * L:
                lines.append(fit_line(pts))
            else:
                # hidden side: keep the direction of the opposite side, anchor on what is visible
                opp = lines_prev[(i + 2) % 4] if it else None
                a, b = corners[i], corners[(i + 1) % 4]
                direction = (b - a) / L
                if opp is not None:
                    direction = opp[1] if np.dot(opp[1], direction) > 0 else -opp[1]
                a2, b2 = corners[i], corners[(i + 1) % 4]
                n2 = (b2 - a2) / L
                rel2 = dense - a2
                t2 = rel2 @ n2
                d2 = np.abs(rel2 @ np.array([-n2[1], n2[0]]))
                vis = dense[keep & (t2 > 0.03 * L) & (t2 < 0.97 * L) & (d2 < 12)]
                anchor = vis.mean(0) if len(vis) >= 3 else ((a + b) / 2)
                lines.append((anchor, direction))
        lines_prev = lines
        corners = np.array([intersect(lines[3], lines[0]), intersect(lines[0], lines[1]),
                            intersect(lines[1], lines[2]), intersect(lines[2], lines[3])])
    return corners


def process(path: Path):
    key = path.stem
    rgb = np.asarray(Image.open(path).convert('RGB')).astype(np.float64)
    h, w, _ = rgb.shape
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    gs = g - np.maximum(r, b)

    strong = (gs > 120) & (g > 150)
    strong = ndi.binary_opening(strong, iterations=1)
    lab, n = ndi.label(strong)
    sizes = ndi.sum(strong, lab, range(1, n + 1))
    comps = [i + 1 for i, s in enumerate(sizes) if s > 1500]
    comps.sort(key=lambda i: ndi.center_of_mass(lab == i)[1])  # left → right
    kinds = META[key][2]
    # match laptops/phones to components by size (laptop is the wide one)
    info = []
    for i in comps:
        ys, xs = np.where(lab == i)
        info.append({'id': i, 'x0': xs.min(), 'x1': xs.max(), 'y0': ys.min(), 'y1': ys.max(),
                     'wide': (xs.max() - xs.min()) > (ys.max() - ys.min())})
    # order: keep script order from META (laptop first when present)
    if 'laptop' in kinds:
        info.sort(key=lambda d: (not d['wide'], d['x0']))
    boxes = [(d['x0'], d['y0'], d['x1'], d['y1']) for d in info]

    alpha_total = np.zeros((h, w))
    mattes, screens = [], []
    base = rgb.copy()
    for idx, d in enumerate(info):
        comp = lab == d['id']
        region = ndi.binary_dilation(comp, iterations=3)
        # soft matte: unmix against pure green inside the dilated region
        a = np.clip((gs - 6.0) / (GS_FULL - 6.0), 0, 1)
        a = np.where(region, a, 0.0)
        a = np.where(ndi.binary_erosion(comp, iterations=1), 1.0, a)
        a[a < 0.03] = 0.0
        a[a > 0.97] = 1.0
        alpha_total = np.maximum(alpha_total, a)
        mattes.append(a)
        others = [bx for j, bx in enumerate(boxes) if j != idx]
        # only exclude other devices that really sit in front (they overlap this one's bbox)
        occ = [bx for bx in others if not (bx[2] < d['x0'] or bx[0] > d['x1'] or bx[3] < d['y0'] or bx[1] > d['y1'])]
        q = quad_for(ndi.binary_fill_holes(comp), occ)
        kind = kinds[idx] if idx < len(kinds) else ('laptop' if d['wide'] else 'phone')
        screens.append({'id': f'{kind}{idx + 1}' if kinds.count(kind) > 1 else kind, 'kind': kind,
                        'quad': [[round(float(x), 2), round(float(y), 2)] for x, y in q]})

    # ---- base: remove the keyed screens and any green spill ----
    a = alpha_total
    # frame colour under partially-covered edge pixels
    with np.errstate(divide='ignore', invalid='ignore'):
        unmixed = (rgb - a[..., None] * GREEN) / np.clip(1 - a[..., None], 0.05, 1)
    unmixed = np.clip(unmixed, 0, 255)
    solid = a > 0.7
    # nearest non-solid pixel fills the solid interior (it is replaced by the screenshot anyway)
    idx_y, idx_x = ndi.distance_transform_edt(solid, return_distances=False, return_indices=True)
    filled = unmixed[idx_y, idx_x]
    base = np.where((a > 0.0)[..., None], np.where(solid[..., None], filled, unmixed), rgb)
    # green reflections on the floor / spill on the frame → neutral light
    br, bg, bb = base[..., 0], base[..., 1], base[..., 2]
    excess = np.clip(bg - np.maximum(br, bb), 0, None)
    spill = excess > 2
    br = np.where(spill, br + excess * 0.55, br)
    bb = np.where(spill, bb + excess * 0.55, bb)
    bg = np.where(spill, bg - excess * 0.45, bg)
    base = np.stack([br, bg, bb], -1)
    base = np.clip(base, 0, 255).astype(np.uint8)

    return {
        'id': META[key][0],
        'name': META[key][1],
        'width': w, 'height': h,
        'screens': screens,
        'base': png_b64(base, 'RGB'),
        'mattes': [png_b64((m * 255).round().astype(np.uint8), 'L') for m in mattes],
    }


def main():
    src, out = Path(sys.argv[1]), Path(sys.argv[2])
    items = [process(src / f'{k}.png') for k in META]
    for it in items:
        print(it['id'], it['width'], it['height'], json.dumps(it['screens']))
    body = json.dumps(items, ensure_ascii=False)
    out.write_text(
        '// GENERATED by scripts/studio/prepare_templates.py — do not edit by hand.\n'
        "export interface RawTemplate { id: string; name: string; width: number; height: number;\n"
        "  screens: { id: string; kind: 'laptop' | 'phone'; quad: number[][]; /** only when the screen is not the usual shape of its kind */ aspect?: number }[]; base: string; mattes: string[]; }\n"
        f'export const RAW_TEMPLATES: RawTemplate[] = {body};\n'
    )


if __name__ == '__main__':
    main()
