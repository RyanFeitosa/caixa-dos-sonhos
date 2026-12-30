"""As oito cenas da tela inicial. Uso: python3 cenas.py PASTA [cena ...]  (gera <cena>.webp e <cena>-letras.webp)"""
import sys
from pincel import *
from pincel import _mapa

R = np.random.default_rng


def fantasia():
    i = degrade([(0, '#123b52'), (.25, '#2c7f86'), (.48, '#f2c777'), (.62, '#f7e2ac'), (1, '#3b6b5a')])
    i = luz(i, 640, 470, 420, '#ffd98a', .8, 1.4)
    i = nuvens(i, '#ffe6b0', '#2f7683', 11, 0, 560, sol=(640, 480), dens=.47)
    i = luz(i, 640, 470, 70, '#fffbe6', .95, 3)
    i = serra(i, 640, 210, 21, '#4f8f8d', '#a7c9a6', '#f3dba4', nev=.8, dir=-1)
    i = serra(i, 740, 250, 34, '#1d5560', '#6fa58c', '#d9cf9b', nev=.6, dir=1, picos=[(170, 380, 260), (1080, 420, 300)], neve='#fdf0d2')
    # rochedo com castelo
    i = serra(i, 880, 120, 47, '#12323a', '#5a8f6b', '#8fae86', nev=.35, picos=[(600, 330, 300)], dir=1)
    t = []
    for x, w, h, y in [(470, 34, 120, 700), (505, 46, 210, 690), (555, 40, 160, 690), (590, 62, 330, 690), (655, 38, 230, 690), (694, 48, 170, 695), (742, 30, 100, 705)]: t += torre(x, y, w, h)
    t.append([(460, 720), (460, 640), (776, 640), (776, 725), (620, 760)])
    for x in range(460, 776, 22): t.append([(x, 641), (x, 628), (x + 12, 628), (x + 12, 641)])
    i = pedra(i, mascara(t), '#2a3b4c', '#f3cf8f', 5, 1, 6, '#fff0c4')
    tel = mascara([p for x, w, h, y in [(470, 34, 120, 700), (505, 46, 210, 690), (555, 40, 160, 690), (590, 62, 330, 690), (655, 38, 230, 690), (694, 48, 170, 695), (742, 30, 100, 705)] for p in torre(x, y, w, h)[1:]])
    i = pedra(i, tel, '#5b1f2e', '#e0784f', 6, 1, 6)
    i = janelas(i, [(621, 440, 9, 22), (621, 520, 9, 22), (528, 540, 8, 18), (674, 520, 8, 18), (718, 590, 8, 18), (575, 590, 8, 18), (487, 620, 7, 16), (620, 690, 24, 46)], '#ffcf6a')
    # cachoeira
    f = mascara([[(560, 745), (584, 745), (596, 960), (540, 960)], [(690, 740), (704, 740), (716, 930), (684, 930)]])
    f = f * (.55 + .45 * ruido(7, 260, 8, 3))
    i = mistura(i, '#f4fbf0', np.clip(f, 0, 1))
    i = mistura(i, '#e9efd0', suave(ruido(300, 90, 71, 4), .45, .75) * suave(YY, 820, 930) * .65)
    # dragão
    d = [[(300, 250), (345, 232), (385, 236), (410, 222), (428, 226), (412, 238), (388, 250), (345, 256), (300, 262), (250, 290), (285, 256)],
         [(345, 238), (300, 160), (232, 130), (262, 172), (252, 196), (282, 200), (290, 222), (318, 224), (330, 246)],
         [(372, 238), (392, 150), (450, 96), (440, 146), (462, 160), (432, 178), (432, 200), (404, 208), (392, 244)]]
    i = pedra(i, mascara(d), '#1a2c3a', '#5b5a4e', 9, 1, 3)
    i = mistura(i, '#0d2526', mascara(pinheiros(lambda x: 1010 - abs(x - 600) * .12, 90, 60, 190, 14)))
    return i


def terror():
    i = degrade([(0, '#100a1c'), (.35, '#3a1230'), (.6, '#a02a2c'), (.75, '#e0683c'), (1, '#1a0a14')])
    i = nuvens(i, '#d8503c', '#1e0d22', 3, 0, 700, sx=520, sy=100, sol=(610, 230), dens=.44)
    i = luz(i, 610, 230, 300, '#ff6a45', .7, 1.5)
    lua = suave(np.hypot(XX - 610, YY - 230), 134, 130)
    i = mistura(i, cor('#ffb48a') * (1 - (ruido(80, 80, 6, 5)[..., None] - .3) * .8), lua)
    i = nuvens(i, '#7a2030', '#1a0b1c', 8, 170, 420, sx=560, sy=50, sol=(610, 230), dens=.56)
    i = serra(i, 720, 170, 5, '#3c1428', '#8a2f35', '#c4513a', nev=.7)
    i = serra(i, 930, 90, 19, '#0f0813', '#3d1a2b', '#54202c', nev=.2, picos=[(600, 260, 420)])
    b = [[(478, 730), (478, 560), (560, 560), (560, 510), (660, 510), (660, 580), (735, 580), (735, 735)],
         [(462, 566), (519, 470), (576, 566)], [(546, 516), (612, 400), (676, 516)], [(646, 586), (694, 520), (748, 586)]]
    b += torre(585, 520, 54, 170, 2.4) + torre(716, 720, 40, 215, 2.6) + torre(452, 720, 34, 190, 2.8)
    b += [[(500, 520), (500, 455), (512, 455), (512, 520)], [(664, 560), (664, 490), (677, 490), (677, 560)]]
    i = pedra(i, mascara(b), '#0c0710', '#4b2033', 4, 1, 5, '#c4483a')
    i = janelas(i, [(612, 440, 14, 34), (519, 600, 16, 30), (519, 660, 16, 30), (590, 560, 14, 30), (634, 560, 14, 30), (694, 620, 14, 28), (736, 540, 9, 24), (469, 570, 8, 22), (612, 680, 30, 60)], '#ffb03a', .55)
    # caminho
    i = mistura(i, '#a8432f', mascara([[(602, 735), (624, 735), (650, 830), (560, 900), (640, 1000), (470, 1000), (500, 900), (610, 820)]]) * .45)
    g = []
    galho(g, 210, 1010, -1.42, 230, 24, R(5), maxp=8, abre=.62); galho(g, 1010, 1010, -1.75, 210, 22, R(12), maxp=8, abre=.65)
    i = mistura(i, '#08050c', mascara(g))
    c = []
    for x, y in [(380, 930), (440, 965), (760, 940), (820, 970), (330, 985), (700, 985)]:
        c += [[(x - 5, y), (x - 5, y - 74), (x + 5, y - 74), (x + 5, y)], [(x - 22, y - 48), (x - 22, y - 58), (x + 22, y - 58), (x + 22, y - 48)]]
    r = R(4)
    for k in range(17):
        x, y = 500 + r.normal(0, 170), 330 + r.normal(0, 90); s = r.uniform(8, 20)
        c.append([(x - s, y - s * .5), (x - s * .4, y - s * .12), (x, y + s * .1), (x + s * .4, y - s * .12), (x + s, y - s * .5), (x + s * .45, y + s * .22), (x, y + s * .42), (x - s * .45, y + s * .22)])
    i = mistura(i, '#0a060e', mascara(c))
    return mistura(i, '#c85a4a', suave(ruido(420, 60, 31, 4), .5, .75) * suave(YY, 780, 960) * .4)


def romance():
    i = degrade([(0, '#5b3f8c'), (.25, '#c56a9c'), (.45, '#ffb58f'), (.56, '#ffe3b3'), (1, '#6b3f78')])
    i = nuvens(i, '#ffe1c4', '#a55c9c', 17, 0, 520, sol=(520, 540), dens=.5)
    i = luz(i, 520, 545, 330, '#ffe6a8', .85, 1.4)
    i = luz(i, 520, 545, 48, '#ffffff', 1, 4)
    i = serra(i, 600, 110, 8, '#9a5f9c', '#e79ba4', '#ffd0ac', nev=.75, freq=380)
    i = serra(i, 612, 50, 28, '#6a4083', '#b8709c', '#f7b5a2', nev=.6, freq=300)
    i = agua(i, 604, '#b06a9a', .28, 5, 13, '#ffe9c0')
    # caminho de luz
    s = np.exp(-((XX - 520) / (26 + (YY - 604).clip(0) * .22)) ** 2) * suave(ruido(70, 7, 3, 3), .42, .6) * (YY > 606)
    i = mistura(i, '#fff3cf', s * .85)
    # píer e casal
    i = pedra(i, mascara([[(612, 1000), (650, 770), (720, 770), (860, 1000)]]), '#4a2a58', '#c98a8e', 3, -1, 8)
    for y in range(775, 1000, 14): i = mistura(i, '#3a2049', ((np.abs(YY - y) < 1.3) & (XX > 612) & (XX < 860)).astype(np.float32) * .5 * mascara([[(612, 1000), (650, 770), (720, 770), (860, 1000)]]))
    p = [[(660, 820), (660, 742), (667, 742), (667, 820)], [(712, 826), (712, 744), (720, 744), (720, 826)]]
    i = mistura(i, '#3a2049', mascara(p))
    cx = 672
    ele = [[(cx - 11, 806), (cx - 13, 735), (cx - 15, 694), (cx - 8, 682), (cx + 6, 682), (cx + 12, 694), (cx + 10, 740), (cx + 9, 806)]]
    ela = [[(cx + 8, 700), (cx + 14, 690), (cx + 24, 692), (cx + 26, 712), (cx + 24, 730), (cx + 44, 808), (cx + 4, 808), (cx + 12, 734)]]
    i = pedra(i, mascara(ele), '#241433', '#7d4a6e', 3, -1, 3, '#ffd9a8'); i = pedra(i, mascara(ela), '#a8264e', '#ff9b9b', 4, 1, 3, '#ffd9a8')
    b = np.ascontiguousarray((np.clip(i, 0, 1) * 255).astype(np.uint8))
    cv2.circle(b, (cx + 1, 669), 11, (52, 30, 58), -1, cv2.LINE_AA); cv2.circle(b, (cx + 17, 676), 10, (92, 36, 44), -1, cv2.LINE_AA); cv2.ellipse(b, (cx + 24, 690), (6, 16), -14, 0, 360, (92, 36, 44), -1, cv2.LINE_AA)
    i = b.astype(np.float32) / 255
    # cerejeira
    g = []; galho(g, 1010, 1010, -1.9, 260, 34, R(3), maxp=6, abre=.7); galho(g, 985, 720, -2.35, 190, 16, R(9), maxp=5, abre=.5)
    i = pedra(i, mascara(g), '#2f1838', '#8b4f6d', 2, -1, 5)
    for k, (x, y, rx, ry) in enumerate([(960, 330, 230, 130), (780, 410, 170, 90), (1090, 460, 190, 130), (860, 230, 190, 100), (690, 330, 110, 60)]):
        i = folhagem(i, x, y, rx, ry, 900, ['#7c2f66', '#d65f8f', '#f79ab2', '#ffd9dc'], 40 + k, (4, 13), (-.8, .5))
    i = folhagem(i, 600, 860, 700, 170, 170, ['#e67aa0', '#ffc3cd', '#ffe9e4'], 77, (2, 5))
    # lanternas
    r = R(8)
    for k in range(13):
        x, y = r.uniform(120, 640), r.uniform(90, 500); s = 5 + 9 * (y / 500) * r.uniform(.6, 1.2)
        i = luz(i, x, y, s * 4.5, '#ffb347', .75, 1.6)
        i = mistura(i, '#fff0b8', mascara([[(x - s, y - s), (x + s, y - s), (x + s * .75, y + s * 1.2), (x - s * .75, y + s * 1.2)]]))
    i = folhagem(i, 130, 1000, 330, 110, 800, ['#2f1c46', '#5b2f66', '#a5527e', '#ff9fae'], 91, (4, 12))
    return i


def misterio():
    i = degrade([(0, '#0a1030'), (.4, '#27398a'), (.7, '#7d86cf'), (1, '#10142a')])
    i = luz(i, 600, 640, 360, '#a9b4dc', .65, 1.6)
    def casas(esc, clar, seed, e, y0, dens):
        r = R(seed); f = []; tel = []; jan = []
        for lado in (-1, 1):
            x = 600 + lado * e
            while -80 < x < W + 80:
                w = r.uniform(90, 150) * (.6 + abs(x - 600) / 700); h = (230 + abs(x - 600) * .75) * r.uniform(.85, 1.12)
                a, b = (x - w, x) if lado < 0 else (x, x + w)
                f.append([(a, y0 + 220), (a, y0 - h), (b, y0 - h), (b, y0 + 220)])
                tel.append([(a - 9, y0 - h + 3), ((a + b) / 2, y0 - h - w * r.uniform(.55, .95)), (b + 9, y0 - h + 3)])
                tel.append([(a + w * .2, y0 - h - 6), (a + w * .2, y0 - h - w * .7), (a + w * .34, y0 - h - w * .7), (a + w * .34, y0 - h - 6)])
                for jy in np.arange(y0 - h + 40, y0 + 60, 68):
                    for jx in (a + w * .28, a + w * .72):
                        if r.random() < dens: jan.append((jx, jy, w * .17, 34))
                x += lado * w
        return f, tel, jan
    for esc, clar, seed, e, y0, dens in [('#3b4774', '#8793bd', 3, 42, 640, .18), ('#1b2347', '#4d5a8a', 9, 130, 690, .3), ('#0c1127', '#2d3864', 6, 300, 760, .42)]:
        f, t, j = casas(esc, clar, seed, e, y0, dens)
        i = pedra(i, mascara(f), esc, clar, seed, 1 if e < 100 else -1, 6); i = pedra(i, mascara(t), '#0a0e20', clar, seed + 1, 1, 5)
        i = janelas(i, j, '#ffc562', .4, 18)
        i = mistura(i, '#8f9ac6', suave(ruido(380, 120, seed + 20, 4), .4, .75) * suave(YY, 380, 720) * .42)
    ch = mascara([[(0, 1000), (0, 960), (560, 668), (640, 668), (1200, 960), (1200, 1000)]])
    n = ruido(34, 12, 4, 3)
    i = mistura(i, cor('#131a33') * (1 - n[..., None]) + cor('#7682b0') * n[..., None], ch)
    q = np.zeros_like(ch)
    for k in range(1, 26):
        y = 668 + (k / 25) ** 2.1 * 330; q = np.maximum(q, np.exp(-((YY - y) / (1 + k * .09)) ** 2))
    i = mistura(i, '#0b1024', q * ch * .6)
    # lampião
    lx, ly = 716, 372
    i = luz(i, lx, ly, 250, '#ffcf70', .8, 1.2)
    cone = mascara([[(lx - 14, ly + 20), (lx + 14, ly + 20), (lx + 230, 900), (lx - 300, 900)]])
    i = 1 - (1 - np.clip(i, 0, 1)) * (1 - (cv2.GaussianBlur(cone, (0, 0), 22) * .3 * (1 - (YY - ly) / 900))[..., None] * cor('#ffcb6b'))
    el = np.exp(-((XX - lx + 30) / 230) ** 2 - ((YY - 880) / 60) ** 2)
    i = 1 - (1 - np.clip(i, 0, 1)) * (1 - (el * .75)[..., None] * cor('#ffbf5c'))
    i = mistura(i, '#070a18', mascara([[(lx - 6, 890), (lx - 4, ly + 44), (lx + 4, ly + 44), (lx + 6, 890)], [(lx - 20, 896), (lx - 9, 850), (lx + 9, 850), (lx + 20, 896)], [(lx - 28, ly - 34), (lx, ly - 66), (lx + 28, ly - 34)], [(lx - 16, ly + 46), (lx - 22, ly + 34), (lx + 22, ly + 34), (lx + 16, ly + 46)], [(lx - 40, ly + 70), (lx - 40, ly + 64), (lx + 40, ly + 64), (lx + 40, ly + 70)]]))
    i = mistura(i, '#fff3c4', mascara([[(lx - 23, ly - 33), (lx + 23, ly - 33), (lx + 16, ly + 34), (lx - 16, ly + 34)]]))
    i = mistura(i, '#070a18', mascara([[(lx - 1.5, ly - 33), (lx + 1.5, ly - 33), (lx + 1.5, ly + 34), (lx - 1.5, ly + 34)]]))
    # detetive de costas, com sombra comprida
    dx = 575
    i = mistura(i, '#070a18', cv2.GaussianBlur(mascara([[(dx - 16, 880), (dx + 26, 880), (dx - 120, 1000), (dx - 230, 1000)]]), (0, 0), 5) * .75)
    corpo = [[(dx - 34, 890), (dx - 44, 850), (dx - 30, 716), (dx - 36, 690), (dx - 14, 672), (dx + 14, 672), (dx + 36, 690), (dx + 32, 716), (dx + 44, 850), (dx + 32, 890), (dx + 8, 886), (dx, 850), (dx - 8, 886)],
             [(dx - 14, 676), (dx - 14, 648), (dx + 14, 648), (dx + 14, 676)], [(dx - 36, 650), (dx - 20, 640), (dx - 17, 614), (dx - 3, 609), (dx + 16, 613), (dx + 20, 640), (dx + 36, 649), (dx, 658)]]
    i = pedra(i, mascara(corpo), '#080b1a', '#2f3557', 7, -1, 4)
    m = mascara(corpo); i = mistura(i, '#ffd384', np.clip(m - np.roll(m, -4, 1), 0, 1) * .85)
    return mistura(i, '#98a3cf', suave(ruido(460, 70, 44, 4), .48, .78) * suave(YY, 690, 940) * .4)


def ficcao():
    i = degrade([(0, '#050a24'), (.35, '#152a6e'), (.6, '#3a78b8'), (.72, '#8fe0de'), (1, '#0c1a40')])
    neb = ruido(420, 300, 12, 6); i = mistura(i, '#7a3fc0', suave(neb, .5, .8) * (1 - suave(YY, 300, 640)) * .75)
    i = mistura(i, '#36c6d8', suave(ruido(300, 260, 19, 6), .55, .85) * (1 - suave(YY, 260, 600)) * .55)
    i = estrelas(i, 420, 5, 620)
    # planeta
    px, py, pr = 640, 260, 172
    d = np.hypot(XX - px, YY - py)
    fx = ruido(500, 26, 7, 5); fx = _mapa(fx, XX + (ruido(90, 90, 3, 4) - .5) * 60, YY + (XX - px) * .3 + (ruido(120, 90, 4, 4) - .5) * 40, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    cp = cor('#8a3a6c') * (1 - suave(fx, .3, .7)[..., None]) + cor('#ffc58a') * suave(fx, .3, .7)[..., None]
    sh = np.clip(1.05 - np.hypot(XX - px + 90, YY - py + 70) / (pr * 1.75), .06, 1)
    anel = lambda a, b, frente: (lambda u, v: suave(np.hypot(u, v * 3.9), a - 3, a) * (1 - suave(np.hypot(u, v * 3.9), b, b + 3)) * ((v > 0) == frente))((XX - px) * .94 + (YY - py) * -.34, (XX - px) * .34 + (YY - py) * .94)
    faixas = .5 + .5 * np.sin(np.hypot(((XX - px) * .94 - (YY - py) * .34), ((XX - px) * .34 + (YY - py) * .94) * 3.9) / 4.6)
    ca = cor('#ffe0b0') * (.45 + .55 * faixas[..., None])
    i = mistura(i, ca, anel(228, 322, False) * .85)
    i = luz(i, px, py, 260, '#ff9f7a', .35, 2)
    i = mistura(i, cp * (sh[..., None] ** 1.2) * 1.25, 1 - suave(d, pr - 1, pr + 1.5))
    i = mistura(i, ca, anel(228, 322, True) * .95)
    dl = np.hypot(XX - 250, YY - 170); i = mistura(i, cor('#d8f4ff') * np.clip(1.2 - np.hypot(XX - 235, YY - 158) / 48, .1, 1)[..., None], 1 - suave(dl, 33, 35))
    i = serra(i, 690, 190, 14, '#2a5a94', '#7fd0d6', '#a6f0e4', nev=.75, picos=[(130, 300, 170), (1050, 340, 200)], dir=-1)
    i = serra(i, 800, 120, 25, '#142c62', '#4a92b8', '#5fc4cc', nev=.5, dir=-1)
    # cidade em cúpulas
    b = np.ascontiguousarray((np.clip(i, 0, 1) * 255).astype(np.uint8)).copy()
    i = b.astype(np.float32) / 255
    t = []
    for x, w, h in [(520, 16, 250), (548, 26, 330), (584, 34, 420), (628, 22, 300), (660, 30, 360), (700, 14, 230), (480, 20, 170), (730, 24, 180)]:
        t.append([(x, 850), (x + w * .12, 850 - h * .8), (x + w * .5, 850 - h), (x + w * .88, 850 - h * .8), (x + w, 850)])
    i = pedra(i, mascara(t), '#14306a', '#c9f6ff', 5, -1, 5, None)
    r = R(6); j = []
    for x, w, h in [(520, 16, 250), (548, 26, 330), (584, 34, 420), (628, 22, 300), (660, 30, 360), (700, 14, 230), (480, 20, 170), (730, 24, 180)]:
        for y in np.arange(850 - h * .76, 830, 13):
            if r.random() < .6: j.append((x + w * r.uniform(.3, .7), y, w * .22, 5))
    i = janelas(i, j, '#8dfcff', .5, 12)
    for cx, cy, rr in [(610, 860, 190), (330, 880, 92), (890, 885, 104)]:
        dd = np.hypot(XX - cx, (YY - cy) * 1.15); dm = (1 - suave(dd, rr - 1, rr + 1)) * (YY < cy)
        i = mistura(i, '#7df0f2', dm * (.10 + .5 * suave(dd / rr, .72, 1)))
        i = mistura(i, '#eaffff', np.exp(-((dd - rr) / 2.2) ** 2) * (YY < cy) * .9)
        i = luz(i, cx, cy, rr * 1.2, '#4fe0e8', .3, 2)
    i = serra(i, 960, 90, 52, '#081230', '#2f5f98', None, freq=420, dir=-1)
    # exploradora
    a = [[(588, 962), (590, 926), (584, 900), (588, 884), (612, 884), (618, 900), (612, 926), (616, 962), (604, 962), (601, 934), (598, 962)]]
    i = pedra(i, mascara(a), '#33406e', '#f4f8ff', 3, -1, 3); i = mistura(i, '#ffb45e', (1 - suave(np.hypot(XX - 600, YY - 872), 13, 15)))
    # nave
    i = mistura(i, '#eaffff', mascara([[(300, 420), (372, 392), (410, 392), (392, 408), (340, 424)]])); i = mistura(i, cor('#8dfcff'), np.exp(-((YY - 424 - (300 - XX) * .32) / (2 + (300 - XX).clip(0) * .02)) ** 2) * ((XX < 304) & (XX > 60)) * (XX / 304) ** 2)
    return i


def fadas():
    i = degrade([(0, '#0d3a3a'), (.3, '#1f7a5e'), (.55, '#b9d977'), (.7, '#f4eb9f'), (1, '#0e3326')])
    i = luz(i, 600, 520, 330, '#fff6b0', .85, 1.5)
    r = R(2)
    for cam, (esc, cl, n, l0, l1, nev) in enumerate([('#5f9f68', '#cfe58c', 17, 14, 30, .55), ('#2a6b4f', '#8fc06a', 12, 26, 48, .35), ('#0f3b33', '#4b8a55', 7, 50, 84, .12)]):
        t = []
        for k in range(n):
            x = r.uniform(-20, W + 20)
            if cam > 0 and abs(x - 600) < 130 + cam * 90: x += np.sign(x - 600 or 1) * (170 + cam * 90)
            l = r.uniform(l0, l1); c = r.normal(0, 26)
            t.append([(x - l, 1000), (x - l * .55, 860), (x - l * .5 + c * .5, 500), (x - l * .42 + c, -10), (x + l * .42 + c, -10), (x + l * .5 + c * .5, 500), (x + l * .55, 860), (x + l, 1000)])
        m = mascara(t); i = pedra(i, m, esc, cl, 30 + cam, 1, 12)
        for k in range([5, 6, 6][cam]):
            x = r.uniform(0, W); i = folhagem(i, x, r.uniform(-20, 120 + abs(x - 600) * .28), 240, 110, 480, [esc, cl, '#e2f29a' if cam < 2 else cl], 60 + cam * 10 + k, (5, 15), (.2, .8))
        i = mistura(i, '#eaf3a8', suave(ruido(420, 260, cam + 3, 4), .35, .85) * nev * suave(YY, 200, 620))
    # raios de luz
    a = np.arctan2(XX - 760, YY + 160); ra = ruido(26, 900, 15, 3)[500]; ray = np.interp(a, np.linspace(-1.2, 1.2, W), ra)
    i = 1 - (1 - np.clip(i, 0, 1)) * (1 - (suave(ray, .52, .72) * (1 - suave(YY, 300, 900)) * .34)[..., None] * cor('#fff3a0'))
    # chão e trilha
    i = serra(i, 850, 40, 6, '#16452f', '#6fae52', None, freq=500)
    i = mistura(i, '#f0dc9a', mascara([[(590, 806), (626, 806), (660, 850), (580, 900), (690, 1000), (430, 1000), (500, 900), (600, 846)]]) * .8)
    # casinha torta
    i = pedra(i, mascara([[(520, 830), (510, 690), (700, 684), (696, 830)]]), '#7a5236', '#ffe2ad', 4, 1, 14)
    i = pedra(i, mascara([[(478, 706), (546, 560), (590, 500), (604, 440), (622, 506), (672, 566), (738, 700), (610, 676)]]), '#7a1f3c', '#ff8a6a', 8, 1, 12)
    for k in range(7):
        y = 545 + k * 24; i = mistura(i, '#5b142f', np.exp(-((YY - y - 5 * np.sin(XX / 9)) / 1.8) ** 2) * mascara([[(478, 706), (546, 560), (590, 500), (604, 440), (622, 506), (672, 566), (738, 700), (610, 676)]]) * .55)
    i = pedra(i, mascara([[(660, 600), (656, 510), (688, 508), (692, 640)]]), '#5a4a48', '#d8b89a', 3, 1, 5)
    i = janelas(i, [(552, 744, 36, 44), (606, 614, 28, 36)], '#ffd15c', .6); i = pedra(i, mascara([[(620, 830), (620, 764), (634, 742), (652, 736), (668, 744), (680, 766), (680, 830)]]), '#3b2317', '#a8683a', 5, 1, 6)
    for x, y in [(552, 744), (606, 614)]: i = mistura(i, '#5a3520', mascara([[(x - 1.6, y - 22), (x + 1.6, y - 22), (x + 1.6, y + 22), (x - 1.6, y + 22)], [(x - 18, y - 1.6), (x + 18, y - 1.6), (x + 18, y + 1.6), (x - 18, y + 1.6)]]))
    fum = np.exp(-((XX - 672 - 26 * np.sin((510 - YY) / 46)) / (9 + (510 - YY).clip(0) * .1)) ** 2) * (YY < 512) * suave(YY, 250, 420); i = mistura(i, '#f7f6dc', fum * .5)
    for k, (x, y, rx, ry) in enumerate([(180, 930, 260, 90), (1020, 930, 280, 100), (420, 850, 90, 40), (780, 850, 100, 40)]):
        i = folhagem(i, x, y, rx, ry, 900, ['#0b3327', '#1f6b41', '#63a84a', '#c6e36e'], 200 + k, (4, 13))
        i = folhagem(i, x, y - 10, rx, ry * .8, 70, ['#e24f86', '#ffa0b8', '#fff1c4'], 300 + k, (4, 8))
    r = R(3)
    for k in range(34):
        x, y, s = r.uniform(60, 1140), r.uniform(330, 960), r.uniform(1.5, 4)
        i = luz(i, x, y, s * 6, '#f8ff9a', .85, 1.4); i = luz(i, x, y, s, '#ffffff', 1, 3)
    return i


def aventura():
    i = degrade([(0, '#1b4a86'), (.3, '#3f9bc8'), (.52, '#ffe2a0'), (.6, '#ffc56a'), (1, '#0c3a5a')])
    i = nuvens(i, '#fff4d6', '#4a86b4', 23, 0, 590, sx=480, sy=170, sol=(780, 480), dens=.45)
    i = luz(i, 780, 500, 300, '#ffdf8c', .8, 1.4)
    i = serra(i, 610, 70, 31, '#5b7fa0', '#e0c49a', '#ffdca0', nev=.5, picos=[(190, 190, 190)])
    # mar com ondas
    m = np.clip(YY - 596, 0, 1)
    d = (YY - 596).clip(1) / 404
    c = cor('#e9c27c') * (1 - d[..., None]) ** 3 + cor('#157a94') * (1 - (1 - d[..., None]) ** 3) * (1 - d[..., None] * .55)
    i = mistura(i, c, m)
    for k in range(13):
        t = k / 12; y = 606 + t ** 1.7 * 380; amp = 3 + t * 34; lam = 60 + t * 300
        x = np.arange(W); r = R(50 + k)
        o = y + amp * (np.sin(x / lam * 2 + r.uniform(0, 6)) * .5 + np.sin(x / lam * 4.7 + r.uniform(0, 6)) * .25) + (ruido(80 + t * 60, 10, 70 + k, 4)[4] - .5) * amp * 1.6
        dd = YY - o[None]; f = np.clip(dd, 0, 1) * np.exp(-dd.clip(0) / (10 + t * 70))
        n = ruido(60 + t * 80, 10 + t * 16, 90 + k, 4)
        i = mistura(i, cor('#0b4a6c') * (1 - n[..., None]) + cor('#3fc0bc') * n[..., None], f * .85)
        i = mistura(i, '#fff6dc', np.exp(-((dd - 2) / (1.2 + t * 5)) ** 2) * suave(ruido(50 + t * 50, 12, 130 + k, 4), .42, .62) * .95)
        if k == 6:
            # galeão
            casco = [[(420, 690), (446, 730), (480, 768), (700, 772), (752, 726), (786, 640), (724, 650), (712, 688), (480, 694), (400, 668)]]
            i = pedra(i, mascara(casco), '#3a1c16', '#c87a42', 4, 1, 14, '#ffd68a')
            for yy in (706, 724, 742): i = mistura(i, '#24100e', np.exp(-((YY - yy) / 1.5) ** 2) * mascara(casco) * .7)
            i = janelas(i, [(742, 672, 9, 14), (760, 668, 9, 14), (738, 700, 8, 12)], '#ffd36a', .4, 12)
            mast = [[(x - 4, 700), (x - 2.500, a), (x + 2.500, a), (x + 4, 700)] for x, a in [(490, 330), (600, 250), (704, 350)]] + [[(420, 676), (330, 606), (334, 600), (440, 668)]]
            i = mistura(i, '#2e1712', mascara(mast))
            velas = []
            for x, a, w in [(490, 350, 62), (600, 272, 82), (704, 372, 54)]:
                h = (660 - a) / 3
                for q in range(3):
                    ww = w * (.6 + q * .22); y0 = a + q * h + 6; y1 = y0 + h - 12
                    velas.append([(x - ww, y0), (x + ww, y0), (x + ww + 13, (y0 + y1) / 2), (x + ww + 4, y1), (x + ww * .4, y1 - 11), (x - ww * .4, y1 - 11), (x - ww + 4, y1), (x - ww + 12, (y0 + y1) / 2)])
            velas.append([(474, 380), (345, 606), (462, 640)])
            i = pedra(i, mascara(velas), '#c98a5e', '#fffaf0', 6, 1, 9)
            i = mistura(i, '#b3202f', mascara([[(600, 250), (600, 222), (660, 230), (636, 240), (662, 252)], [(490, 330), (490, 308), (534, 315), (516, 322), (536, 332)], [(704, 350), (704, 328), (748, 335), (730, 342), (750, 352)]]))
            i = mistura(i, cor('#b3202f') * .9, np.exp(-((np.hypot(XX - 604, YY - 455) - 30) / 5) ** 2) * .85); i = mistura(i, '#b3202f', mascara([[(604, 412), (613, 446), (647, 455), (613, 464), (604, 498), (595, 464), (561, 455), (595, 446)]]) * .85)
    g = []; r = R(6)
    for _ in range(9):
        x, y, s = r.uniform(120, 1080), r.uniform(120, 420), r.uniform(10, 22)
        g.append([(x - s, y - s * .5), (x - s * .4, y - s * .35), (x, y), (x + s * .4, y - s * .35), (x + s, y - s * .5), (x + s * .4, y - s * .15), (x, y + s * .16), (x - s * .4, y - s * .15)])
    return mistura(i, '#fdfaf0', mascara(g))


def cyber():
    i = degrade([(0, '#12052e'), (.35, '#4a1070'), (.58, '#f0418c'), (.68, '#ff9a5c'), (1, '#0a0420')])
    i = nuvens(i, '#ff6aa8', '#33106a', 27, 0, 560, sx=600, sy=80, sol=(600, 600), dens=.5)
    s = 1 - suave(np.hypot(XX - 600, YY - 470), 148, 151)
    i = luz(i, 600, 470, 330, '#ff5c9a', .6, 1.6)
    i = mistura(i, cor('#ffe27a') * (1 - np.clip((YY - 320) / 300, 0, 1)[..., None]) + cor('#ff3f8e') * np.clip((YY - 320) / 300, 0, 1)[..., None], s)
    r = R(7)
    for cam, (e0, cl, yb, jc, l0, l1, hh) in enumerate([('#5a1a80', '#d0509c', 700, '#ffd0f0', 40, 74, 220), ('#2a0c56', '#8a3cc0', 740, '#6ff4ff', 60, 110, 290), ('#0f0630', '#4a2490', 800, '#ff86dc', 100, 170, 420)]):
        f = []; j = []; ant = []
        x = -30
        while x < W:
            w = r.uniform(l0, l1); c = abs(x + w / 2 - 600) / 600
            if cam == 2 and c < .36: x += w; continue
            h = hh * (.42 + c * 1.05) * r.uniform(.8, 1.2)
            f += [[(x, yb + 200), (x, yb - h), (x + w, yb - h), (x + w, yb + 200)], [(x + w * .2, yb - h + 2), (x + w * .2, yb - h - 24), (x + w * .7, yb - h - 24), (x + w * .7, yb - h + 2)]]
            ant.append([(x + w * .4, yb - h - 20), (x + w * .4, yb - h - 78), (x + w * .4 + 3, yb - h - 78), (x + w * .4 + 3, yb - h - 20)])
            for jy in np.arange(yb - h + 14, yb + 120, 15 + cam * 3):
                for jx in np.arange(x + 9, x + w - 6, 12 + cam * 3):
                    if r.random() < .4: j.append((jx, jy, 5 + cam, 7 + cam))
            x += w + r.uniform(0, 8)
        i = pedra(i, mascara(f + ant), e0, cl, 12 + cam, 1 if cam % 2 else -1, 7)
        i = janelas(i, j, jc, .22, 9)
        i = mistura(i, '#ff5aa6', suave(YY, 480, 720) * .28 * (ruido(400, 160, cam, 3)))
    for x, y, w, h, c in [(262, 430, 34, 190, '#2ff6ff'), (930, 380, 40, 230, '#ff3fae'), (396, 560, 26, 120, '#ffe14d'), (820, 590, 26, 110, '#5dffb4'), (120, 520, 110, 34, '#ff3fae'), (1050, 560, 100, 40, '#2ff6ff')]:
        q = mascara([[(x, y), (x + w, y), (x + w, y + h), (x, y + h)]]); i = luz(i, x + w / 2, y + h / 2, max(w, h) * .9, c, .5, 1.5)
        i = mistura(i, cor(c) * .22, q)
        rr = R(int(x)); g = []
        n = 5
        for k in range(n):
            for _ in range(4):
                if h > w: a, b = x + rr.uniform(4, w - 10), y + 8 + k * (h - 10) / n + rr.uniform(0, h / n - 12)
                else: a, b = x + 8 + k * (w - 10) / n + rr.uniform(0, w / n - 8), y + rr.uniform(5, h - 9)
                L, A = (rr.uniform(6, w * .5 if h > w else 14), 3.5) if rr.random() < .6 else (3.5, rr.uniform(6, 14))
                g.append([(a, b), (a + L, b), (a + L, b + A), (a, b + A)])
        i = mistura(i, cor(c) * .5 + .5, mascara(g) * q)
        i = mistura(i, c, np.clip(cv2.dilate(q, np.ones((5, 5))) - q, 0, 1))
    # avenida molhada
    i = agua(i, 806, '#14052e', .22, 9, 26, None)
    pis = np.exp(-((XX - 600) / (30 + (YY - 806).clip(0) * 1.2)) ** 2) * (YY > 806); i = mistura(i, '#ff8fb0', pis * suave(ruido(120, 8, 3, 3), .46, .66) * .6)
    # moto e pilota
    ox, oy = 600, 905
    p = [[(ox - 74, oy), (ox - 60, oy - 30), (ox - 16, oy - 44), (ox + 30, oy - 40), (ox + 66, oy - 20), (ox + 72, oy + 2), (ox + 30, oy + 8), (ox - 30, oy + 8)],
         [(ox - 28, oy - 40), (ox - 22, oy - 84), (ox - 2, oy - 98), (ox + 16, oy - 88), (ox + 46, oy - 56), (ox + 42, oy - 48), (ox + 10, oy - 66), (ox + 6, oy - 36)]]
    for cx in (ox - 58, ox + 62):
        d = np.hypot(XX - cx, YY - oy - 6); i = mistura(i, '#070214', 1 - suave(d, 27, 29)); i = mistura(i, '#2ff6ff', np.exp(-((d - 22) / 2.3) ** 2)); i = luz(i, cx, oy + 6, 46, '#2ff6ff', .4)
    i = pedra(i, mascara(p), '#0a0420', '#7a2fb0', 3, 1, 5, '#ff7ad0'); i = mistura(i, '#0a0420', 1 - suave(np.hypot(XX - ox - 8, YY - oy + 108), 14, 16)); i = mistura(i, '#2ff6ff', mascara([[(ox - 2, oy - 114), (ox + 22, oy - 112), (ox + 20, oy - 104), (ox - 1, oy - 105)]]))
    i = mistura(i, '#ff2f6a', np.exp(-((YY - oy + 18) / 2.4) ** 2) * ((XX < ox - 66) & (XX > 180)) * ((XX - 180) / 350).clip(0, 1) ** 2)
    return i


CENAS = dict(fantasia=fantasia, terror=terror, romance=romance, misterio=misterio, ficcao=ficcao, fadas=fadas, aventura=aventura, cyber=cyber)
# giro de cor das letras: cada nome usa a própria cena em cores opostas, para se destacar do fundo
LETRAS = dict(fantasia=(125, 0), terror=(-165, 0), romance=(100, 0), misterio=(-170, 0), ficcao=(170, 0), fadas=(-105, 0), aventura=(165, 0), cyber=(-150, 0))


def acabamento(img):
    """Mais contraste e cor, como verniz sobre a pintura."""
    img = np.clip(img, 0, 1); img = img * .55 + suave(img, 0, 1) * .45
    c = img.mean(2, keepdims=True)
    return np.clip(c + (img - c) * 1.22, 0, 1)


def letras(img, nome):
    h = cv2.cvtColor(img.astype(np.float32), cv2.COLOR_RGB2HSV)
    h[..., 0] = (h[..., 0] + LETRAS[nome][0]) % 360
    h[..., 1] = np.clip(h[..., 1] * 1.05 + .05, 0, .92)
    v = h[..., 2]; v = cv2.createCLAHE(3.0, (6, 6)).apply((np.clip(v, 0, 1) * 255).astype(np.uint8)).astype(np.float32) / 255
    h[..., 2] = np.clip(v * .8 + .13, 0, .9)
    c = np.clip(cv2.cvtColor(h, cv2.COLOR_HSV2RGB), 0, 1)
    return cv2.resize(c[380:740], (1000, 300), interpolation=cv2.INTER_AREA)


if __name__ == '__main__':
    pasta = sys.argv[1]
    for nome in sys.argv[2:] or CENAS:
        out = acabamento(pintar(CENAS[nome](), 3))
        sv = lambda f, a, q: cv2.imwrite(f'{pasta}/{f}.webp', (np.clip(a, 0, 1)[..., ::-1] * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
        sv(nome, out, 74); sv(nome + '-letras', letras(out, nome), 72)
        print(nome, flush=True)
