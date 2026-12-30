"""Cenários de fundo da Caixa dos Sonhos, pintados por código (arte própria, sem imagens de terceiros).

Cada cena é composta em camadas (céu, relevo, água, construções) e depois repintada com
milhares de pinceladas orientadas pelo desenho, para parecer tinta a óleo.

Uso: python3 arte-src/cenarios.py [nome ...]   (precisa de numpy, scipy, opencv, pillow)
"""
import os
import sys

import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d

W, H = 1600, 900
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'arte')
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)


def rgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255


def fbm(seed, sx, sy=None, oct=5, shape=(H, W)):
    r, sy, out, amp, tot = np.random.default_rng(seed), sy or sx, 0, 1.0, 0
    for _ in range(oct):
        g = r.random((int(shape[0] / sy) + 4, int(shape[1] / sx) + 4), np.float32)
        out = out + amp * cv2.resize(g, (shape[1], shape[0]), interpolation=cv2.INTER_CUBIC)
        tot += amp
        amp *= 0.52
        sx, sy = max(2, sx / 2), max(2, sy / 2)
    out = out / tot
    return np.clip((out - out.min()) / (np.ptp(out) + 1e-6), 0, 1)


def remap(a, x, y):
    return cv2.remap(a.astype(np.float32), x.astype(np.float32), y.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


def line(seed, scale, rough=0.5, oct=7):
    r, y, amp = np.random.default_rng(seed), np.zeros(W), 1.0
    for _ in range(oct):
        n = int(W / scale) + 4
        y += amp * np.interp(np.arange(W) / scale, np.arange(n), r.random(n) - 0.5)
        amp *= rough
        scale = max(3, scale / 2)
    return y


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Tela:
    def __init__(self, stops):
        ys, cs = [s[0] * H for s in stops], np.array([rgb(s[1]) for s in stops])
        self.im = np.stack([np.interp(YY, ys, cs[:, k]) for k in range(3)], -1).astype(np.float32)

    def f32(self):
        self.im = np.ascontiguousarray(self.im, dtype=np.float32)
        return self

    def mix(self, mask, color):
        c = rgb(color) if isinstance(color, str) else color
        self.im = self.im * (1 - mask[..., None]) + c * mask[..., None]
        return self.f32()

    def add(self, mask, color):
        self.im = 1 - (1 - self.im) * (1 - np.clip(mask, 0, 1)[..., None] * rgb(color))
        return self.f32()

    def glow(self, x, y, r, color, k=1.0, sx=1.0):
        d = np.hypot((XX - x * W) / sx, YY - y * H) / (r * W)
        return self.add(np.exp(-d * d * 2.2) * k, color)

    def disc(self, x, y, r, color, soft=2, shade=None):
        d = np.hypot(XX - x * W, YY - y * H)
        m = 1 - smooth(r - soft, r + soft, d)
        c = np.broadcast_to(rgb(color), (H, W, 3)).copy()
        if shade:
            s = smooth(-r, r, (XX - x * W) * .8 + (YY - y * H) * .6)[..., None]
            n = fbm(9, 160, 26)[..., None] * .35
            c = c * (1 - s) + rgb(shade) * s + (n - .17)
        return self.mix(m, np.clip(c, 0, 1))

    def clouds(self, seed, lit, dark, lo=.45, hi=.75, top=0, bottom=.6, sx=420, sy=130, light=(-1, -1), k=1.0):
        n = fbm(seed, sx, sy, 6)
        warp = fbm(seed + 50, 200, 90, 4)
        n = remap(n, XX + (warp - .5) * 160, YY + (warp - .5) * 90)
        band = smooth(top - .12, top + .06, YY / H) * (1 - smooth(bottom - .22, bottom, YY / H))
        m = smooth(lo, hi, n) * band * k
        g = gaussian_filter(n, 7)
        rel = g - np.roll(g, (int(-light[1] * 16), int(-light[0] * 16)), (0, 1))
        s = np.clip(.5 + rel * 5.5, 0, 1)[..., None]
        return self.mix(m, rgb(dark) * (1 - s) + rgb(lit) * s)

    def stars(self, seed, n=500, bottom=.6, color='#ffffff'):
        r, m = np.random.default_rng(seed), np.zeros((H, W), np.float32)
        for _ in range(n):
            cv2.circle(m, (int(r.random() * W), int(r.random() ** 1.3 * H * bottom)), int(r.choice([1, 1, 2, 2, 3])), float(.35 + r.random() * .65), -1, cv2.LINE_AA)
        return self.add(gaussian_filter(m, .8) + gaussian_filter(m, 5) * .8, color)

    def ridge(self, y, amp, seed, top, base, lit, scale=420, rough=.52, light=1, shape=None, haze=.45, veg=None, k=1.0):
        """Serra com encostas iluminadas; `shape` soma um perfil próprio (0..1 -> altura)."""
        prof = y * H - line(seed, scale, rough) * amp * H
        if shape:
            prof = prof - np.interp(np.arange(W) / W, [s[0] for s in shape], [s[1] for s in shape]) * H
        d = YY - prof[None, :]
        m = smooth(-1.5, 1.5, d)
        t = np.clip(d / (haze * H), 0, 1)[..., None]
        c = rgb(top) * (1 - t) + rgb(base) * t
        n = remap(fbm(seed + 7, 90, 150, 6), XX + d * .45 * light, YY * .7 + prof[None, :] * .3)
        rel = np.clip((n - np.roll(n, 9 * light, 1)) * 9 + .28, 0, 1)
        slope = np.gradient(gaussian_filter1d(prof, 10))[None, :] * light
        rel = np.clip(rel * np.clip(.75 + slope * 1.1, .15, 1.6), 0, 1) * (1 - .55 * t[..., 0]) * k
        c = c * (1 - rel[..., None]) + rgb(lit) * rel[..., None]
        if veg:
            v = smooth(.45, .62, fbm(seed + 21, 130, 40, 5)) * smooth(10, 60, d)
            vv = (fbm(seed + 3, 16, 9, 3) * .8 + .5)[..., None]
            c = c * (1 - v[..., None] * .85) + np.clip(rgb(veg) * vv, 0, 1) * v[..., None] * .85
        self.im = self.im * (1 - m[..., None]) + c * m[..., None]
        self.f32()
        return prof

    def sea(self, y, near, far, spark, seed=3, glint=.5, k=.7, reflect=.45):
        y0 = int(y * H)
        h = H - y0
        t = np.linspace(0, 1, h)[:, None, None]
        c = rgb(far) * (1 - t) + rgb(near) * t
        if reflect:
            ref = self.im[max(0, y0 - h):y0][::-1]
            ref = cv2.resize(ref, (W, h))
            ref = cv2.GaussianBlur(ref, (0, 0), 9, 22)
            c = c * (1 - reflect * (1 - t * .7)) + ref * reflect * (1 - t * .7)
        persp = (np.linspace(0, 1, h) ** 1.7 * h)[:, None].repeat(W, 1).astype(np.float32)
        n = remap(fbm(seed, 120, 9, 5), XX[:h], persp)
        c = c * (.78 + n[..., None] * .46)
        g = np.exp(-((XX[:h] - glint * W) / (W * (.05 + .22 * t[..., 0]))) ** 2)
        s = smooth(.58, .75, n) * (g * k + .1)
        c = c * (1 - s[..., None]) + rgb(spark) * s[..., None]
        self.im[y0:] = c
        return self

    def pines(self, prof, seed, n, h0, h1, dark, lit, x0=0, x1=1, lean=0):
        r = np.random.default_rng(seed)
        for x in np.sort(r.random(n)) * (x1 - x0) * W + x0 * W:
            xi = int(np.clip(x, 0, W - 1))
            y = float(prof[xi]) + 8 + r.random() * 16
            hh = (h0 + r.random() ** 2 * (h1 - h0)) * H
            w = hh * (.2 + r.random() * .08)
            tone = .7 + r.random() * .5
            for i in range(9):
                f = i / 9
                yy, ww = y - hh * (1 - f), w * (.12 + f)
                pts = np.array([[x, yy - hh * .09], [x - ww, yy + hh * .12], [x - ww * .3, yy + hh * .08], [x + ww * .4, yy + hh * .09], [x + ww, yy + hh * .13]], np.int32)
                cv2.fillPoly(self.im, [pts], (rgb(dark) * tone).tolist(), cv2.LINE_AA)
                side = np.array([[x, yy - hh * .07], [x + ww * .9, yy + hh * .11], [x + ww * .25, yy + hh * .05]], np.int32)
                cv2.fillPoly(self.im, [side], (rgb(lit) * tone * (.55 + .5 * (1 - f))).tolist(), cv2.LINE_AA)
        return self

    def foliage(self, cx, cy, rx, ry, seed, cols, n=900, size=(7, 26), light=(-.5, -.8)):
        r, cs = np.random.default_rng(seed), [rgb(c) for c in cols]
        pts = []
        for _ in range(n):
            a, q = r.random() * 6.283, r.random() ** .55
            clump = 1 + .22 * np.sin(a * 5 + seed) + .1 * np.sin(a * 11)
            pts.append((np.cos(a) * q * clump, np.sin(a) * q * clump))
        pts.sort(key=lambda p: p[0] * light[0] + p[1] * light[1])
        for u, v in pts:
            l = np.clip(.45 + (u * light[0] + v * light[1]) * .5 + (r.random() - .5) * .5, 0, .999) * (len(cs) - 1)
            i = int(l)
            c = cs[i] * (1 - l + i) + cs[i + 1] * (l - i)
            s = r.uniform(*size)
            cv2.ellipse(self.im, (int(cx * W + u * rx * W), int(cy * H + v * ry * H)), (int(s), int(s * .55)), r.random() * 180, 0, 360, c.tolist(), -1, cv2.LINE_AA)
        return self

    def branch(self, pts, w0, w1, dark, lit):
        p = np.array(pts, np.float32) * [W, H]
        t = np.linspace(0, len(p) - 1, 160)
        xs, ys = (gaussian_filter1d(np.interp(t, np.arange(len(p)), p[:, k]), 9, mode='nearest') for k in (0, 1))
        for i in range(159):
            w = w0 + (w1 - w0) * i / 158
            a, b = (int(xs[i]), int(ys[i])), (int(xs[i + 1]), int(ys[i + 1]))
            cv2.line(self.im, a, b, rgb(dark).tolist(), max(1, int(w)), cv2.LINE_AA)
            cv2.line(self.im, (a[0] - int(w * .25), a[1] - int(w * .1)), (b[0] - int(w * .25), b[1] - int(w * .1)), rgb(lit).tolist(), max(1, int(w * .28)), cv2.LINE_AA)
        return self

    def tower(self, x, y, w, h, dark, lit, roof=None, win=None, light=-1, flare=1.16, seed=1, crown=True):
        """Torre cilíndrica: x, y = centro da base (0..1); w, h em px."""
        r = np.random.default_rng(seed)
        x0, yb, yt = x * W, y * H, y * H - h
        t = np.clip((YY - yt) / h, 0, 1)
        half = w / 2 * (.86 + .14 * t)
        u = (XX - x0) / half
        m = ((np.abs(u) < 1) & (YY > yt) & (YY < yb)).astype(np.float32)
        sh = np.clip(.5 + u * light * .75, 0, 1) ** 1.3
        brick = (fbm(seed + 70, 14, 7, 2) - .5) * .22
        self.mix(m, np.clip(rgb(dark) * (1 - sh[..., None]) + rgb(lit) * sh[..., None] + brick[..., None] * (.3 + sh[..., None]), 0, 1))
        cw, ch = w / 2 * flare, max(6, w * .26)
        if crown:
            u = (XX - x0) / cw
            m = ((np.abs(u) < 1) & (YY > yt - ch) & (YY < yt + ch * .3)).astype(np.float32)
            teeth = (np.floor((u + 1) * 4.5) % 2 == 0) | (YY > yt - ch * .5)
            sh = np.clip(.5 + u * light * .75, 0, 1) ** 1.3
            self.mix(m * teeth, rgb(dark) * .85 * (1 - sh[..., None]) + rgb(lit) * sh[..., None])
        if roof:
            rh = w * 1.5
            ty = yt - ch * .4
            p = lambda *q: np.array(q, np.int32)
            cv2.fillPoly(self.im, [p([x0, ty - rh], [x0 - cw * 1.12, ty], [x0 + cw * 1.12, ty])], (rgb(roof) * .55).tolist(), cv2.LINE_AA)
            cv2.fillPoly(self.im, [p([x0, ty - rh], [x0 + light * cw * 1.12, ty], [x0 + light * cw * .1, ty])], (rgb(roof) * 1.15).clip(0, 1).tolist(), cv2.LINE_AA)
        if win:
            ww = max(2, int(w * .07))
            for f in np.arange(.14, .8, max(.13, 26 / h)):
                if r.random() < .75:
                    wx, wy = int(x0 + (r.random() - .5) * w * .5), int(yt + h * f)
                    cv2.ellipse(self.im, (wx, wy), (ww, ww * 2), 0, 0, 360, rgb(win).tolist(), -1, cv2.LINE_AA)
                    self.glow(wx / W, wy / H, .009, win, .5)
        return self

    def rays(self, x, color, seed, k=.35, spread=.9, bottom=.9):
        a = np.arctan2(XX - x * W, YY + .25 * H)
        n = np.interp(a, np.linspace(-1.6, 1.6, 90), gaussian_filter1d(np.random.default_rng(seed).random(90), 1.1))
        return self.add(smooth(.5, .72, n) * np.exp(-(a / spread) ** 2 * 3) * (1 - smooth(.1, bottom, YY / H)) * k, color)

    def fog(self, y, thick, color, seed, k=.6):
        n = fbm(seed, 500, 60, 4)
        return self.mix(np.exp(-((YY / H - y) / thick) ** 2) * (n * .9 + .2).clip(0, 1) * k, color)


def pintar(im, seed=1, passes=((30, 1.0), (15, 1.0), (7, .95)), detail=.45):
    """Repinta a imagem em pinceladas grossas -> finas, na direção das formas."""
    r = np.random.default_rng(seed)
    src = (np.clip(im, 0, 1) * 255).astype(np.uint8)
    out = cv2.GaussianBlur(src, (0, 0), 14).astype(np.float32)
    relief = np.zeros((H, W), np.float32)
    gray = cv2.GaussianBlur(cv2.cvtColor(src, cv2.COLOR_RGB2GRAY).astype(np.float32), (0, 0), 5)
    gx, gy = cv2.Sobel(gray, cv2.CV_32F, 1, 0), cv2.Sobel(gray, cv2.CV_32F, 0, 1)
    jxx, jyy, jxy = (cv2.GaussianBlur(v, (0, 0), 14) for v in (gx * gx, gy * gy, gx * gy))
    flow = (fbm(seed + 90, 420, 260, 3) - .5) * 1.6
    ang = np.where(jxx + jyy > 60, .5 * np.arctan2(2 * jxy, jxx - jyy) + np.pi / 2, flow)
    for size, op in passes:
        ref = cv2.GaussianBlur(src, (0, 0), size * .32).astype(np.float32)
        step = size * .72
        ys, xs = np.mgrid[0:H + step:step, 0:W + step:step]
        px = np.stack([xs.ravel(), ys.ravel()], 1) + r.normal(0, step * .45, (xs.size, 2))
        r.shuffle(px)
        err = np.abs(out - ref).mean(-1)
        L, Bw = int(size * 1.9), max(2, int(size * .42))
        brushes = []
        for b in range(24):
            k = np.zeros((2 * L + 1, 2 * L + 1), np.float32)
            br = np.random.default_rng(b)
            for j in range(-Bw, Bw + 1):
                e = np.sqrt(max(0, 1 - (j / (Bw + .5)) ** 2)) * L * br.uniform(.72, 1)
                k[L + j, int(L - e * .85):int(L + e)] = br.uniform(.55, 1)
            M = cv2.getRotationMatrix2D((L, L), -b * 7.5, 1)
            brushes.append(cv2.GaussianBlur(cv2.warpAffine(k, M, (2 * L + 1, 2 * L + 1)), (0, 0), max(.6, size * .035)))
        for x, y in px:
            x, y = int(np.clip(x, 0, W - 1)), int(np.clip(y, 0, H - 1))
            if size < 12 and err[y, x] < 5:
                continue
            c = ref[y, x] * r.uniform(.955, 1.045) + r.normal(0, 2.2, 3)
            k = brushes[int(round(np.degrees(ang[y, x] + r.normal(0, .16)) / 7.5)) % 24]
            x0, x1, y0, y1 = max(0, x - L), min(W, x + L + 1), max(0, y - L), min(H, y + L + 1)
            a = k[y0 - y + L:y1 - y + L, x0 - x + L:x1 - x + L] * op
            out[y0:y1, x0:x1] += (c - out[y0:y1, x0:x1]) * a[..., None]
            relief[y0:y1, x0:x1] += (r.random() - relief[y0:y1, x0:x1]) * a * .9
    out = out * (1 - detail) + src.astype(np.float32) * detail
    e = cv2.GaussianBlur(relief, (0, 0), .9)
    out += np.clip((e - np.roll(e, (2, 2), (0, 1))) * 26, -11, 13)[..., None]
    vig = 1 - .2 * np.clip(np.hypot((XX / W - .5) * 1.15, (YY / H - .5)) * 1.5 - .35, 0, 1)
    return np.clip(out * vig[..., None], 0, 255).astype(np.uint8)


# ------------------------------------------------------------------ cenas

def enseada():
    t = Tela([(0, '#1a5fae'), (.32, '#5aa7de'), (.5, '#cfe8f0')])
    t.clouds(11, '#ffffff', '#8fb4d6', .5, .68, .02, .5, 380, 120)
    t.ridge(.47, .05, 4, '#7fa6cf', '#a9c9e0', '#c6dcec', 300, light=-1, haze=.1)
    t.sea(.5, '#073a7c', '#2f8fc9', '#eafcff', 5, .32, .55, .25)
    p = t.ridge(1.06, .07, 8, '#cdbb9c', '#5e5a63', '#fff4de', 260, .55, -1, [(0, -.3), (.5, -.3), (.55, .1), (.6, .42), (.66, .5), (.76, .535), (.8, .56), (1, .72)], .5, '#4d7a3a')
    for i, x in enumerate(np.linspace(.79, .95, 9)):
        t.tower(x, .5 - (x - .79) * .5, 15, 128, '#a99a93', '#fffdf4', None, None, -1, 1.35, i, False)
    for y0, h, d, l in ((.352, 20, '#b8a596', '#fff8e8'),):
        a = np.array([[.775 * W, y0 * H + 14], [.965 * W, y0 * H - 74], [.965 * W, y0 * H - 74 + h], [.775 * W, y0 * H + 14 + h]], np.int32)
        cv2.fillPoly(t.im, [a], rgb(l).tolist(), cv2.LINE_AA)
    a = np.array([[.775 * W, .352 * H + 14], [.86 * W, .352 * H - 96], [.965 * W, .352 * H - 74]], np.int32)
    cv2.fillPoly(t.im, [a], rgb('#e9d8bd').tolist(), cv2.LINE_AA)
    t.branch([(.70, .60), (.69, .52), (.665, .46), (.62, .41)], 30, 8, '#4b352a', '#a98464')
    t.branch([(.69, .52), (.705, .45), (.735, .40)], 14, 5, '#4b352a', '#a98464')
    t.foliage(.62, .385, .075, .075, 3, ['#1c3b23', '#35642f', '#6f9a45', '#b8cf74'], 700, (6, 18))
    t.foliage(.715, .37, .06, .06, 5, ['#1c3b23', '#35642f', '#6f9a45', '#b8cf74'], 520, (6, 18))
    t.foliage(.0, 1.0, .17, .17, 7, ['#142b22', '#27503a', '#4e7d54', '#9dbb86'], 900, (8, 26))
    return t


def cristal():
    t = Tela([(0, '#1d1450'), (.3, '#5a2c93'), (.52, '#e0699f'), (.66, '#ffb27c')])
    t.stars(4, 420, .45)
    t.disc(.17, .16, 190, '#f5a37e', 3, '#54206b')
    t.clouds(21, '#ffb3a0', '#5a2a86', .5, .74, .18, .66, 520, 60, (0, 1))
    t.glow(.40, .62, .22, '#ffd39a', .9)
    t.ridge(.66, .07, 14, '#8c4a9c', '#c4688f', '#ef93a4', 340, haze=.12)
    r = np.random.default_rng(6)
    def gem(x, y, w, h, a, dark, mid, hi):
        p = lambda *q: np.array([[x * W + (u * np.cos(a) - v * np.sin(a)), y * H + (u * np.sin(a) + v * np.cos(a))] for u, v in q], np.int32)
        cv2.fillPoly(t.im, [p((-w, 0), (-w * .8, -h * .8), (0, -h), (0, 0))], rgb(hi).tolist(), cv2.LINE_AA)
        cv2.fillPoly(t.im, [p((0, 0), (0, -h), (w * .35, -h * .86), (w * .35, 0))], rgb(mid).tolist(), cv2.LINE_AA)
        cv2.fillPoly(t.im, [p((w * .35, 0), (w * .35, -h * .86), (w, -h * .7), (w, 0))], rgb(dark).tolist(), cv2.LINE_AA)
    for x, h in sorted([(r.uniform(.6, 1.0), r.uniform(120, 250)) for _ in range(16)], key=lambda q: -q[1]):
        gem(x, .74, r.uniform(12, 24), h, r.uniform(-.12, .12), '#5c3b9e', '#9d6bd0', '#f1a9d6')
    for x, w, h, a in ((.985, 58, 640, .10), (.90, 46, 560, .05), (.83, 34, 400, -.04), (.945, 40, 380, -.1), (.76, 26, 300, -.09), (.70, 20, 210, -.14)):
        gem(x, .84, w, h, a, '#2b2380', '#5f58c9', '#9fd6ff' if w > 40 else '#f7b3e0')
    t.sea(.74, '#1a0f45', '#a8508f', '#ffd6b4', 8, .4, .9, .55)
    p = t.ridge(1.0, .1, 31, '#2a1650', '#120a2c', '#7b3d86', 260, shape=[(0, .2), (.14, .12), (.34, -.12), (.7, -.12), (.86, .03), (1, .13)], k=.6)
    t.pines(p, 3, 60, .05, .13, '#170b34', '#5b2c70', 0, .3)
    return t


def torre():
    t = Tela([(0, '#2b2a22'), (.4, '#7d6a3f'), (.62, '#c9a661')])
    t.glow(.36, .2, .3, '#f2bd5a', .85)
    t.clouds(33, '#e8b85c', '#2f322d', .3, .62, 0, .78, 520, 210, (-.6, -1))
    t.clouds(37, '#a9905a', '#24292a', .48, .7, .1, .85, 380, 150, (-.6, -1), .8)
    t.ridge(.66, .13, 9, '#5c5d4a', '#8f8562', '#a59763', 360, light=-1, haze=.25)
    t.fog(.68, .08, '#cdb27a', 5, .7)
    t.sea(.75, '#141c1c', '#6b674c', '#f1d08b', 12, .36, .7, .4)
    p = t.ridge(1.0, .1, 17, '#4a4636', '#14191a', '#c79c50', 230, .55, -1, [(0, -.15), (.5, -.12), (.62, .06), (.72, .34), (.8, .44), (.92, .4), (1, .3)], .5, '#3d4429')
    t.tower(.865, .6, 74, 210, '#322b20', '#d6a95a', '#5c3a22', '#ffe0a0', -1, 1.16, 5)
    t.tower(.79, .62, 104, 420, '#3a3122', '#e8bb68', '#6b4326', '#ffe6ad', -1, 1.18, 3)
    t.tower(.725, .67, 58, 170, '#322b20', '#d6a95a', '#5c3a22', '#ffe0a0', -1, 1.18, 8)
    t.fog(.82, .06, '#a38f5e', 15, .45)
    p = t.ridge(1.08, .1, 41, '#1b1f1b', '#0b0f10', '#5a4c2c', 260, shape=[(0, .16), (.2, .06), (.45, -.02), (1, .1)], k=.6)
    t.pines(p, 9, 70, .06, .16, '#0e1413', '#4e472a', 0, .42)
    return t


def abismo():
    t = Tela([(0, '#3fd0c4'), (.25, '#138a96'), (.6, '#07485f'), (1, '#03202f')])
    t.glow(.42, -.05, .32, '#d9fff0', .9)
    t.rays(.42, '#bffbe8', 4, .5)
    t.ridge(.7, .16, 5, '#0f6f7e', '#0a4a5e', '#2ba3a2', 300, haze=.3, k=.5)
    for i, (x, w, h) in enumerate(((.60, 26, 260), (.655, 28, 330), (.715, 30, 300), (.775, 26, 190))):
        t.tower(x, .84, w, h, '#0a4557', '#4fb9ae', None, None, -1, 1.4, i, True)
    cv2.ellipse(t.im, (int(.685 * W), int(.50 * H)), (62, 74), 0, 180, 360, rgb('#2c8f92').tolist(), 16, cv2.LINE_AA)
    t.fog(.72, .1, '#1b8a93', 3, .5)
    p = t.ridge(.93, .13, 12, '#0b4456', '#03202f', '#2f8f8f', 240, .5, -1, [(0, .16), (.2, .06), (.45, -.05), (.75, .02), (1, .2)])
    r = np.random.default_rng(3)
    for x, c, s in ((.04, ('#4a0f47', '#a32c78', '#ff7fb0'), 1.25), (.13, ('#5a1f3a', '#c24a58', '#ffae86'), .8), (.21, ('#2b1c5e', '#6a48b8', '#b9a0ff'), .7), (.95, ('#4a0f47', '#b02f72', '#ff8cb4'), 1.3), (.86, ('#2b1c5e', '#6e4ac0', '#c2abff'), .85), (.79, ('#5a2a1a', '#c9683a', '#ffc07f'), .55), (.32, ('#0c4a4a', '#2a9a86', '#a9f0c0'), .6)):
        base = float(p[int(x * W)]) / H + .06
        for j in range(9):
            a = -1.57 + (j - 4) * .27 + r.normal(0, .06)
            L = s * r.uniform(.12, .2)
            q = [(x, base)]
            for k in range(1, 4):
                q.append((x + np.cos(a) * L * k / 3 * .6 + r.normal(0, .004), base + np.sin(a) * L * k / 3 * 1.5))
            t.branch(q, 17 * s, 6 * s, c[0], c[1])
            t.foliage(q[-1][0], q[-1][1], .014 * s, .024 * s, j, list(c), 60, (3, 8))
    m = np.zeros((H, W), np.float32)
    for _ in range(260):
        cv2.circle(m, (int(r.random() * W), int(r.random() * H)), int(r.choice([1, 1, 2, 3, 4])), float(r.random() * .6), -1, cv2.LINE_AA)
    t.add(gaussian_filter(m, 1.2), '#c9fff2')
    for _ in range(34):
        x, y = r.normal(.36, .05), r.normal(.42, .035)
        cv2.ellipse(t.im, (int(x * W), int(y * H)), (9, 3), -8, 0, 360, rgb('#0a3d50').tolist(), -1, cv2.LINE_AA)
    return t


def outono():
    t = Tela([(0, '#a9a08a'), (.4, '#e3cf9c'), (.65, '#d8b878')])
    t.glow(.5, .3, .3, '#fff0c4', .9)
    t.clouds(8, '#fff3d2', '#9b917d', .45, .7, 0, .55, 460, 140, (0, -1), .8)
    t.ridge(.55, .13, 6, '#a7a089', '#dcc592', '#cdbd92', 330, haze=.2)
    t.ridge(.6, .03, 77, '#8d8567', '#d9c391', '#d8c48f', 200, light=-1, haze=.12, shape=[(0, -.2), (.4, -.12), (.46, .02), (.51, .05), (.56, .01), (.64, -.12), (1, -.2)])
    for i, (x, w, h) in enumerate(((.47, 20, 120), (.50, 26, 175), (.535, 20, 135), (.56, 16, 90))):
        t.tower(x, .57, w, h, '#8d8369', '#e6d3a1', '#8a6f4e', None, -1, 1.15, i)
    t.fog(.6, .07, '#f0dcae', 7, .85)
    t.ridge(.74, .09, 19, '#7d6a3c', '#b18a48', '#d9a94f', 260, haze=.2, veg='#a86a22')
    t.sea(.8, '#2a2a22', '#b59355', '#fff0bf', 4, .5, .8, .5)
    p = t.ridge(1.05, .08, 23, '#4d3318', '#1c140d', '#a8662a', 240, shape=[(0, .22), (.2, .1), (.45, -.06), (.62, -.06), (.85, .12), (1, .26)], veg='#8a4a18')
    t.branch([(.02, 1.0), (.05, .7), (.035, .42), (.1, .16), (.2, -.02)], 96, 34, '#23160f', '#7a522e')
    t.branch([(.045, .5), (.14, .33), (.26, .27)], 34, 9, '#23160f', '#7a522e')
    t.branch([(.99, 1.0), (.95, .66), (.975, .36), (.9, .1), (.86, -.04)], 88, 28, '#23160f', '#8a5f35')
    t.branch([(.965, .48), (.87, .36), (.78, .33)], 28, 8, '#23160f', '#7a522e')
    leaf = ['#4a2210', '#95480f', '#d9811c', '#ffc452']
    for x, y, a, b, s, n in ((.08, .06, .19, .15, 2, 1700), (.27, .19, .09, .1, 5, 700), (.02, .4, .06, .11, 7, 400), (.95, .05, .18, .15, 9, 1700), (.78, .25, .08, .1, 4, 600), (.99, .42, .05, .12, 6, 400), (.52, -.05, .3, .07, 8, 900)):
        t.foliage(x, y, a, b, s, leaf, n, (5, 17), (.5, .3) if x < .5 else (-.5, .3))
    t.foliage(.1, .98, .16, .07, 12, leaf, 700, (5, 15))
    t.foliage(.9, .98, .16, .07, 13, leaf, 700, (5, 15))
    return t


def catedral():
    t = Tela([(0, '#0c1a3a'), (.45, '#2a4470'), (.75, '#5d5f80')])
    t.disc(.42, .2, 74, '#eef3ff', 3)
    t.glow(.42, .2, .17, '#a9c4f2', .75)
    t.clouds(17, '#a9c0e6', '#101d3c', .42, .68, 0, .7, 440, 130, (.1, -1), .85)
    r = np.random.default_rng(12)
    for camada, (cor, luz, base) in enumerate((('#26406f', '#5877ab', .74), ('#17274d', '#46618f', .82), ('#0f1935', '#33487a', .9))):
        t.fog(base - .1, .09, '#5b76a8', 6 + camada, .5)
        prof = base * H - np.kron(r.uniform(0, 1, 60) ** 2 * 70 + 8, np.ones(27))[:W]
        t.mix((YY > prof[None, :]).astype(np.float32), cor)
        for x in np.sort(r.uniform(.2, .8, 9)):
            t.tower(x, base + .02, r.uniform(20, 42), r.uniform(110, 330) * (1 - abs(x - .55)), cor, luz, cor, '#ffbf86', -1, 1.1, int(x * 999), False)
    t.fog(.9, .06, '#3c507e', 6, .6)
    p = t.ridge(1.02, .06, 28, '#1a1c34', '#0a0b18', '#3b4468', 260, shape=[(0, .08), (.3, 0), (.6, -.02), (1, .1)], k=.6)
    stone, lit = '#120e1f', '#4e3a50'
    for side in (0, 1):
        f = (lambda x: x) if side == 0 else (lambda x: 1 - x)
        for x, w, h in ((.085, 250, 1100), (.178, 46, 900)):
            t.tower(f(x), 1.02, w, h, stone, lit, '#241529', None, 1 if side == 0 else -1, 1.12, int(x * 100) + side, False)
        cx = f(.085)
        for k in range(3):
            y, ww, hh = .30 + k * .26, 34, 92
            wx = int(cx * W)
            m = np.zeros((H, W), np.float32)
            cv2.ellipse(m, (wx, int(y * H)), (ww, 48), 0, 180, 360, 1, -1, cv2.LINE_AA)
            cv2.rectangle(m, (wx - ww, int(y * H)), (wx + ww, int(y * H) + hh), 1, -1)
            glass = fbm(50 + k + side * 5, 22, 26, 2)[..., None]
            t.mix(m, np.clip(rgb('#7a0d1c') * (1 - glass) + rgb('#ff7a45') * glass * 1.25, 0, 1))
            for u in (-ww // 3, ww // 3):
                cv2.line(t.im, (wx + u, int(y * H) - 46), (wx + u, int(y * H) + hh), rgb(stone).tolist(), 5, cv2.LINE_AA)
            cv2.line(t.im, (wx - ww, int(y * H) + 30), (wx + ww, int(y * H) + 30), rgb(stone).tolist(), 4, cv2.LINE_AA)
            t.glow(cx, y + .04, .055, '#ff4a35', .5)
    t.pines(p, 5, 90, .05, .12, '#0c0d1c', '#2c3355', .2, .8)
    return t


def aurora():
    t = Tela([(0, '#0a1236'), (.45, '#1c3f6b'), (.7, '#3f7f94')])
    t.stars(8, 520, .6)
    for s, c, x0, k in ((3, '#5dffb0', .1, .95), (5, '#7df2d0', .45, .6), (9, '#b678ff', .3, .65)):
        c0 = (.24 + .1 * np.sin(XX / W * 5 + s) + gaussian_filter1d(line(s, 260), 14)[None, :] * .1) * H
        d = c0 - YY
        ray = np.interp(XX + d * .15, np.arange(W), gaussian_filter1d(np.random.default_rng(s).random(W), 5))
        ray = (ray - ray.min()) / np.ptp(ray)
        t.add(np.where(d < 0, np.exp(-(d / 20) ** 2), np.exp(-d / (H * .17))) * (.35 + ray * .9) * smooth(x0 - .15, x0 + .1, XX / W) * k, c)
    t.ridge(.62, .2, 7, '#5d86ab', '#80b6bf', '#d9f3f5', 380, .56, -1, haze=.25)
    t.ridge(.74, .13, 13, '#31587d', '#5b93a5', '#b9e6e6', 300, .55, -1, haze=.2)
    t.sea(.77, '#0a2340', '#4d9aa0', '#d6fff0', 6, .45, .6, .7)
    p = t.ridge(.99, .06, 44, '#7fb0c4', '#1c4261', '#e6fbff', 300, shape=[(0, .14), (.25, .06), (.45, -.06), (.62, -.05), (.8, .08), (1, .15)], k=.8)
    t.pines(p, 2, 80, .07, .24, '#0a2030', '#4f8a93', 0, .33)
    t.pines(p, 6, 90, .07, .26, '#0a2030', '#4f8a93', .68, 1)
    for x in (.79, .845):
        q = lambda *a: np.array([[x * W + u, .915 * H + v] for u, v in a], np.int32)
        cv2.fillPoly(t.im, [q((-34, 0), (-34, -38), (34, -38), (34, 0))], rgb('#2a1c1c').tolist(), cv2.LINE_AA)
        cv2.fillPoly(t.im, [q((-46, -34), (0, -78), (46, -34))], rgb('#d8f0f6').tolist(), cv2.LINE_AA)
        cv2.rectangle(t.im, (int(x * W) - 9, int(.915 * H) - 27), (int(x * W) + 9, int(.915 * H) - 9), rgb('#ffcf7a').tolist(), -1)
        t.glow(x, .895, .035, '#ffb04d', .8)
    return t


def dunas():
    t = Tela([(0, '#4d2c5e'), (.3, '#c0586a'), (.55, '#ffb36b'), (.66, '#ffd99a')])
    t.disc(.63, .44, 66, '#fff1c9', 4)
    t.glow(.63, .44, .27, '#ffcf86', .9)
    t.clouds(26, '#ffc79a', '#8a4468', .52, .74, .02, .52, 640, 42, (.3, 1), .85)
    t.ridge(.6, .07, 3, '#b56a6c', '#eaa671', '#f7b782', 420, haze=.12)
    for i, (x, w, h) in enumerate(((.2, 22, 130), (.235, 34, 200), (.275, 20, 110), (.17, 16, 80))):
        t.tower(x, .64, w, h, '#7c3f48', '#ffc07c', None, None, 1, 1.2, i, True)
        cv2.ellipse(t.im, (int(x * W), int(.64 * H - h - w * .3)), (int(w * .55), int(w * .8)), 0, 180, 360, rgb('#d98352').tolist(), -1, cv2.LINE_AA)
    for y, a, s, top, base, lit in ((.68, .07, 5, '#b05c44', '#d98a55', '#ffcf88'), (.8, .09, 9, '#8a3f3a', '#b8623f', '#ffb765'), (.96, .13, 15, '#4f2230', '#6e3130', '#e8894a')):
        prof = y * H - gaussian_filter1d(line(s, 620, .35, 3), 30) * a * 2 * H
        d = YY - prof[None, :]
        crest = np.sin((XX + d * 1.7) / W * 6.3 + s * 1.7) + (fbm(s, 500, 200, 3) - .5)
        l = smooth(-.3, .45, crest)[..., None]
        rip = (np.sin((d * .55 + np.sin(XX / 46) * 5 + fbm(s + 1, 120, 60, 2) * 26)) * .035)[..., None]
        c = rgb(top) * (1 - l) + rgb(lit) * l
        tt = np.clip(d / (H * .3), 0, 1)[..., None] * .7
        c = np.clip(c * (1 - tt) + rgb(base) * tt + rip, 0, 1)
        m = smooth(-1.5, 1.5, d)[..., None]
        t.im = t.im * (1 - m) + c * m
    return t


def campina():
    t = Tela([(0, '#3f97dc'), (.35, '#8fcdf0'), (.6, '#eaf6ee')])
    t.clouds(41, '#ffffff', '#a8c6e4', .42, .58, .02, .62, 360, 190, (-.6, -1))
    t.ridge(.6, .09, 6, '#8bb4d0', '#bcdcdc', '#d6ebee', 360, haze=.12)
    t.ridge(.66, .07, 10, '#7fb58a', '#a9d48f', '#d2ec9f', 330, .4, -1, haze=.2, veg='#4f9258')
    t.sea(.7, '#2f86b8', '#a9dcec', '#ffffff', 5, .45, .6, .5)
    p = t.ridge(.85, .08, 18, '#5fa04a', '#7fbf4e', '#d3ec78', 420, .34, -1, [(0, .1), (.3, 0), (.55, -.05), (.8, .06), (1, .14)], .3, '#4a8a3e')
    for x, y, s in ((.84, .80, 1.15), (.905, .765, .95), (.775, .835, .85)):
        q = lambda *a: np.array([[x * W + u * s, y * H + v * s] for u, v in a], np.int32)
        cv2.fillPoly(t.im, [q((-36, 0), (-36, -44), (36, -44), (36, 0))], rgb('#fff3dc').tolist(), cv2.LINE_AA)
        cv2.fillPoly(t.im, [q((-48, -40), (-14, -84), (28, -84), (50, -40))], rgb('#d9694c').tolist(), cv2.LINE_AA)
        cv2.fillPoly(t.im, [q((-8, 0), (-8, -24), (8, -24), (8, 0))], rgb('#7a4a34').tolist(), cv2.LINE_AA)
    p = t.ridge(1.0, .05, 29, '#3f8640', '#5ba645', '#c3e56a', 500, .34, -1, [(0, .06), (.4, -.03), (1, .06)], .3)
    r = np.random.default_rng(2)
    for _ in range(1500):
        x = r.random()
        y = p[int(x * (W - 1))] + 8 + r.random() ** .8 * H * .2
        s = 1.5 + (y - p[int(x * (W - 1))]) / 32
        cv2.circle(t.im, (int(x * W), int(y)), int(s), rgb(r.choice(['#ffffff', '#ffd84d', '#ff8fb0', '#e9f7a0', '#ff6b5e'])).tolist(), -1, cv2.LINE_AA)
    t.branch([(.05, .98), (.06, .72), (.045, .5), (.08, .3)], 60, 22, '#4a3426', '#a47f59')
    leaf = ['#1f5a2f', '#3c8a3c', '#7cc04a', '#d6ee7c']
    for x, y, a, b, s, n in ((.06, .2, .15, .2, 3, 1900), (.17, .33, .06, .08, 4, 420), (-.01, .42, .06, .1, 8, 420)):
        t.foliage(x, y, a, b, s, leaf, n, (6, 19), (.3, -.8))
    return t


CENAS = dict(enseada=enseada, cristal=cristal, torre=torre, abismo=abismo, outono=outono, catedral=catedral, aurora=aurora, dunas=dunas, campina=campina)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for nome in sys.argv[1:] or CENAS:
        im = Image.fromarray(pintar(CENAS[nome]().im, seed=len(nome)))
        im.save(f'{OUT}/{nome}.webp', quality=80, method=6)
        im.resize((960, 540), Image.LANCZOS).save(f'{OUT}/{nome}-960.webp', quality=80, method=6)
        im.resize((240, 135), Image.LANCZOS).save(f'{OUT}/{nome}-mini.webp', quality=70, method=6)
        print(nome, os.path.getsize(f'{OUT}/{nome}.webp') // 1024, 'KB', flush=True)
