"""Waypoint style 4 (Terrain towns). Usage: python3 render_terrain.py [out_dir]
Needs numpy, opencv-python and cairocffi.

Render the contour landscape with five towns (one per workspace) and close-ups of each town.

Painter's algorithm over grid rows, back to front: each row fills its quads (slope-lit), then draws the
contour segments that cross it, then any building whose base sits in that row. Nearer rows overdraw
farther ones, so hills hide what is behind them. Glow is a blurred copy of the bright lines.
"""
import json, math, sys
import numpy as np
import cairocffi as cairo
import cv2

WS = [
 {
  "id": "research",
  "windows": [
   [
    "VS Code",
    "glimpse",
    "live",
    0.62
   ],
   [
    "Chrome",
    "UMAP paper",
    "live",
    0.41
   ],
   [
    "Terminal",
    "ts-baseline",
    "live",
    0.18
   ],
   [
    "Zotero",
    "library",
    "sleep",
    0.69
   ]
  ]
 },
 {
  "id": "academic",
  "windows": [
   [
    "Canvas",
    "CS 344",
    "live",
    0.38
   ],
   [
    "Notability",
    "Linear algebra",
    "sleep",
    0.27
   ],
   [
    "Chrome",
    "Algorithms notes",
    "live",
    0.45
   ]
  ]
 },
 {
  "id": "internships",
  "windows": [
   [
    "Sheets",
    "Tracker",
    "live",
    0.33
   ],
   [
    "Chrome",
    "Jane Street portal",
    "live",
    0.29
   ],
   [
    "Chrome",
    "Two Sigma",
    "sleep",
    0.28
   ]
  ]
 },
 {
  "id": "realtorch",
  "windows": [
   [
    "Slack",
    "RealTorch",
    "live",
    0.52
   ],
   [
    "VS Code",
    "realtorch-web",
    "sleep",
    0.61
   ],
   [
    "Linear",
    "Sprint 3",
    "live",
    0.27
   ]
  ]
 },
 {
  "id": "prep",
  "windows": [
   [
    "Chrome",
    "LeetCode",
    "sleep",
    0.44
   ],
   [
    "Obsidian",
    "NeetCode 150",
    "sleep",
    0.26
   ]
  ]
 }
]
OUT = sys.argv[1] if len(sys.argv) > 1 else "."
rng = np.random.default_rng(7)
GW, GD = 320, 240            # grid cells across, deep
WX, WY = 34.0, 26.0          # world size


def value_noise(w, h, scale, seed):
    r = np.random.default_rng(seed)
    gx, gy = int(w / scale) + 3, int(h / scale) + 3
    g = r.random((gy, gx))
    ys, xs = np.mgrid[0:h, 0:w] / scale
    x0, y0 = xs.astype(int), ys.astype(int)
    fx, fy = xs - x0, ys - y0
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a = g[y0, x0] * (1 - fx) + g[y0, x0 + 1] * fx
    b = g[y0 + 1, x0] * (1 - fx) + g[y0 + 1, x0 + 1] * fx
    return a * (1 - fy) + b * fy


def heightmap():
    h = np.zeros((GD + 1, GW + 1))
    amp, sc = 1.0, 70.0
    for o in range(6):
        n = value_noise(GW + 1, GD + 1, sc, 11 + o)
        n = 1 - np.abs(n * 2 - 1)          # ridged
        h += amp * n ** 2
        amp *= 0.5
        sc /= 2.1
    h = (h - h.min()) / (h.max() - h.min())
    ys, xs = np.mgrid[0:GD + 1, 0:GW + 1]
    # a valley running through the middle and lower ground in front
    h *= 0.55 + 0.45 * (ys / GD)
    h *= 1 - 0.35 * np.exp(-((xs - GW * 0.5) / (GW * 0.16)) ** 2)
    return h


H = heightmap()
ZS = 6.0   # height scale (world units)

TOWNS = {  # grid col, row (row 0 = far), name
    'research': (112, 92), 'academic': (214, 86), 'internships': (92, 150), 'realtorch': (232, 146), 'prep': (162, 122),
}
# flatten the ground under each town a little so buildings sit on a plateau
for wid, (cx, cy) in TOWNS.items():
    ys, xs = np.mgrid[0:GD + 1, 0:GW + 1]
    d = np.sqrt((xs - cx) ** 2 + (ys - cy) ** 2)
    m = np.clip(1 - d / 15, 0, 1) ** 1.5
    H = H * (1 - m) + H[cy, cx] * m


def world(c, r):
    return c / GW * WX, (GD - r) / GD * WY   # row 0 is far (large y)


def make_cam(cx, cy, cz, pitch, yaw=0.0, F=1000.0, W=1440, Hh=980, ox=0.5, oy=0.5):
    cp, sp = math.cos(pitch), math.sin(pitch)
    cyaw, syaw = math.cos(yaw), math.sin(yaw)
    def proj(x, y, z):
        px, py, pz = x - cx, y - cy, z - cz
        px, py = px * cyaw - py * syaw, px * syaw + py * cyaw
        d = py * cp - pz * sp           # forward = (0, cos, -sin)
        up = py * sp + pz * cp
        if d < 0.05:
            d = 0.05
        return W * ox + px / d * F, Hh * oy - up / d * F, d
    return proj


LEVELS = np.linspace(0.04, 0.98, 30)


def seg_cell(a, b, c, d, lv):
    """marching squares on one cell for one level. corners: a(0,0) b(1,0) c(1,1) d(0,1). returns list of point pairs in cell coords."""
    pts = []
    for (v0, p0), (v1, p1) in (((a, (0, 0)), (b, (1, 0))), ((b, (1, 0)), (c, (1, 1))), ((c, (1, 1)), (d, (0, 1))), ((d, (0, 1)), (a, (0, 0)))):
        if (v0 - lv) * (v1 - lv) < 0:
            t = (lv - v0) / (v1 - v0)
            pts.append((p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t))
    if len(pts) == 2:
        return [pts]
    if len(pts) == 4:
        return [pts[:2], pts[2:]]
    return []


def buildings_for(wid, seed, n_extra, windows):
    r = np.random.default_rng(seed)
    cx, cy = TOWNS[wid]
    out = []
    slots = [(i, j) for i in range(-5, 6) for j in range(-4, 5) if (i, j) != (0, 0) and (i * i / 30 + j * j / 18) < 1]
    r.shuffle(slots)
    step = 2.3
    keyslots = sorted(slots[:len(windows)], key=lambda q: q[1])
    for k, ((i, j), (app, title, mode, mem)) in enumerate(zip(keyslots, windows)):
        out.append(dict(c=cx + i * step, r=cy + j * step * 0.9, w=0.32, d=0.32, h=0.35 + mem * 1.25, lit=mode == 'live', key=k, label=title))
    for (i, j) in slots[len(windows):len(windows) + n_extra]:
        out.append(dict(c=cx + i * step + r.normal(0, .3), r=cy + j * step * 0.9 + r.normal(0, .3), w=0.16 + r.random() * 0.12, d=0.16 + r.random() * 0.12,
                        h=0.08 + r.random() * 0.26, lit=r.random() < 0.3, key=None, label=None))
    return out


def ground(c, r):
    c0, r0 = int(min(max(c, 0), GW - 1)), int(min(max(r, 0), GD - 1))
    return H[r0, c0] * ZS


def render(path, proj, W, Hh, rows, cols, towns, focus=None, line_w=1.1, glow=1.0, levels=None, major=5):
    LV = LEVELS if levels is None else levels
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, Hh)
    ctx = cairo.Context(surf)
    gsurf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, Hh)
    gctx = cairo.Context(gsurf)
    # sky
    g = cairo.LinearGradient(0, 0, 0, Hh)
    g.add_color_stop_rgb(0, 0.07, 0.04, 0.045)
    g.add_color_stop_rgb(1, 0.12, 0.075, 0.06)
    ctx.set_source(g); ctx.paint()
    gctx.set_source_rgba(0, 0, 0, 0); gctx.paint()
    ctx.set_line_join(cairo.LINE_JOIN_ROUND); gctx.set_line_join(cairo.LINE_JOIN_ROUND)
    # buildings by row
    byrow = {}
    for b in towns:
        byrow.setdefault(int(b['r']), []).append(b)
    pins = {}
    r0, r1 = rows
    c0, c1 = cols
    P = {}
    def pp(c, r):
        k = (c, r)
        if k not in P:
            x, y = world(c, r)
            P[k] = proj(x, y, H[r, c] * ZS)
        return P[k]
    light = np.array([-0.5, 0.6, 0.62]); light /= np.linalg.norm(light)
    Hs = cv2.GaussianBlur(H.astype(np.float32), (0, 0), 1.6)
    for r in range(r0, r1):
        for c in range(c0, c1):
            a, b, cc, d = pp(c, r), pp(c + 1, r), pp(c + 1, r + 1), pp(c, r + 1)
            if min(a[2], b[2], cc[2], d[2]) <= 0.06:
                continue
            hz = H[r, c]
            dzx = (Hs[r, c + 1] - Hs[r, c]) * ZS / (WX / GW)
            dzy = (Hs[r, c] - Hs[r + 1, c]) * ZS / (WY / GD)
            nrm = np.array([-dzx, -dzy, 1.0]); nrm /= np.linalg.norm(nrm)
            lam = max(0.0, float(nrm @ light))
            shade = 0.25 + 0.75 * lam
            base = np.array([0.17, 0.105, 0.085]) * (0.55 + 0.7 * hz)
            col = base * shade
            ctx.move_to(a[0], a[1]); ctx.line_to(b[0], b[1]); ctx.line_to(cc[0], cc[1]); ctx.line_to(d[0], d[1]); ctx.close_path()
            ctx.set_source_rgb(*col); ctx.fill_preserve(); ctx.set_line_width(0.6); ctx.stroke()
        # contour segments crossing this row
        for c in range(c0, c1):
            hv = (H[r, c], H[r, c + 1], H[r + 1, c + 1], H[r + 1, c])
            lo, hi = min(hv), max(hv)
            for li, lv in enumerate(LV):
                if lv <= lo or lv >= hi:
                    continue
                for (u0, v0), (u1, v1) in seg_cell(*hv, lv):
                    x0, y0 = world(c + u0, r + v0); x1, y1 = world(c + u1, r + v1)
                    p0 = proj(x0, y0, lv * ZS); p1 = proj(x1, y1, lv * ZS)
                    if p0[2] <= 0.06:
                        continue
                    is_major = li % major == major - 1
                    t = lv
                    if is_major:
                        colr = (1.0, 0.70 + 0.2 * t, 0.32 + 0.3 * t)
                        ctx.set_source_rgba(*colr, 0.95); ctx.set_line_width(line_w * 1.5)
                        gctx.set_source_rgba(1.0, 0.62, 0.22, 0.9 * glow); gctx.set_line_width(line_w * 3.2)
                        gctx.move_to(p0[0], p0[1]); gctx.line_to(p1[0], p1[1]); gctx.stroke()
                    else:
                        ctx.set_source_rgba(0.62 + 0.3 * t, 0.42 + 0.22 * t, 0.32 + 0.12 * t, 0.35 + 0.5 * t); ctx.set_line_width(line_w * 0.8)
                    ctx.move_to(p0[0], p0[1]); ctx.line_to(p1[0], p1[1]); ctx.stroke()
        # buildings standing in this row
        for bd in sorted(byrow.get(r, []), key=lambda q: q['c']):
            draw_building(ctx, gctx, proj, bd, pins, focus)
    # glow pass
    arr = np.ndarray((Hh, W, 4), np.uint8, buffer=gsurf.get_data())
    small = cv2.resize(arr, (W // 4, Hh // 4), interpolation=cv2.INTER_AREA)
    small = cv2.GaussianBlur(small, (0, 0), 3.2)
    big = cv2.resize(small, (W, Hh), interpolation=cv2.INTER_LINEAR)
    base = np.ndarray((Hh, W, 4), np.uint8, buffer=surf.get_data()).copy()
    out = cv2.add(base[:, :, :3], (big[:, :, :3].astype(np.float32) * 1.25).clip(0, 255).astype(np.uint8))
    # cairo ARGB32 is BGRA in memory on little-endian: channels already BGR for cv2
    cv2.imwrite(path, out, [cv2.IMWRITE_JPEG_QUALITY, 84])
    return pins


def draw_building(ctx, gctx, proj, bd, pins, focus):
    x, y = world(bd['c'], bd['r'])
    z0 = ground(bd['c'], bd['r']) - 0.02
    w, d, h = bd['w'], bd['d'], bd['h']
    corners = {}
    for i, (dx, dy) in enumerate(((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))):
        corners[i] = (proj(x + dx, y + dy, z0), proj(x + dx, y + dy, z0 + h))
    if min(v[0][2] for v in corners.values()) <= 0.06:
        return
    lit_face = (0.86, 0.74, 0.62) if bd['key'] is not None else (0.55, 0.45, 0.39)
    faces = [((0, 1), lit_face, 1.0), ((1, 2), lit_face, 0.62), ((3, 0), lit_face, 0.75)]
    # front face (low y = near), right side, left side; then roof
    for (i0, i1), col, k in faces:
        b0, t0 = corners[i0]; b1, t1 = corners[i1]
        ctx.move_to(b0[0], b0[1]); ctx.line_to(b1[0], b1[1]); ctx.line_to(t1[0], t1[1]); ctx.line_to(t0[0], t0[1]); ctx.close_path()
        ctx.set_source_rgb(col[0] * k * 0.55, col[1] * k * 0.5, col[2] * k * 0.48); ctx.fill_preserve()
        ctx.set_source_rgba(0.2, 0.12, 0.1, 0.8); ctx.set_line_width(0.6); ctx.stroke()
        # windows: rows of small lit squares on the front face
        if (i0, i1) == (0, 1) and bd['lit']:
            fl = max(1, int(h / 0.16))
            for fi in range(fl):
                for wi in (0.28, 0.72):
                    zz = z0 + h * (fi + 0.55) / (fl + 0.4)
                    px = x - w / 2 + w * wi
                    p = proj(px, y - d / 2 - 0.001, zz)
                    s = max(1.2, 0.05 / p[2] * 1000 * 0.9)
                    ctx.rectangle(p[0] - s / 2, p[1] - s / 2, s, s * 1.2); ctx.set_source_rgb(1.0, 0.78, 0.4); ctx.fill()
                    gctx.rectangle(p[0] - s, p[1] - s, s * 2, s * 2.2); gctx.set_source_rgba(1.0, 0.62, 0.25, 0.7); gctx.fill()
    roof = [corners[i][1] for i in range(4)]
    ctx.move_to(*roof[0][:2])
    for q in roof[1:]:
        ctx.line_to(*q[:2])
    ctx.close_path(); ctx.set_source_rgb(lit_face[0] * 0.62, lit_face[1] * 0.55, lit_face[2] * 0.5); ctx.fill_preserve()
    ctx.set_source_rgba(0.25, 0.15, 0.12, 0.8); ctx.stroke()
    if bd['key'] is not None:
        top = proj(x, y, z0 + h)
        pins[bd['label']] = (round(top[0], 1), round(top[1], 1))


if __name__ == '__main__':
    allb = []
    bmap = {}
    for i, w in enumerate(WS):
        bs = buildings_for(w['id'], 100 + i, 22, w['windows'])
        bmap[w['id']] = bs
        allb += bs
    out = {}
    # wide map view
    cam = make_cam(WX / 2, -1.0, 12.0, math.radians(36), F=1000, W=1440, Hh=980, oy=0.4)
    render(f'{OUT}/terrain-map.jpg', cam, 1440, 980, (0, GD), (0, GW), allb)
    tp = {}
    for wid, (c, r) in TOWNS.items():
        x, y = world(c, r)
        p = cam(x, y, H[r, c] * ZS + 1.6)
        g = cam(x, y, H[r, c] * ZS)
        tp[wid] = dict(x=round(p[0] / 1440 * 100, 2), y=round(p[1] / 980 * 100, 2), gx=round(g[0] / 1440 * 100, 2), gy=round(g[1] / 980 * 100, 2))
    out['map'] = tp
    # close-ups
    for w in WS:
        c, r = TOWNS[w['id']]
        x, y = world(c, r)
        z = H[r, c] * ZS
        cam2 = make_cam(x, y - 4.8, z + 3.2, math.radians(32), F=1150, W=1160, Hh=760, ox=0.44, oy=0.52)
        rr0, rr1 = max(0, r - 70), min(GD, r + 46)
        cc0, cc1 = max(0, c - 80), min(GW, c + 80)
        pins = render(f'{OUT}/town-{w["id"]}.jpg', cam2, 1160, 760, (rr0, rr1), (cc0, cc1), bmap[w['id']], line_w=1.4, levels=np.linspace(0.01, 0.99, 110), major=7)
        out[w['id']] = {k: (round(v[0] / 1160 * 100, 2), round(v[1] / 760 * 100, 2)) for k, v in pins.items()}
    json.dump(out, open(f'{OUT}/terrain-pins.json', 'w'))
    print(json.dumps(out)[:600])
