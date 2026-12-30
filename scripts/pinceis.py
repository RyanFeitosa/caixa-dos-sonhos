"""
Recorta os carimbos dos pincéis a partir das fotos de referência do Ryan (traço preto em fundo branco).

Uso: python3 -I scripts/pinceis.py PASTA_DAS_FOTOS SAIDA
A pasta precisa ter montanha1.png, montanha2.png, arvore1.png, … (ver FOTOS). Gera pinceis.webp e pinceis.json.
Cada carimbo sai com o traço em sépia e o miolo em cor de papel (opaco), para um cobrir o outro como num mapa a pena.
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

# foto: (tipo, dilatação que junta os traços soltos, área mínima em px, miolo)
FOTOS = {
    'montanha1': ('montanha', 7, 2500, 'coluna'), 'montanha2': ('montanha', 6, 1500, 'coluna'),
    'arvore1': ('arvore', 5, 1500, 'fecha'), 'arvore2': ('arvore', 5, 1500, 'fecha'),
    'vulcao1': ('vulcao', 26, 9000, 'cone'), 'vulcao2': ('vulcao', 9, 1500, 'cone'),
    'pantano1': ('pantano', 16, 3000, 'nada'), 'pantano2': ('pantano', 9, 700, 'nada'),
    'colina1': ('colina', 22, 9000, 'coluna'), 'colina2': ('colina', 10, 900, 'coluna'),
    'neve1': ('neve', 14, 5000, 'coluna'), 'neve2': ('neve', 9, 900, 'coluna'),
    'fogo1': ('fogo', 22, 9000, 'fecha'), 'fogo2': ('fogo', 9, 1200, 'fecha'),
}
# largura máxima do recorte no atlas (o original do primeiro par é um desenho só, bem grande)
MAX = 300
INK, PAPER = np.array([47, 34, 23.]), np.array([241, 230, 203.])
NEVE = np.array([250, 250, 246.])


# linha (na foto) onde começa a cratera, quando a fumaça é escura demais para achar sozinho
TOPO = {'vulcao1': 398}


def cadeia(ink):
    """Cordilheira inteira num recorte só: alguma coluna tem um vão branco grande demais."""
    h, w = ink.shape
    vao = 0
    for x in range(0, w, 3):
        ys = np.flatnonzero(ink[:, x])
        if len(ys) > 1:
            vao = max(vao, np.diff(ys).max())
    return h > 90 and (w > 330 or vao > 0.42 * h)


def disco(r):
    y, x = np.ogrid[-r:r + 1, -r:r + 1]
    return x * x + y * y <= r * r + r


def miolo(ink, modo, topo=0):
    h, w = ink.shape
    if modo == 'nada':
        return np.zeros_like(ink)
    p = np.pad(ink, 20)
    f = nd.binary_fill_holes(nd.binary_closing(p, disco(9 if modo != 'fecha' else 5)))[20:-20, 20:-20]
    f = nd.binary_erosion(f, disco(1)) | ink
    if modo == 'fecha':
        return f
    # corpo: do contorno de cima até a base do desenho, que é aberta. A base é alisada e desbota (ver `main`).
    y0 = 0
    if modo == 'cone':  # a fumaça fica transparente: o corpo começa onde o desenho alarga
        larg = np.array([np.ptp(np.flatnonzero(r)) if r.any() else 0 for r in ink])
        esc = np.array([r.sum() for r in nd.binary_opening(ink, disco(1))])
        y0 = topo or next((y for y in range(h) if esc[y:y + 6].mean() > max(3, w * 0.022) and larg[y] > w * 0.12), 0)
    out = np.zeros_like(ink)
    lab, n = nd.label(nd.binary_dilation(ink, disco(2)))
    tam = nd.sum(ink, lab, range(1, n + 1))
    forte = np.isin(lab, 1 + np.flatnonzero(tam > max(tam.max() * 0.04, 12))) & ink  # ignora pontinhos e capins soltos
    topos, bases = np.full(w, h), np.full(w, -1)
    for x in range(w):
        ys = np.flatnonzero(forte[y0:, x]) + y0
        if len(ys):
            topos[x], bases[x] = ys[0], ys[-1]
    xs = np.flatnonzero(bases >= 0)
    b = np.interp(np.arange(w), xs, bases[xs].astype(float))
    b = nd.gaussian_filter1d(nd.maximum_filter1d(b, max(3, int(w * 0.16))), max(1, w * 0.035))
    # nas pontas a base encontra o contorno
    d = np.minimum(np.arange(w) - xs[0], xs[-1] - np.arange(w)) / (w * 0.16)
    t = np.interp(np.arange(w), xs, topos[xs].astype(float))
    b = t + (b - t) * np.clip(d, 0, 1) ** 0.6
    for x in range(xs[0], xs[-1] + 1):
        if b[x] > t[x]:
            out[int(np.ceil(t[x])):int(b[x]) + 1, x] = True
    return out


def main(src, dst):
    itens = []
    for nome, (tipo, dil, amin, modo) in FOTOS.items():
        im = Image.open(os.path.join(src, nome + '.png')).convert('RGB')
        L = np.asarray(im.convert('L')).astype(float)
        ink = L < 170
        lab, n = nd.label(nd.binary_dilation(ink, disco(dil)))
        for k, sl in enumerate(nd.find_objects(lab), 1):
            m = (lab[sl] == k)
            ik = ink[sl] & m
            if ik.sum() < amin * 0.12 or m.sum() < amin:
                continue
            ys, xs = np.where(ik)
            t, b, l, r = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            LL = np.where(m, L[sl], 255)[t:b, l:r]
            ik = ik[t:b, l:r]
            a_ink = np.clip((245 - LL) / 200, 0, 1)
            if tipo == 'montanha' and cadeia(ik):
                continue  # cordilheiras prontas: o próprio pincel monta as cadeias
            fill = miolo(ik, modo, max(0, TOPO.get(nome, 0) - sl[0].start - t))
            fa = np.clip(nd.gaussian_filter(fill.astype(float), 0.8), 0, 1) if fill.any() else np.zeros_like(LL)
            fa = np.where(fill, np.maximum(fa, .5), fa * .5)
            if modo in ('coluna', 'cone'):  # desbota a base
                prof = np.where(fill, np.cumsum(fill[::-1], axis=0)[::-1], 0)
                fa = fa * np.clip(prof / max(4, fill.shape[0] * 0.12), 0, 1)
            a = np.maximum(a_ink, fa)
            t_ = np.where(a > 0, a_ink / np.maximum(a, 1e-6), 1)[..., None]
            rgb = INK * t_ + (NEVE if tipo == 'neve' else PAPER) * (1 - t_)
            arr = np.dstack([rgb, a * 255]).round().astype('uint8')
            s = Image.fromarray(np.pad(arr, ((2, 2), (2, 2), (0, 0))), 'RGBA')
            if max(s.size) > MAX:
                q = MAX / max(s.size)
                s = s.convert('RGBa').resize((round(s.width * q), round(s.height * q)), Image.LANCZOS).convert('RGBA')
            itens.append({'tipo': tipo, 'foto': nome, 'im': s, 'orig': r - l})
    # empacota em prateleiras
    itens.sort(key=lambda i: -i['im'].height)
    LARG, x, y, alt = 2048, 0, 0, 0
    for i in itens:
        w, h = i['im'].size
        if x + w + 2 > LARG:
            x, y, alt = 0, y + alt + 2, 0
        i['xy'] = (x, y); x += w + 2; alt = max(alt, h)
    atlas = Image.new('RGBA', (LARG, y + alt), (*PAPER.astype(int), 0))
    meta = {}
    for i in itens:
        atlas.paste(i['im'], i['xy'])
        meta.setdefault(i['tipo'], []).append([*i['xy'], *i['im'].size])
    for v in meta.values():
        v.sort(key=lambda q: -q[2])
    atlas.save(os.path.join(dst, 'pinceis.webp'), quality=60, alpha_quality=70, method=6)
    json.dump(meta, open(os.path.join(dst, 'pinceis.json'), 'w'), separators=(',', ':'))
    print({k: len(v) for k, v in meta.items()}, atlas.size, os.path.getsize(os.path.join(dst, 'pinceis.webp')))


main(*sys.argv[1:3])
