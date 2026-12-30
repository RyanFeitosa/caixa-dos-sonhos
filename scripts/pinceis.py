"""
Recorta os carimbos dos pincéis a partir das fotos de referência do Ryan (traço preto em fundo branco).

Uso: python3 -I scripts/pinceis.py PASTA_DAS_FOTOS SAIDA
A pasta precisa ter montanha1.png, montanha2.png, arvore1.png, … (ver FOTOS). Gera pinceis.webp/.json (pincéis)
e simbolos.webp/.json (cidades, navio, monstros e trechos de rio, em sépia e coloridos).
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
    'mar1': ('mar', 16, 9000, 'macio'), 'mar2': ('mar', 9, 900, 'macio'),
    'deserto1': ('deserto', 14, 9000, 'macio'), 'deserto2': ('deserto', 9, 1200, 'macio'),
}
# estruturas, navio, monstros e trechos de rio: um atlas à parte (simbolos.webp), com a versão em sépia e a colorida
SIMBOLOS = ['cidade', 'castelo', 'capital', 'torre', 'ruina', 'porto', 'navio', 'serpente', 'kraken']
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
    if modo == 'macio':  # água e areia: mancha arredondada que se desfaz na borda (ver `main`)
        p = np.pad(nd.binary_opening(nd.binary_dilation(ink, disco(3)), disco(5)), 40)
        f = nd.binary_fill_holes(nd.binary_closing(p, disco(24)))
        return nd.binary_opening(f, disco(8))[40:-40, 40:-40]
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
            if modo == 'macio':
                dist = nd.distance_transform_edt(np.pad(fill, 1))[1:-1, 1:-1]
                fa = np.clip(dist / max(6, min(fill.shape) * 0.13), 0, 1)
            a = np.maximum(a_ink, fa)
            t_ = np.where(a > 0, a_ink / np.maximum(a, 1e-6), 1)[..., None]
            rgb = INK * t_ + (NEVE if tipo == 'neve' else PAPER) * (1 - t_)
            arr = np.dstack([rgb, a * 255]).round().astype('uint8')
            s = Image.fromarray(np.pad(arr, ((2, 2), (2, 2), (0, 0))), 'RGBA')
            if max(s.size) > MAX:
                q = MAX / max(s.size)
                s = s.convert('RGBa').resize((round(s.width * q), round(s.height * q)), Image.LANCZOS).convert('RGBA')
            itens.append({'tipo': tipo, 'foto': nome, 'im': s, 'orig': r - l})
    empacota(itens, dst, 'pinceis')


def empacota(itens, dst, nome):
    """Arruma os recortes em prateleiras e grava o atlas (.webp) e as posições (.json)."""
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
    alvo = os.path.join(dst, nome)
    atlas.save(alvo + '.webp', quality=60, alpha_quality=70, method=6)
    json.dump(meta, open(alvo + '.json', 'w'), separators=(',', ':'))
    print({k: len(v) for k, v in meta.items()}, atlas.size, os.path.getsize(alvo + '.webp'))


def cor(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def pinta(nome, ink, miolo_):
    """Cor do papel e da tinta em cada ponto. Telhados e madeira são as áreas de hachura média; paredes, as claras."""
    h, w = ink.shape
    dens = nd.gaussian_filter(ink, 4) / np.maximum(nd.gaussian_filter((miolo_ > 0).astype(float), 4), .2)
    y = np.linspace(0, 1, h)[:, None] * np.ones((1, w))
    faixa = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)[..., None]
    mix = lambda a, b, t: a * (1 - t) + b * t
    tinta = cor('#33241c')
    if nome in ('cidade', 'castelo', 'capital'):
        telha = {'cidade': '#c8623d', 'castelo': '#5d79a6', 'capital': '#b9563f'}[nome]
        f = mix(cor('#f0e2c4'), cor(telha), faixa(dens, .27, .44) * (1 - faixa(dens, .62, .78)) * (1 - faixa(y, .55, .8) * (nome == 'castelo')))
        f = mix(f, cor('#c9bf86'), faixa(y, .9, .98))
    elif nome == 'torre':
        f = mix(cor('#c4573c'), cor('#e6dac0'), faixa(y, .285, .3))
        f = mix(f, cor('#b9bd7c'), faixa(y, .945, .965))
    elif nome == 'ruina':
        f = mix(cor('#ddd5c3'), cor('#b9b39f'), faixa(dens, .2, .45))
        f = mix(f, cor('#b7c07f'), faixa(y, .8, .95) * (1 - faixa(dens, .15, .35)))
    elif nome == 'porto':
        f = mix(cor('#ead9ae'), cor('#a86f43'), faixa(dens, .2, .36))
    elif nome == 'navio':  # casco de madeira abaixo da amurada, que sobe na popa e na proa
        x = np.linspace(0, 1, w)
        amurada = np.interp(x, [0, .12, .2, .3, .42, .55, .7, .8, .84, .86, 1], [.52, .52, .57, .66, .72, .73, .7, .66, .67, 1.2, 1.2])
        f = mix(cor('#fbf3df'), cor('#b0713f'), faixa(y - amurada, -.012, .012))
        f = mix(f, cor('#cfe9f3'), faixa(y, .9, .93))
    elif nome in ('serpente', 'kraken'):
        a, b, t = ('#a3dcae', '#3f9577', '#123c35') if nome == 'serpente' else ('#f0a08a', '#c2505f', '#451a2c')
        f = mix(cor(a), cor(b), faixa(dens, .1, .42))
        # espuma e água em volta do corpo
        corpo = nd.binary_opening(miolo_ > 0, disco(11 if nome == 'serpente' else 9))
        corpo = nd.gaussian_filter(nd.binary_dilation(corpo, disco(4)).astype(float), 2)
        f = mix(cor('#cfeaf4'), f, faixa(corpo, .3, .7))
        f = mix(f, cor('#cfeaf4'), faixa(y, .9, .95))
        tinta = cor(t)
    else:  # trechos de rio: água rasa
        f = cor('#93cde2') * np.ones((h, w, 1))
        tinta = cor('#2b3b3c')
    return f, tinta


def recorte(L, ink, fill, papel, tinta, maximo):
    a_ink = np.clip((245 - L) / 200, 0, 1)
    fa = np.where(fill, np.maximum(nd.gaussian_filter(fill.astype(float), .8), .5), 0)
    a = np.maximum(a_ink, fa)
    t_ = np.where(a > 0, a_ink / np.maximum(a, 1e-6), 1)[..., None]
    arr = np.dstack([tinta * t_ + papel * (1 - t_), a * 255]).round().clip(0, 255).astype('uint8')
    s = Image.fromarray(np.pad(arr, ((2, 2), (2, 2), (0, 0))), 'RGBA')
    if max(s.size) > maximo:
        q = maximo / max(s.size)
        s = s.convert('RGBa').resize((round(s.width * q), round(s.height * q)), Image.LANCZOS).convert('RGBA')
    return s


def simbolos(src, dst):
    itens = []

    def add(tipo, L, ink, fill, maximo):
        f, tinta = pinta(tipo, ink.astype(float), fill)
        itens.append({'tipo': tipo, 'im': recorte(L, ink, fill, PAPER, INK, maximo)})
        itens.append({'tipo': tipo + '_cor', 'im': recorte(L, ink, fill, f, tinta, maximo)})

    def caixa(m):
        ys, xs = np.where(m)
        return slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1)

    for nome in SIMBOLOS:
        L = np.asarray(Image.open(os.path.join(src, nome + '.png')).convert('L')).astype(float)
        c = caixa(L < 170)
        L = L[c]; ink = L < 170
        r = {'porto': 3, 'navio': 2, 'serpente': 3, 'kraken': 3}.get(nome, 5)
        p = np.pad(ink, 20)
        fill = nd.binary_fill_holes(nd.binary_closing(p, disco(r)))[20:-20, 20:-20]
        if nome == 'porto':  # a água da enseada fica transparente
            fill &= ~nd.binary_opening(~ink, disco(17))
        if nome == 'serpente':  # dentro das voltas do corpo aparece o mar
            fill &= ~nd.binary_dilation(nd.binary_opening(~ink, disco(19)), disco(3))
        fill = nd.binary_opening(fill, disco(2)) | ink
        add(nome, L, ink, fill, 420)
    for foto in ('rio1', 'rio2'):
        L = np.asarray(Image.open(os.path.join(src, foto + '.png')).convert('L')).astype(float)
        ink = L < 170
        lab, n = nd.label(ink, np.ones((3, 3)))
        tam = nd.sum(ink, lab, range(1, n + 1))
        traco = np.isin(lab, 1 + np.flatnonzero(tam >= 22))  # sem o pontilhado das margens
        junta, m = nd.label(nd.binary_dilation(ink, disco(8)))
        for k, sl in enumerate(nd.find_objects(junta), 1):
            quem = junta[sl] == k
            if quem.sum() < 6000:
                continue
            t = np.pad(traco[sl] & quem, 30)
            agua = nd.binary_closing(t, disco(12))
            agua = nd.binary_fill_holes(agua | t)
            agua = nd.binary_opening(agua, disco(3))[30:-30, 30:-30]
            add('trecho', np.where(quem, L[sl], 255), ink[sl] & quem, agua, 360)
    empacota(itens, dst, 'simbolos')


main(*sys.argv[1:3])
simbolos(*sys.argv[1:3])
