#!/usr/bin/env python3
"""
Pixel-exact screen corners. Every edge of a screen is measured on its own mask (the half-way point of the
soft alpha, to a fraction of a pixel) along the straight part only, and a line is fitted that ignores
fingers and other things in front. The corners are where the four lines meet.

Usage: python3 refit_quads.py <file.generated.ts> [template ids…]   (rewrites the quads in place)
"""
import base64
import io
import json
import re
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi


def edge_points(a, p0, p1, centre, span):
    d = p1 - p0
    length = np.linalg.norm(d)
    d /= length
    n = np.array([-d[1], d[0]])
    if np.dot(n, (p0 + p1) / 2 - centre) < 0:
        n = -n  # outwards
    reach = np.arange(-22, 22, 0.25)
    pts = []
    for t in np.linspace(span[0], span[1], 240):
        line = (p0 + d * (t * length))[None, :] + n[None, :] * reach[:, None]
        v = ndi.map_coordinates(a, [line[:, 1] - 0.5, line[:, 0] - 0.5], order=1)
        out = np.where((v[:-1] >= 0.5) & (v[1:] < 0.5))[0]
        # the first way out after a solid run: what is beyond the screen's own edge does not count
        for i in out:
            if v[max(0, i - 16):i + 1].min() >= 0.5:
                r = reach[i] + 0.25 * (v[i] - 0.5) / (v[i] - v[i + 1])
                pts.append(p0 + d * (t * length) + n * r)
                break
    return np.array(pts)


def fit(pts):
    """The line with the most points within 0.6 px, then least squares on those."""
    rng = np.random.default_rng(7)
    best = None
    for _ in range(600):
        i, j = rng.choice(len(pts), 2, replace=False)
        d = pts[j] - pts[i]
        if np.linalg.norm(d) < 8:
            continue
        d = d / np.linalg.norm(d)
        keep = np.abs((pts - pts[i]) @ np.array([-d[1], d[0]])) < 0.6
        if best is None or keep.sum() > best.sum():
            best = keep
    good = pts[best]
    mean = good.mean(0)
    _, _, vt = np.linalg.svd(good - mean)
    rms = float(np.sqrt(np.mean(((good - mean) @ vt[1]) ** 2)))
    return mean, vt[0], int(best.sum()), len(pts), rms


def meet(l1, l2):
    t = np.linalg.solve(np.array([l1[1], -l2[1]]).T, l2[0] - l1[0])
    return l1[0] + t[0] * l1[1]


def refit(a, quad):
    q = np.array(quad, float)
    report = []
    for _ in range(3):
        centre = q.mean(0)
        lines = []
        for i in range(4):  # top, right, bottom, left
            span = (0.27, 0.73) if i % 2 == 0 else (0.14, 0.86)  # clear of the rounded corners
            lines.append(fit(edge_points(a, q[i], q[(i + 1) % 4], centre, span)))
        q = np.array([meet(lines[3], lines[0]), meet(lines[0], lines[1]), meet(lines[1], lines[2]), meet(lines[2], lines[3])])
        report = [f'{l[2]}/{l[3]} rms {l[4]:.2f}' for l in lines]
    return q, report


def main():
    path, only = sys.argv[1], sys.argv[2:]
    text = open(path, encoding='utf-8').read()
    head = re.search(r'export const \w+[^=]*= (?=\[\{)', text)
    items, end = json.JSONDecoder().raw_decode(text, head.end())
    for t in items:
        if only and t['id'] not in only:
            continue
        for screen, matte in zip(t['screens'], t['mattes']):
            img = Image.open(io.BytesIO(base64.b64decode(matte))).convert('L')
            a = np.asarray(img, float) / 255
            k = img.width / t['width']  # quads are in template units
            q, report = refit(a, np.array(screen['quad']) * k)
            moved = np.abs(q / k - np.array(screen['quad'])).max()
            screen['quad'] = [[round(float(x), 2), round(float(y), 2)] for x, y in q / k]
            print(t['id'], screen['id'], 'matte', img.size, 'moved', round(float(moved), 2), report)
    open(path, 'w', encoding='utf-8').write(text[:head.end()] + json.dumps(items, ensure_ascii=False) + text[end:])


if __name__ == '__main__':
    main()
