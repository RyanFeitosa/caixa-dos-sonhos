"""Ferramentas de pintura das cenas da tela inicial (numpy + OpenCV). Tudo sai de formas e ruído: nenhuma foto."""
import cv2
import numpy as np

W, H = 1200, 1000
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)


def _mapa(im, x, y, *a, **k):
    return cv2.remap(im.astype(np.float32), x.astype(np.float32), y.astype(np.float32), *a, **k)


def cor(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255


def ruido(sx, sy, seed, oit=5, w=W, h=H):
    r = np.random.default_rng(seed)
    out, amp, tot = np.zeros((h, w), np.float32), 1.0, 0.0
    for _ in range(oit):
        gw, gh = max(2, int(w / sx) + 3), max(2, int(h / sy) + 3)
        out += amp * cv2.resize(r.random((gh, gw)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
        tot += amp; amp *= 0.52; sx /= 2; sy /= 2
        if sx < 2 or sy < 2: break
    return np.clip(out / tot, 0, 1)


def suave(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def degrade(stops):
    ys = np.array([s[0] for s in stops], np.float32) * H
    cs = np.stack([cor(s[1]) for s in stops])
    y = np.arange(H, dtype=np.float32)
    col = np.stack([np.interp(y, ys, cs[:, i]) for i in range(3)], -1)
    return np.repeat(col[:, None], W, 1).astype(np.float32)


def mistura(img, c, m):
    c = cor(c) if isinstance(c, str) else c
    return img * (1 - m[..., None]) + c * m[..., None]


def luz(img, x, y, r, c, f=1.0, p=2.0):
    d = np.hypot(XX - x, YY - y) / r
    return 1 - (1 - np.clip(img, 0, 1)) * (1 - np.clip(f * np.exp(-d ** p), 0, 1)[..., None] * cor(c))


def nuvens(img, clara, escura, seed, y0=0, y1=600, sx=420, sy=130, dens=.5, sol=(600, 400)):
    """Nuvens com volume: a borda voltada para a luz clareia."""
    warp = (ruido(260, 160, seed + 9, 4) - .5) * 120
    n = ruido(sx, sy, seed, 6)
    n = _mapa(n, XX + warp, YY + warp * .5, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    m = suave(n, dens, dens + .16) * suave(YY, y0 - 80, y0 + 60) * (1 - suave(YY, y1 - 160, y1))
    gx, gy = cv2.Sobel(cv2.GaussianBlur(n, (0, 0), 5), cv2.CV_32F, 1, 0), cv2.Sobel(cv2.GaussianBlur(n, (0, 0), 5), cv2.CV_32F, 0, 1)
    dx, dy = sol[0] - XX, sol[1] - YY
    k = np.hypot(dx, dy) + 1
    lit = np.clip(.45 - (gx * dx + gy * dy) / k * 9, 0, 1)
    c = cor(escura) * (1 - lit[..., None]) + cor(clara) * lit[..., None]
    return img * (1 - m[..., None] * .93) + c * m[..., None] * .93


def serra(img, y0, amp, seed, escura, clara, nevoa=None, freq=260, nev=.0, dir=1, picos=(), neve=None):
    """Cordilheira com faces iluminadas e névoa na base. picos = [(x, altura, largura)]"""
    r = ruido(freq, 10, seed, 6)[3]
    rid = 1 - np.abs(2 * ruido(freq * .8, 10, seed + 3, 6)[3] - 1)
    topo = y0 - amp * (.45 * r + .55 * rid)
    x = np.arange(W)
    for px, ph, pl in picos:
        d = np.abs(x - px) / pl
        jag = (ruido(60, 10, seed + int(px), 5)[3] - .5) * ph * .22
        topo = np.minimum(topo, y0 - ph * np.clip(1 - d ** .85, -1, 1) + jag)
    dist = YY - topo[None]
    m = np.clip(dist + .5, 0, 1)
    rel = 1 - np.abs(2 * ruido(150, 230, seed + 5, 6) - 1)
    warp = dist * .55
    rel = _mapa(rel, (XX + warp * np.where(ruido(300, 900, seed + 2, 2) > .5, 1, -1)) % (W - 1), YY, cv2.INTER_LINEAR)
    g = cv2.Sobel(cv2.GaussianBlur(rel, (0, 0), 2), cv2.CV_32F, 1, 0) * dir
    lit = np.clip(.34 + g * 5.5 + (rel - .6) * .6, 0, 1)
    c = cor(escura) * (1 - lit[..., None]) + cor(clara) * lit[..., None]
    if neve:
        s = suave(rel + (1 - np.clip(dist / (amp * .9 + 60), 0, 1)) * .75, 1.02, 1.2)
        c = c * (1 - s[..., None]) + cor(neve) * (.55 + .45 * lit[..., None]) * s[..., None]
    if nevoa:
        f = np.clip(dist / (amp + 130), 0, 1) ** 1.3 * nev
        c = c * (1 - f[..., None]) + cor(nevoa) * f[..., None]
    return mistura(img, c, m)


def mascara(formas, w=W, h=H):
    """Polígonos em coordenadas da cena, com borda suave."""
    m = np.zeros((h * 2, w * 2), np.uint8)
    for p in formas:
        cv2.fillPoly(m, [np.round(np.array(p, np.float32) * 2 * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    return cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


def pedra(img, m, escura, clara, seed, dir=1, larg=5, contorno=None):
    """Preenche uma máscara como volume: lado da luz claro, sombra do outro, textura de pedra."""
    b = cv2.GaussianBlur(m, (0, 0), larg)
    g = cv2.Sobel(b, cv2.CV_32F, 1, 0) * dir
    t = ruido(26, 12, seed, 4) - .5
    lit = np.clip(.32 + g * 2.4 + t * .55, 0, 1)
    out = mistura(img, cor(escura) * (1 - lit[..., None]) + cor(clara) * lit[..., None], m)
    if contorno:
        e = np.clip(m - np.roll(m, 3 * dir, 1), 0, 1)
        out = mistura(out, contorno, e * .8)
    return out


def janelas(img, pts, c, brilho=.5, r=26):
    m = mascara([[(x - w / 2, y + h / 2), (x - w / 2, y - h / 4), (x, y - h / 2), (x + w / 2, y - h / 4), (x + w / 2, y + h / 2)] for x, y, w, h in pts])
    halo = cv2.GaussianBlur(m, (0, 0), r) * brilho * 4
    img = 1 - (1 - np.clip(img, 0, 1)) * (1 - np.clip(halo, 0, .8)[..., None] * cor(c))
    return mistura(img, cor(c) * .55 + .45, m)


def agua(img, y0, tinta, forca=.35, seed=5, onda=10, brilho=None):
    """Reflexo do que está acima da linha d'água."""
    d = np.clip(YY - y0, 0, None)
    n = ruido(220, 9, seed, 4) - .5
    ref = _mapa(img.astype(np.float32), XX + n * onda * (1 + d / 60), np.clip(y0 - d * 1.05 + n * onda, 0, H - 1), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    ref = cv2.GaussianBlur(ref, (0, 0), 1.6)
    c = ref * (1 - forca) + cor(tinta) * forca
    if brilho:
        s = suave(ruido(120, 6, seed + 4, 4), .6, .74) * .5
        c = c * (1 - s[..., None]) + cor(brilho) * s[..., None]
    return mistura(img, c, np.clip(d, 0, 1))


def torre(x, y, w, h, telha=1.7, beiral=.16):
    b = w * beiral
    return [[(x, y), (x, y - h), (x + w, y - h), (x + w, y)], [(x - b, y - h + 2), (x + w / 2, y - h - w * telha), (x + w + b, y - h + 2)]]


def galho(p, x, y, a, comp, esp, rng, prof=0, maxp=7, abre=.5, sobe=.02):
    if prof > maxp or esp < .5: return
    n = 5
    for _ in range(n):
        a += rng.normal(0, .12) - np.cos(a) * sobe * 0
        x2, y2 = x + np.cos(a) * comp / n, y + np.sin(a) * comp / n
        e2 = esp * .93
        nx, ny = -np.sin(a), np.cos(a)
        p.append([(x + nx * esp, y + ny * esp), (x - nx * esp, y - ny * esp), (x2 - nx * e2, y2 - ny * e2), (x2 + nx * e2, y2 + ny * e2)])
        x, y, esp = x2, y2, e2
    for s in (-1, 1):
        if rng.random() < .93:
            galho(p, x, y, a + s * rng.uniform(.5, 1.3) * abre, comp * rng.uniform(.62, .86), esp * rng.uniform(.55, .75), rng, prof + 1, maxp, abre)


def pinheiros(base, n, h0, h1, seed, x0=0, x1=W):
    r = np.random.default_rng(seed); out = []
    for _ in range(n):
        x, h = r.uniform(x0, x1), r.uniform(h0, h1)
        b = base(x) if callable(base) else base
        for k in range(6):
            t = k / 6
            w = h * .24 * (t + .16) * r.uniform(.8, 1.2)
            out.append([(x, b - h * (1 - t * .8) - h * .06), (x - w, b - h * (1 - t * .8) + h * .2), (x + w * r.uniform(.8, 1.1), b - h * (1 - t * .8) + h * .2)])
    return out


def folhagem(img, cx, cy, rx, ry, n, cores, seed, tam=(4, 11), sol=(-.5, -1)):
    """Copa feita de muitas pinceladas pequenas, mais claras do lado da luz."""
    r = np.random.default_rng(seed)
    b = np.ascontiguousarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
    cs = [cor(c) for c in cores]
    pts = []
    for _ in range(n):
        a, k = r.uniform(0, 2 * np.pi), r.random() ** .6
        pts.append((np.cos(a) * k, np.sin(a) * k))
    pts.sort(key=lambda p: p[0] * sol[0] + p[1] * sol[1])
    for px, py in pts:
        l = np.clip((px * sol[0] + py * sol[1]) * .5 + .5 + r.normal(0, .16), 0, .999) * (len(cs) - 1)
        c = cs[int(l)] * (1 - l % 1) + cs[int(l) + 1] * (l % 1)
        s = r.uniform(*tam)
        cv2.ellipse(b, (int(cx + px * rx), int(cy + py * ry)), (int(s), max(1, int(s * .55))), r.uniform(0, 180), 0, 360, tuple(int(v * 255) for v in c), -1, cv2.LINE_AA)
    return b.astype(np.float32) / 255


def estrelas(img, n, seed, y1=600, c='#ffffff'):
    r = np.random.default_rng(seed)
    m = np.zeros((H, W), np.float32)
    for _ in range(n):
        x, y, s = r.integers(0, W), int(r.random() ** 1.4 * y1), r.random() ** 4
        cv2.circle(m, (int(x), y), 1 + int(s * 2.4), float(.35 + .65 * r.random()), -1, cv2.LINE_AA)
    m = np.clip(m + cv2.GaussianBlur(m, (0, 0), 3) * 1.4, 0, 1)
    return 1 - (1 - np.clip(img, 0, 1)) * (1 - m[..., None] * cor(c))


def pintar(img, seed=1, camadas=((22, .10), (11, .08), (5, .055), (2, .04)), relevo=.10):
    """Repinta a cena a pinceladas que seguem as formas, das largas às finas, com relevo de tinta."""
    r = np.random.default_rng(seed)
    alvo = np.clip(img, 0, 1).astype(np.float32)
    tela = np.ascontiguousarray((cv2.GaussianBlur(alvo, (0, 0), 14) * 255).astype(np.uint8))
    alt = np.zeros((H, W), np.uint8)
    for raio, lim in camadas:
        ref = cv2.GaussianBlur(alvo, (0, 0), raio * .45 + .3)
        g = cv2.cvtColor(ref, cv2.COLOR_RGB2GRAY)
        gx = cv2.GaussianBlur(cv2.Sobel(g, cv2.CV_32F, 1, 0), (0, 0), raio + 2)
        gy = cv2.GaussianBlur(cv2.Sobel(g, cv2.CV_32F, 0, 1), (0, 0), raio + 2)
        dif = np.abs(ref - tela.astype(np.float32) / 255).sum(2)
        passo = max(2, int(raio * .9))
        ys, xs = np.mgrid[0:H:passo, 0:W:passo]
        pts = np.stack([xs.ravel(), ys.ravel()], 1) + r.integers(-passo, passo + 1, (xs.size, 2))
        pts = np.clip(pts, 0, [W - 1, H - 1])
        pts = pts[r.permutation(len(pts))]
        for x, y in pts:
            if raio < 22 and dif[y, x] < lim: continue
            c = np.clip(ref[y, x] + r.normal(0, .018) + r.normal(0, .010, 3), 0, 1)
            ax, ay = gx[y, x], gy[y, x]
            ang = np.arctan2(ax, -ay) if abs(ax) + abs(ay) > .002 else r.normal(0, .5)
            comp = raio * r.uniform(1.6, 3.4)
            q = [(int(x + np.cos(ang + k * .16) * comp * k), int(y + np.sin(ang + k * .16) * comp * k)) for k in (-1, -.4, .3, 1)]
            pl = [np.array(q, np.int32)]
            cv2.polylines(tela, pl, False, tuple(int(v * 255) for v in c), max(1, int(raio * r.uniform(.8, 1.25))), cv2.LINE_AA)
            cv2.polylines(alt, pl, False, int(r.integers(60, 200)), max(1, int(raio * .9)), cv2.LINE_AA)
    out = tela.astype(np.float32) / 255
    out = out * .8 + alvo * .2
    a = cv2.GaussianBlur(alt.astype(np.float32) / 255, (0, 0), 1)
    e = cv2.Sobel(a, cv2.CV_32F, 1, 1, ksize=3) + ruido(3, 60, seed + 8, 2) * .3 - .15
    return np.clip(out * (1 + np.clip(e, -1, 1)[..., None] * relevo), 0, 1)
