"""
Builds the three hand templates from a real photo: Pexels 8217475 (free licence, commercial use allowed, no credit needed).
The hand is cut out of its grey wall, and the photographed phone is replaced by a current one drawn in its place.

  curl -L -o photo.jpg "https://images.pexels.com/photos/8217475/pexels-photo-8217475.jpeg?w=3200"
  swift scripts/studio/cut_subject.swift photo.jpg mask.png
  python3 scripts/studio/prepare_hand.py photo.jpg mask.png [preview folder]
"""
import base64, json, os, sys
import cv2
import numpy as np

S = 3.2  # photo pixels per unit; every measure below is in units of the 1000 × 1500 photo
photo = cv2.imread(sys.argv[1]).astype(np.float32)
subject = cv2.imread(sys.argv[2], 0).astype(np.float32) / 255
H, W = photo.shape[:2]
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
X, Y = xx / S, yy / S
blur = lambda a, r: cv2.GaussianBlur(a, (0, 0), r * S)
step = lambda a, lo, hi: np.clip((a - lo) / (hi - lo), 0, 1)

# ── the skin: warm against a wall, a case and a bezel that have no colour at all ──
warm = cv2.GaussianBlur(photo[..., 2] - photo[..., 0], (0, 0), 1.6)
core = ((warm > 34) & (subject > .5)).astype(np.uint8)
core = cv2.morphologyEx(core, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(core)
core = np.isin(lab, [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] > 4000]).astype(np.uint8)
# shiny nails and knuckles are pale: closed from the inside, never past the subject
closed = cv2.morphologyEx(core, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (61, 61)))
pale = closed.astype(bool) & (subject > .9) & (photo.min(axis=2) < 236) & (warm > 9)
solid = cv2.erode((core.astype(bool) | pale).astype(np.uint8), np.ones((7, 7), np.uint8))
f = solid.astype(np.float32)
near = blur(f, 3) + 1e-4
skin_warm = blur(warm * f, 3) / near
alpha = np.where(near > .004, step(warm, 5, np.maximum(skin_warm * .72, 22)), 0)
alpha = np.maximum(alpha, cv2.GaussianBlur(f, (0, 0), 1.2))
alpha *= cv2.dilate(solid, np.ones((23, 23), np.uint8))
alpha = step(blur(alpha, 1.5), .3, .7)  # an even outline, without the grain of the photo

# the shiny fingertips are as pale as the wall: their outlines are traced by hand
INDEX = [(323, 577), (312, 578.5), (300, 580), (288, 583), (277, 590), (269, 599), (265.5, 608), (265.5, 617), (268, 626), (274, 635), (283, 643), (296, 650), (308, 654), (323, 657)]
MIDDLE = [(320, 826), (311, 831), (300, 834.7), (295, 835.2), (288, 834.2), (283, 831.700), (279.500, 827.5), (277.4, 820), (274.300, 813), (271.400, 805), (270.300, 795), (270.2, 785), (269.8, 775), (269, 765), (269.300, 757), (270.900, 747), (274, 738), (279.300, 731.300), (286.300, 726.300), (300, 719.900), (310, 715.400), (323, 710), (323, 750), (326, 760), (330.700, 773), (332.800, 788), (332.800, 798), (330.700, 810), (326.500, 819)]
RING = [(323, 832), (310, 839.300), (303, 843.900), (296, 849.900), (288.300, 858.300), (280.300, 868.300), (272.400, 877.300), (269, 884), (267, 893), (266, 902), (267.500, 910), (271.400, 918), (278.300, 927.800), (288.300, 938.700), (300, 949.200), (310, 956.700), (317, 961.600), (324, 964.600), (331, 965.500), (338, 964.500), (345, 960.700), (352, 954.700), (357.700, 946), (361.600, 935), (363.200, 925), (362, 914), (358.600, 904), (352.700, 895.300), (345.700, 886.400), (337, 877), (328, 869.500), (323, 865)]
LITTLE = [(323, 965), (310, 969.300), (300, 973.400), (291.300, 979.300), (285.400, 987.200), (282.400, 996), (280.400, 1005), (279, 1013), (279.500, 1021), (283.400, 1030), (286.400, 1037), (289.300, 1042.800), (293.200, 1047.200), (300, 1050.500), (307, 1051.200), (315, 1050), (321.700, 1047.500), (326.600, 1041.700), (330.700, 1034), (335.500, 1026), (336.800, 1016), (336, 1005), (333.600, 996), (329.600, 988.300), (324.700, 981.400), (323, 979)]
def traced(points, soft=.45):
    pts = np.float32(points)
    for _ in range(3): pts = np.stack([pts * .75 + np.roll(pts, -1, 0) * .25, pts * .25 + np.roll(pts, -1, 0) * .75], 1).reshape(-1, 2)
    m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [np.round(pts * S * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    return blur(m.astype(np.float32) / 255, soft)
tips = {k: traced(v) for k, v in dict(i=INDEX, m=MIDDLE, r=RING, l=LITTLE).items()}
fingers = np.max(list(tips.values()), axis=0)
# in front of the phone: only the part of each tip that wraps over its edge
wraps = np.max([
    traced([p for p in MIDDLE if p[0] != 323 and p != (310, 715.4)][:19] + [(306, 722), (313, 736), (318, 745)] + MIDDLE[23:]),
    traced(RING[2:-1] + [(319, 862), (312, 855)]),
    traced(LITTLE[2:-1] + [(319, 976), (311, 970.5)]),
], axis=0)
alpha = np.where(X < 420, fingers, alpha)
solid = np.where(X < 420, (fingers > .97), solid).astype(np.uint8)
# colour pulled outwards from inside the skin, so no grey of the wall stays on the edge
inner = cv2.erode(solid, np.ones((5, 5), np.uint8)).astype(np.float32)
color = photo.copy()
fill = np.zeros_like(photo); got = np.zeros((H, W), np.float32)
for r in (1.2, 2.5, 5, 10):
    w = blur(inner, r); c = np.dstack([blur(photo[..., i] * inner, r) for i in range(3)]) / (w[..., None] + 1e-5)
    use = (got < .5) & (w > .02)
    fill[use] = c[use]; got[use] = 1
edge = cv2.GaussianBlur(inner, (0, 0), 2)[..., None]
color = photo * edge + fill * (1 - edge)

# ── the ring finger reaches far over the glass: eased back a little so it hides less of the page ──
L, R, B = 315.0, 673.5, 1141.0          # outline of the new phone
PW = R - L; PH = PW * 146.6 / 70.6; T = B - PH
pull = 17 * step(X, 296, 363) * step(Y, 846, 880) * (1 - step(Y, 965, 985)) * (X < 420)
# output x looks up a point further right in the photo
mx, my = (X + pull) * S, yy
left = X < 420
sk_a = np.where(left, cv2.remap(alpha, mx.astype(np.float32), my, cv2.INTER_LINEAR), alpha)
sk_c = np.where(left[..., None], cv2.remap(color, mx.astype(np.float32), my, cv2.INTER_LINEAR), color)

# ── the phone ──
def rounded(l, t, r, b, rad):
    cx, cy, hw, hh = (l + r) / 2, (t + b) / 2, (r - l) / 2, (b - t) / 2
    qx, qy = np.abs(X - cx) - hw + rad, np.abs(Y - cy) - hh + rad
    return -(np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - rad)  # > 0 inside
aa = lambda d: np.clip(d * S + .5, 0, 1)
body = rounded(L, T, R, B, PW * .163)
rim = 4.6
bez = 11.2
glass = rounded(L + bez, T + bez, R - bez, B - bez, PW * .163 - bez + 1.5)
stops = np.array([0, .7, 1.5, 2.7, 3.5, 4.1, rim, 99])
tone = np.array([112, 160, 226, 238, 176, 74, 9, 9], np.float32)
g = np.interp(body, stops, tone).astype(np.float32)
light = .90 + .10 * np.cos((X - L) / PW * 6.283) - .10 * step(Y, T + PH * .55, B)
phone = np.dstack([g * .955, g * .98, g]) * np.where(body < rim, light, 1)[..., None]
island = rounded((L + R) / 2 - PW * .148, T + PW * .063, (L + R) / 2 + PW * .148, T + PW * .063 + PW * .087, PW * .0435)
lens = np.hypot(X - ((L + R) / 2 + PW * .104), Y - (T + PW * .1065))
phone = np.where((island > -1)[..., None], np.float32([4, 4, 4]), phone)
phone = phone + (np.clip(1 - np.abs(lens - 5.4) / 1.3, 0, 1) * 16)[..., None] + np.float32([46, 22, 10]) * np.clip(1 - lens / 3.8, 0, 1)[..., None]
phone_a = aa(body)
keys = np.zeros((H, W), np.float32)
for side, y, h in ((-1, .190, .034), (-1, .262, .064), (-1, .345, .064), (1, .300, .100)):
    x0 = L - 2.6 if side < 0 else R - 3
    keys = np.maximum(keys, aa(rounded(x0, T + PH * y, x0 + 5.6, T + PH * (y + h), 1.6)))
key_tone = np.dstack([np.full((H, W), v, np.float32) for v in (150, 155, 158)]) * (.78 + .3 * step(np.abs(X - (L + R) / 2) - PW / 2, 2.6, 0.4))[..., None]

# ── behind the phone: palm and arm · in front of it: the fingertips and the thumb ──
wraps = cv2.remap(wraps, mx.astype(np.float32), my, cv2.INTER_LINEAR)
front = np.where(X < 420, wraps, sk_a * (1 - step(Y, 705, 735)) * (X > 640)).astype(np.float32)
hug = blur(phone_a, 5) * .42 + blur(phone_a, 1.6) * .3   # the phone darkens the skin right beside it
behind = sk_c * (1 - np.clip(hug * step(Y, 700, 760), 0, .6) * step(X, 440, 560))[..., None]

def over(dst_c, dst_a, c, a):
    out = a + dst_a * (1 - a)
    return (c * a[..., None] + dst_c * (dst_a * (1 - a))[..., None]) / np.maximum(out, 1e-4)[..., None], out
c, a = behind, sk_a
c, a = over(c, a, key_tone, keys)
c, a = over(c, a, phone, phone_a)
fa = front
contact = np.clip(blur(fa, 2.2) * 1.1, 0, .55) * phone_a * (1 - aa(body - rim))
c = c * (1 - contact)[..., None]
c, a = over(c, a, sk_c, fa)
matte = aa(glass) * (1 - aa(island)) * (1 - fa)
# where a fingertip ends over the glass the page is blended straight onto clean skin
on_glass = (aa(glass) > .5) & (fa > .01)
c = np.where(on_glass[..., None], sk_c, c)

quad = [[L + bez, T + bez], [R - bez, T + bez], [R - bez, B - bez], [L + bez, B - bez]]
mid = (L + R) / 2

def cut(id_, name, w, h, x0, y0, width, plate, px):
    k = w / width; hh = width * h / w
    assert x0 + width <= 1000 or sk_a[int((y0) * S):int((y0 + hh) * S), -1].max() < .02, id_
    M = np.float32([[px / w * k / S * 1, 0, -x0 * k * px / w], [0, px / w * k / S, -y0 * k * px / w]])
    size = (px, round(px * h / w))
    pre = np.dstack([c * a[..., None], a[..., None] * 255])
    # reduced with area averaging first: the photo is larger than the template
    z = px / w * k / S
    if z < .75: src = cv2.GaussianBlur(np.dstack([pre, matte * 255]), (0, 0), .36 / z)
    else: src = np.dstack([pre, matte * 255])
    o = np.dstack([cv2.warpAffine(src[..., i], M, size, flags=cv2.INTER_CUBIC, borderValue=0) for i in range(5)])
    oa = np.clip(o[..., 3:4], 0, 255)
    rgba = np.dstack([np.clip(o[..., :3] / np.maximum(oa / 255, 1e-3), 0, 255), oa]).round().astype(np.uint8)
    m = np.clip(o[..., 4], 0, 255).round().astype(np.uint8)
    enc = lambda i, q: cv2.imencode('.webp', i, [cv2.IMWRITE_WEBP_QUALITY, q])[1].tobytes()
    base = enc(rgba, 91)
    if len(sys.argv) > 3: cv2.imwrite(os.path.join(sys.argv[3], id_ + '.png'), rgba)
    b64 = lambda b: base64.b64encode(b).decode()
    q = [[round((x - x0) * k, 2), round((y - y0) * k, 2)] for x, y in quad]
    print(id_, len(base) // 1024, 'KB', q)
    return dict(id=id_, name=name, width=w, height=h, plate=plate, screens=[dict(id='phone', kind='phone', quad=q)], base=b64(base), mattes=[b64(enc(np.dstack([m] * 3), 92))])

full = PH / .64
out = [
    cut('studio-hand', 'יד אמיתית · לאורך', 800, 1000, mid - full * .4, T - full * .16, full * .8, 'glow', 2000),
    cut('hand-tall', 'יד אמיתית · מקרוב', 800, 1000, mid - 1010 * .4, T - 1010 * .1, 1010 * .8, 'glow', 2000),
    cut('hand-wide', 'יד אמיתית · לרוחב', 762, 334, mid - 800, T - 48, 1600, 'glow', 1900),
]
dst = os.path.join(os.path.dirname(__file__), '../../src/studio/assets/hand.generated.ts')
with open(dst, 'w') as fh:
    fh.write('// GENERATED by scripts/studio/prepare_hand.py from a real photo (Pexels 8217475, free licence). Do not edit by hand.\n'
             "import type { RawTemplate } from './templates.generated';\n"
             "export const HAND_TEMPLATES: (RawTemplate & { plate: 'glow' })[] = " + json.dumps(out, ensure_ascii=False) + ';\n')
