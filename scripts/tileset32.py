#!/usr/bin/env python3
"""Desenha o tileset 32x32 do Servos (public/img/tileset32/tileset.png) seguindo o guia de scripts/tileset32_guia.py.

- Chão, pisos e paredes: desenhados aqui, pixel a pixel, emendáveis (bordas, cantos e variações).
- Peças que existem nas artes de referência: recortadas na resolução natural da arte (sem reduzir),
  com paleta limpa e fundo transparente.
- O resto (cadeiras de 4 lados, mesas, festas, construções do bairro...): desenhado aqui no mesmo estilo.

Uso: python3 scripts/tileset32.py
"""
import colorsys
import json
import math
import os
import sys
from collections import deque
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tileset32_guia import PECAS, empacotar, T, COLS, AUTOTILE  # noqa: E402

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = os.path.join(RAIZ, 'arte', 'referencia')
ARTE = Image.open(os.path.join(REF, 'cidade-e-interiores.webp')).convert('RGB')
PAINEIS = Image.open(os.path.join(REF, 'paineis.jpg')).convert('RGB')

OUT = (43, 28, 20, 255)


def c(h, a=255):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def hashf(x, y, s=0):
    h = (x * 374761393 + y * 668265263 + s * 2147483647) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFFFFFF) / 4294967296


def ruido(x, y, periodo, celula, s=0):
    """Ruído suave periódico (emenda a cada `periodo` pixels)."""
    n = periodo // celula
    gx, gy = x / celula, y / celula
    x0, y0 = math.floor(gx), math.floor(gy)
    fx, fy = gx - x0, gy - y0
    sx, sy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    v = lambda i, j: hashf(i % n, j % n, s)
    a, b, cc, d = v(x0, y0), v(x0 + 1, y0), v(x0, y0 + 1), v(x0 + 1, y0 + 1)
    return a + (b - a) * sx + (cc - a) * sy + (a - b - cc + d) * sx * sy


BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def escolhe(lista, v):
    return lista[max(0, min(len(lista) - 1, int(v * len(lista))))]


def tom(cor, k):
    return tuple(max(0, min(255, int(v + k))) for v in cor[:3]) + (cor[3] if len(cor) > 3 else 255,)


class Tela:
    """Desenho de pixel art num Image RGBA."""
    def __init__(self, w, h):
        self.im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        self.px = self.im.load()
        self.w, self.h = w, h

    def p(self, x, y, cor):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h:
            if len(cor) == 4 and cor[3] < 255:
                b = self.px[x, y]
                a = cor[3] / 255
                if b[3] == 0:
                    self.px[x, y] = cor
                else:
                    self.px[x, y] = tuple(int(cor[i] * a + b[i] * (1 - a)) for i in range(3)) + (255,)
            else:
                self.px[x, y] = cor if len(cor) == 4 else cor + (255,)

    def r(self, x, y, w, h, cor):
        for j in range(int(y), int(y + h)):
            for i in range(int(x), int(x + w)):
                self.p(i, j, cor)

    def caixa(self, x, y, w, h, cor, contorno=OUT, luz=None, sombra=None):
        """Retângulo com contorno escuro, luz em cima/esquerda e sombra embaixo/direita."""
        self.r(x, y, w, h, contorno)
        self.r(x + 1, y + 1, w - 2, h - 2, cor)
        if luz:
            self.r(x + 1, y + 1, w - 2, 1, luz)
            self.r(x + 1, y + 1, 1, h - 2, luz)
        if sombra:
            self.r(x + 1, y + h - 2, w - 2, 1, sombra)
            self.r(x + w - 2, y + 1, 1, h - 2, sombra)

    def elipse(self, cx, cy, rx, ry, cor, borda=None):
        for j in range(int(cy - ry - 1), int(cy + ry + 2)):
            for i in range(int(cx - rx - 1), int(cx + rx + 2)):
                d = ((i - cx) / rx) ** 2 + ((j - cy) / ry) ** 2 if rx and ry else 9
                if d <= 1:
                    self.p(i, j, borda if borda and d > 1 - 2.2 / max(rx, ry) else cor)

    def sombra_chao(self, cx, cy, rx, ry, a=70):
        for j in range(int(cy - ry), int(cy + ry + 1)):
            for i in range(int(cx - rx), int(cx + rx + 1)):
                if ((i - cx) / rx) ** 2 + ((j - cy) / ry) ** 2 <= 1:
                    self.p(i, j, (20, 12, 6, a))

    def colar(self, im, x, y):
        self.im.alpha_composite(im, (int(x), int(y)))
        self.px = self.im.load()


# ============================================================ materiais emendáveis (período 32)
GRAMA = [c('#36641a'), c('#41721d'), c('#4c8122'), c('#5a9029'), c('#6aa031'), c('#7cb13a')]


def mat_grama(x, y):
    v = ruido(x, y, 32, 8, 1) * 0.5 + ruido(x + 3, y + 5, 32, 4, 2) * 0.32 + ruido(x, y, 32, 2, 3) * 0.18
    v += (BAYER[y & 3][x & 3] / 16 - 0.5) * 0.12
    cor = escolhe(GRAMA, v)
    h = hashf(x % 32, y % 32, 7)
    if h > 0.94:
        cor = tom(cor, 26)          # ponta de folha clara
    elif hashf(x % 32, (y - 1) % 32, 7) > 0.94:
        cor = tom(cor, -18)         # sombra embaixo dela
    return cor


def _tufos_grama():
    """Grama da arte: tufos de folhas sobrepostos com luz em cima e sombra embaixo (32x32, emenda nas bordas)."""
    base = Image.new('RGB', (32, 32), c('#3e6e1e')[:3])
    px = base.load()
    tons = [c('#2f5a17'), c('#3a6a1c'), c('#46781f'), c('#548a26'), c('#64992e'), c('#76ab38'), c('#8cc046')]
    for k in range(70):
        cx, cy = hashf(k, 1, 81) * 32, hashf(k, 2, 81) * 32
        r = 2.2 + hashf(k, 3, 81) * 2.6
        luz = hashf(k, 4, 81)
        for dy in range(-6, 7):
            for dx in range(-6, 7):
                d = math.hypot(dx, dy * 1.25)
                if d > r:
                    continue
                # dentro do tufo: mais claro em cima à esquerda, escuro na borda de baixo
                v = 0.52 + luz * 0.14 - (dy / r) * 0.2 - (dx / r) * 0.06 - (d / r) ** 3 * 0.18
                px[int(cx + dx) % 32, int(cy + dy) % 32] = escolhe(tons, max(0, min(0.999, v)))[:3]
    return base


TUFOS = None


def mat_grama_tufos(x, y):
    global TUFOS
    if TUFOS is None:
        TUFOS = _tufos_grama().load()
    return TUFOS[x % 32, y % 32] + (255,)


PEDRAS = [c('#a87450'), c('#af7a52'), c('#ba855e'), c('#c18c65'), c('#c8936c')]
REJUNTE = c('#7a4e30')


def mat_pedras(x, y):
    """Pedras arredondadas com volume (luz em cima à esquerda) e sombra nas juntas, como no calçamento da arte."""
    fila = (y // 8) % 4
    off = (fila % 2) * 4
    col = ((x + off) // 8) % 4
    lx, ly = (x + off) % 8 - 3.5, y % 8 - 3.5
    d = math.hypot(lx / 3.6, ly / 3.3)
    if d > 1:
        return REJUNTE if d > 1.12 else tom(REJUNTE, 18)
    base = escolhe(PEDRAS, hashf(col, fila, 11))
    k = -lx * 5 - ly * 7 - d ** 2 * 16 + (hashf(x % 32, y % 32, 12) - 0.5) * 8
    return tom(base, k)


def mat_pedras_antigo(x, y):
    fila = (y // 8) % 4
    off = (fila % 2) * 4
    col = ((x + off) // 8) % 4
    lx, ly = (x + off) % 8, y % 8
    if lx == 7 or ly == 7:
        return REJUNTE
    canto = (lx in (0, 6)) and (ly in (0, 6))
    if canto:
        return tom(REJUNTE, 14)
    base = escolhe(PEDRAS, hashf(col, fila, 11))
    if ly == 0 or lx == 0:
        return tom(base, 24)
    if ly == 6 or lx == 6:
        return tom(base, -22)
    if hashf(x % 32, y % 32, 12) > 0.9:
        return tom(base, -10)
    return base


AGUA = [c('#215f9c'), c('#2869ab'), c('#2c74b8'), c('#3586c9'), c('#4b9bd8')]


def mat_agua(x, y):
    v = ruido(x, y * 2, 32, 16, 21) * 0.6 + ruido(x, y, 32, 8, 22) * 0.4
    cor = escolhe(AGUA, v)
    if ruido(x * 2, y * 3, 32, 8, 23) > 0.8 and (x + y) % 2 == 0:
        cor = c('#7cc4ec')
    return cor


TERRA = [c('#6e4a2c'), c('#7a5434'), c('#8a6440'), c('#9c7349')]


def mat_terra(x, y):
    ly = y % 8
    if ly == 7:
        return c('#5a3a22')
    if ly == 0:
        return c('#a8805a')
    v = ruido(x, y, 32, 8, 31) + (BAYER[y & 3][x & 3] / 16 - 0.5) * 0.25
    return escolhe(TERRA, v * 0.9 + 0.1)


def mat_tapete_vermelho(x, y):
    a, b = (x + y) % 8, (x - y) % 8
    return c('#8c1c26') if a == 0 or b == 0 else c('#a8252f') if (x // 4 + y // 4) % 2 else c('#b02c36')


def mat_carpete(x, y):
    a, b = (x + y) % 16, (x - y) % 16
    if a == 0 or b == 0:
        return c('#4f7f86')
    if a == 8 and b == 8:
        return c('#9ccaca')
    return c('#5e9198') if ((x // 8) + (y // 8)) % 2 else c('#6599a0')


def mat_tapete_sala(x, y):
    a, b = (x + y) % 12, (x - y) % 12
    if a == 6 and b == 6:
        return c('#f0c27a')
    if a == 0 or b == 0:
        return c('#c96270')
    return c('#9a3444') if (x // 6 + y // 6) % 2 else c('#a33a4a')


def textura(mat, w=32, h=32, ox=0, oy=0):
    t = Tela(w, h)
    for y in range(h):
        for x in range(w):
            t.p(x, y, mat(x + ox, y + oy))
    return t


# ============================================================ autotiles
# cada célula: (cima, direita, baixo, esquerda) = lado que dá para fora; ou ('dentro', canto)
CELULAS = [
    [(1, 0, 0, 1), (1, 0, 0, 0), (1, 1, 0, 0), 'v1'],
    [(0, 0, 0, 1), (0, 0, 0, 0), (0, 1, 0, 0), 'v2'],
    [(0, 0, 1, 1), (0, 0, 1, 0), (0, 1, 1, 0), 'v3'],
    [('d', 'se'), ('d', 'sd'), ('d', 'ie'), ('d', 'id')],
]


def autotile(mat, fora=None, margem=7, jitter=2, contorno=c('#5a3a22'), faixa=None, detalhe=None, estilo='chao'):
    """Bloco 4x4 (128x128). mat(x,y): material de dentro; fora(x,y): o que fica de fora (None = transparente).
    faixa: (largura, cor, cor_linha) borda decorada por dentro (tapetes). estilo 'parede': borda vira contorno/face."""
    bloco = Tela(128, 128)
    for cj, linha in enumerate(CELULAS):
        for ci, cel in enumerate(linha):
            ox, oy = ci * 32, cj * 32
            var = 0
            if cel in ('v1', 'v2', 'v3'):
                var = int(cel[1])
                lados, canto = (0, 0, 0, 0), None
            elif cel[0] == 'd':
                lados, canto = (0, 0, 0, 0), cel[1]
            else:
                lados, canto = cel, None
            cima, dir_, baixo, esq = lados

            def m_lado(t, s):  # margem irregular ao longo de um lado (só depende da posição no lado: emenda)
                return margem + int(round((ruido(t, 0, 32, 8, s) - 0.5) * 2 * jitter))

            def dentro(x, y):
                if cima and y < m_lado(x, 41):
                    return False
                if baixo and 31 - y < m_lado(x, 42):
                    return False
                if esq and x < m_lado(y, 43):
                    return False
                if dir_ and 31 - x < m_lado(y, 44):
                    return False
                r = 5
                for (a, b, cx, cy) in ((cima, esq, 0, 0), (cima, dir_, 31, 0), (baixo, esq, 0, 31), (baixo, dir_, 31, 31)):
                    if a and b and margem > 0:
                        px_ = margem + r if cx == 0 else 31 - margem - r
                        py_ = margem + r if cy == 0 else 31 - margem - r
                        if (x < px_ if cx == 0 else x > px_) and (y < py_ if cy == 0 else y > py_):
                            if math.hypot(x - px_, y - py_) > r + 0.5:
                                return False
                if canto and margem > 0:
                    cx = 0 if canto[1] == 'e' else 31
                    cy = 0 if canto[0] == 's' else 31
                    if math.hypot(x - cx, y - cy) < margem + 1:
                        return False
                return True

            dmap = [[dentro(x, y) for x in range(32)] for y in range(32)]
            for y in range(32):
                for x in range(32):
                    X, Y = x, y
                    if dmap[y][x]:
                        cor = mat(X, Y)
                        viz_fora = any(not dmap[yy][xx] for xx, yy in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)) if 0 <= xx < 32 and 0 <= yy < 32)
                        if viz_fora and estilo == 'chao':
                            cor = contorno
                        elif faixa:
                            dist = min([y if cima else 99, 31 - y if baixo else 99, x if esq else 99, 31 - x if dir_ else 99] +
                                       ([math.hypot(x - (0 if canto[1] == 'e' else 31), y - (0 if canto[0] == 's' else 31)) - 1] if canto else []))
                            if dist < faixa[0]:
                                cor = faixa[2] if dist >= faixa[0] - 1 else faixa[1]
                        bloco.p(ox + x, oy + y, cor)
                    elif fora:
                        cor = fora(X, Y)
                        # sombrinha do lado de fora encostado na borda
                        if any(dmap[yy][xx] for xx, yy in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)) if 0 <= xx < 32 and 0 <= yy < 32):
                            cor = tom(cor, -22)
                        bloco.p(ox + x, oy + y, cor)
            if detalhe:
                detalhe(bloco, ox, oy, var, lados, canto, dmap)
    return bloco


def detalhe_pedras(t, ox, oy, var, lados, canto, dmap):
    if var == 1:  # tufo de grama entre as pedras
        for (x, y) in ((11, 15), (12, 14), (13, 15), (12, 15)):
            t.p(ox + x, oy + y, c('#5a9029'))
    elif var == 2:  # pedra rachada
        for i in range(4):
            t.p(ox + 18 + i, oy + 19 + (i % 2), REJUNTE)
    elif var == 3:  # folhinha caída
        t.p(ox + 8, oy + 22, c('#d8a040')); t.p(ox + 9, oy + 22, c('#c08030')); t.p(ox + 9, oy + 23, c('#a06020'))


def autotile_rio():
    """Rio com margens que têm profundidade: em cima, barranco de terra descendo até a água (com sombra na água);
    embaixo, espuma e beira molhada antes da grama; dos lados, barranco estreito. Emenda ao longo do rio."""
    bloco = Tela(128, 128)
    FACE = 11         # altura do barranco de cima
    for cj, linha in enumerate(CELULAS):
        for ci, cel in enumerate(linha):
            ox, oy = ci * 32, cj * 32
            var = int(cel[1]) if cel in ('v1', 'v2', 'v3') else 0
            lados = (0, 0, 0, 0) if isinstance(cel, str) or cel[0] == 'd' else cel
            canto = cel[1] if not isinstance(cel, str) and cel[0] == 'd' else None
            cima, dir_, baixo, esq = lados
            g = lambda x: 5 + int(round((ruido(x, 0, 32, 8, 41) - 0.5) * 4))      # onde acaba a grama (em cima)
            b = lambda x: 5 + int(round((ruido(x, 0, 32, 8, 42) - 0.5) * 4))      # onde começa a grama (embaixo)
            sl = lambda y: 4 + int(round((ruido(y, 0, 32, 8, 43) - 0.5) * 4))     # lados
            for y in range(32):
                for x in range(32):
                    cat, prof = 'agua', 99
                    # distâncias até a terra em cada lado (negativo = terra)
                    if cima:
                        d = y - g(x)
                        if d < 0: cat = 'grama'
                        elif d < FACE and cat != 'grama': cat, prof = 'face', d
                        elif cat == 'agua': prof = min(prof, d - FACE + 10)
                    if baixo and cat != 'grama':
                        d = (31 - y) - b(x)
                        if d < 0: cat = 'grama_beira'
                        elif d < 2: cat = 'molhado'
                        elif d < 4 and cat == 'agua': cat = 'espuma'
                    for (tem, d) in ((esq, x - sl(y)), (dir_, (31 - x) - sl(y))):
                        if tem and cat in ('agua', 'face', 'espuma'):
                            if d < 0: cat = 'grama'
                            elif d < 3 and cat == 'agua': cat, prof = 'face_lado', d
                            elif cat == 'agua': prof = min(prof, d - 3 + 12)
                    if canto and cat == 'agua':
                        cx = 0 if canto[1] == 'e' else 31
                        cy = 0 if canto[0] == 's' else 31
                        d = math.hypot(x - cx, y - cy) - 6
                        if d < 0: cat = 'grama' if canto[0] == 's' else 'grama_beira'
                        elif d < (FACE if canto[0] == 's' else 2): cat, prof = ('face', d) if canto[0] == 's' else ('molhado', 0)
                        elif canto[0] == 's': prof = min(prof, d - FACE + 10)
                    X, Y = ox + x, oy + y
                    if cat in ('grama', 'grama_beira'):
                        cor_ = mat_grama_tufos(x, y)
                        # beirada da grama: claro no topo da borda, escuro logo antes do barranco
                        if cat == 'grama' and cima and y == g(x) - 1:
                            cor_ = c('#2f5a17')
                        elif cat == 'grama' and cima and y == g(x) - 2:
                            cor_ = c('#8cc046')
                        if cat == 'grama_beira' and baixo and (31 - y) - b(x) == -1:
                            cor_ = c('#9cd052')
                    elif cat == 'face':
                        k = prof / FACE
                        cor_ = escolhe([c('#9a6a40'), c('#8a5a32'), c('#6e4626'), c('#5a3620'), c('#3a2414')], k)
                        if hashf(x, y, 51) > 0.86:
                            cor_ = c('#a8977a') if k < 0.6 else c('#7a6a54')            # pedrinhas no barranco
                        if prof >= FACE - 1:
                            cor_ = c('#24160c')                                         # linha molhada
                    elif cat == 'face_lado':
                        cor_ = [c('#7a4e2c'), c('#5a3620'), c('#2e1c10')][min(2, prof)]
                    elif cat == 'molhado':
                        cor_ = c('#4a3220') if (x + y) % 3 else c('#3a2616')
                    elif cat == 'espuma':
                        cor_ = c('#d8f0fb') if (x + int(ruido(x, 0, 32, 4, 44) * 3)) % 3 else c('#9ccfe8')
                    else:
                        cor_ = mat_agua(x, y)
                        if prof < 7:
                            cor_ = tom(cor_, -58 + prof * 8)                            # sombra do barranco na água
                    bloco.p(X, Y, cor_)
            detalhe_agua(bloco, ox, oy, var, lados, canto, None)
    return bloco


def detalhe_agua(t, ox, oy, var, lados, canto, dmap):
    if var in (1, 3):  # vitória-régia
        cx, cy = (12, 16) if var == 1 else (20, 12)
        t.elipse(ox + cx, oy + cy, 5, 3, c('#3f8f3a'), c('#2c6e2a'))
        t.p(ox + cx, oy + cy, c('#2c6e2a')); t.p(ox + cx - 2, oy + cy - 1, c('#5cb24e'))
        if var == 1:
            t.r(ox + cx + 1, oy + cy - 3, 3, 2, c('#f7b6d2')); t.p(ox + cx + 2, oy + cy - 3, c('#ffffff'))
    if var == 2:
        for i in range(5):
            t.p(ox + 8 + i, oy + 20, c('#b5e2f7'))
        t.p(ox + 10, oy + 19, c('#e4f5fd'))


def margem_rio(mat_agua_, fora_):
    """Água com barranco de terra entre a água e a grama."""
    def mat(x, y):
        return mat_agua_(x, y)
    return mat


def detalhe_grama(t, ox, oy, var):
    """Variações da grama: tufos, flores, trevos e pedrinhas (longe das bordas para emendar)."""
    h = lambda i, s: hashf(var, i, s)
    if var % 4 == 1:
        for i in range(3):
            x, y = 5 + int(h(i, 1) * 20), 6 + int(h(i, 2) * 20)
            t.p(ox + x, oy + y + 1, c('#2f5a17')); t.p(ox + x - 1, oy + y, c('#2f5a17')); t.p(ox + x + 1, oy + y, c('#2f5a17'))
            t.p(ox + x, oy + y, c('#8cc046')); t.p(ox + x - 1, oy + y - 1, c('#9cd052')); t.p(ox + x + 1, oy + y - 1, c('#9cd052'))
    if var % 4 == 2:
        cores = [c('#ffffff'), c('#f7d84a'), c('#f49ac1'), c('#b9a0f5')]
        for i in range(2 + int(h(9, 3) * 3)):
            x, y = 5 + int(h(i, 4) * 21), 5 + int(h(i, 5) * 21)
            cor = cores[int(h(i, 6) * 4)]
            t.p(ox + x - 1, oy + y, cor); t.p(ox + x + 1, oy + y, cor); t.p(ox + x, oy + y - 1, cor); t.p(ox + x, oy + y + 1, cor)
            t.p(ox + x, oy + y, c('#f3b33d'))
    if var % 4 == 3:
        for i in range(3):
            x, y = 6 + int(h(i, 7) * 19), 6 + int(h(i, 8) * 19)
            t.r(ox + x, oy + y, 2, 2, c('#9a8a70')); t.p(ox + x, oy + y, c('#c8b898')); t.p(ox + x + 1, oy + y + 1, c('#6a5a44'))
    if var in (4, 8, 12):
        for i in range(4):  # trevos
            x, y = 6 + int(h(i, 10) * 18), 6 + int(h(i, 11) * 18)
            t.p(ox + x, oy + y, c('#7cb13a')); t.p(ox + x + 1, oy + y, c('#6aa031')); t.p(ox + x, oy + y + 1, c('#6aa031'))


# ============================================================ pisos e paredes
def piso_pedra(var):
    t = Tela(32, 32)
    for y in range(32):
        for x in range(32):
            lx, ly = x % 16, y % 16
            base = escolhe([c('#d8c9a8'), c('#e0d2b4'), c('#d2c19e'), c('#ddcfb0')], hashf(x // 16 + var * 3, y // 16, 17))
            if lx == 15 or ly == 15:
                cor = c('#a8977a')
            elif lx == 0 or ly == 0:
                cor = tom(base, 14)
            elif lx == 14 or ly == 14:
                cor = tom(base, -12)
            else:
                cor = tom(base, int((ruido(x, y, 32, 4, 18 + var) - 0.5) * 10))
            t.p(x, y, cor)
    return t


def piso_marmore(var):
    t = Tela(32, 32)
    for y in range(32):
        for x in range(32):
            v = ruido(x + y * 0.6, y, 32, 8, 25 + var)
            cor = c('#f4efe5') if v < 0.62 else c('#fbf8f1')
            if 0.46 < v < 0.49:
                cor = c('#cfc5b1')
            if x % 32 == 31 or y % 32 == 31:
                cor = c('#ddd4c2')
            t.p(x, y, cor)
    return t


def piso_madeira(var, escura=False):
    t = Tela(32, 32)
    pal = [c('#8a5530'), c('#94603a'), c('#9c6640'), c('#875232')] if escura else [c('#c08b55'), c('#c6915b'), c('#cb9760'), c('#bb8650')]
    junta = c('#5a3620') if escura else c('#8f5f37')
    for y in range(32):
        for x in range(32):
            tab = y // 8
            emenda_x = int(hashf(tab, var, 3) * 24) + 4
            lx = (x - emenda_x) % 32
            ly = y % 8
            base = escolhe(pal, hashf(tab, (x - emenda_x) // 32 + var, 5))
            if ly == 7:
                cor = junta
            elif lx == 0:
                cor = tom(junta, 10)
            elif ly == 0:
                cor = tom(base, 18)
            else:
                g = ruido(x, y * 4, 32, 8, 6 + tab)
                cor = tom(base, -10) if g > 0.72 else base
            t.p(x, y, cor)
    if escura and var == 3:  # beirada da frente do palco
        t.r(0, 24, 32, 8, OUT); t.r(0, 24, 32, 4, c('#c48a52')); t.r(0, 24, 32, 1, c('#e0a868'))
    return t


def degrau(i):
    t = Tela(32, 32)
    for y in range(32):
        for x in range(32):
            if y < 2:
                cor = c('#faf3e2')
            elif y < 14:
                cor = c('#e2d5b6')
            elif y < 16:
                cor = c('#a8977a')
            elif y < 18:
                cor = c('#f3e9d2')
            elif y < 30:
                cor = c('#d8c9a8')
            else:
                cor = c('#9a8a6c')
            if (i == 0 and x < 2) or (i == 3 and x > 29):
                cor = c('#bba98a')
            t.p(x, y, cor)
    return t


def mat_parede_pedra(x, y):
    fila = y // 8
    off = (fila % 2) * 8
    lx, ly = (x + off) % 16, y % 8
    if ly == 7 or lx == 15:
        return c('#bba98a')
    base = escolhe([c('#e8dcc0'), c('#efe4ca'), c('#e2d5b6'), c('#f3e9d2')], hashf(((x + off) // 16) % 2, fila % 4, 13))
    return tom(base, 12) if ly == 0 else base


def mat_parede_tijolo(x, y):
    fila = y // 6
    off = (fila % 2) * 6
    lx, ly = (x + off) % 12, y % 6
    if ly == 5 or lx == 11:
        return c('#6e3a26')
    base = escolhe([c('#a9583a'), c('#b5603f'), c('#c06a46'), c('#9c5136')], hashf(((x + off) // 12) % 8, fila % 16, 4))
    return tom(base, 22) if ly == 0 else base


def mat_parede_reboco(x, y):
    if x % 32 < 4:
        return c('#4a2c18') if x % 32 == 0 else c('#7a4c2c') if x % 32 < 3 else c('#5a3620')
    if y % 32 in (14, 15):
        return c('#7a4c2c') if y % 32 == 14 else c('#5a3620')
    return c('#e6cfa2') if hashf(x // 2 % 16, y // 2 % 16, 4) > 0.9 else c('#f0dcb2')


def parede(mat, face):
    """Parede vista de cima: o topo é o material; onde dá para fora, contorno; embaixo, a face da parede."""
    bloco = Tela(128, 128)
    for cj, linha in enumerate(CELULAS):
        for ci, cel in enumerate(linha):
            ox, oy = ci * 32, cj * 32
            lados = (0, 0, 0, 0) if isinstance(cel, str) or cel[0] == 'd' else cel
            canto = cel[1] if not isinstance(cel, str) and cel[0] == 'd' else None
            cima, dir_, baixo, esq = lados
            for y in range(32):
                for x in range(32):
                    cor = mat(x, y)
                    if baixo and y >= 20:                     # face da parede (frente)
                        cor = face(x, y - 20)
                    if cima and y < 2 or esq and x < 2 or dir_ and x > 29:
                        cor = OUT if (cima and y == 0) or (esq and x == 0) or (dir_ and x == 31) else tom(cor, -40)
                    if baixo and y == 31:
                        cor = OUT
                    if canto:
                        cx = 0 if canto[1] == 'e' else 31
                        cy = 0 if canto[0] == 's' else 31
                        if abs(x - cx) < 2 and abs(y - cy) < 2:
                            cor = OUT
                    bloco.p(ox + x, oy + y, cor)
    return bloco


# ============================================================ peças da arte (resolução natural)
def eh_fundo(cor, manter_escuro=False):
    r, g, b = (v / 255 for v in cor[:3])
    h, s, v = colorsys.rgb_to_hsv(r, g, b)
    return (0.14 < h < 0.56 and s > 0.22) or (v < 0.16 and not manter_escuro)


def limpar_fundo(im, manter_escuro=False):
    im = im.convert('RGBA')
    w, h = im.size
    px = im.load()
    fila = deque([(x, 0) for x in range(w)] + [(0, y) for y in range(h)] + [(w - 1, y) for y in range(h)])
    visto = set()
    while fila:
        x, y = fila.popleft()
        if (x, y) in visto or not (0 <= x < w and 0 <= y < h):
            continue
        visto.add((x, y))
        if not eh_fundo(px[x, y], manter_escuro):
            continue
        px[x, y] = (0, 0, 0, 0)
        fila.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])
    # só o maior pedaço
    rot, pedacos = {}, []
    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 0 or (x, y) in rot:
                continue
            atual, fl = [], deque([(x, y)])
            rot[(x, y)] = len(pedacos)
            while fl:
                cx, cy = fl.popleft()
                atual.append((cx, cy))
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in rot and px[nx, ny][3]:
                            rot[(nx, ny)] = len(pedacos)
                            fl.append((nx, ny))
            pedacos.append(atual)
    if pedacos:
        maior = max(range(len(pedacos)), key=lambda i: len(pedacos[i]))
        for i, pts in enumerate(pedacos):
            if i != maior:
                for x, y in pts:
                    px[x, y] = (0, 0, 0, 0)
    return im


def limpar_por_borda(im, tol=46):
    """Tira o fundo liso (parede/piso da arte) ligado às bordas: cores parecidas com as da borda."""
    im = im.convert('RGBA')
    w, h = im.size
    px = im.load()
    borda = [px[x, 0] for x in range(w)] + [px[x, h - 1] for x in range(w)] + [px[0, y] for y in range(h)] + [px[w - 1, y] for y in range(h)]
    ref = [sorted(v[i] for v in borda)[len(borda) // 2] for i in range(3)]
    perto = lambda q: sum((q[i] - ref[i]) ** 2 for i in range(3)) ** 0.5 < tol
    fila = deque([(x, 0) for x in range(w)] + [(x, h - 1) for x in range(w)] + [(0, y) for y in range(h)] + [(w - 1, y) for y in range(h)])
    visto = set()
    while fila:
        x, y = fila.popleft()
        if (x, y) in visto or not (0 <= x < w and 0 <= y < h):
            continue
        visto.add((x, y))
        if not px[x, y][3] or not perto(px[x, y]):
            continue
        px[x, y] = (0, 0, 0, 0)
        fila.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])
    return im


def abrir(im, raio=2):
    """Tira galhos e fiapos finos presos no contorno (abertura morfológica da transparência)."""
    a = im.getchannel('A').point(lambda v: 255 if v > 0 else 0)
    tam = raio * 2 + 1
    aberto = a.filter(ImageFilter.MinFilter(tam)).filter(ImageFilter.MaxFilter(tam))
    im.putalpha(Image.composite(im.getchannel('A'), Image.new('L', im.size, 0), aberto))
    return im


def contorno(im, cor=OUT):
    """Silhueta limpa de sprite: fecha buracos, tira sobras soltas da borda e põe uma linha escura em volta."""
    a = im.getchannel('A').point(lambda v: 255 if v > 0 else 0)
    a = a.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))      # fecha buraquinhos
    a = a.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))      # tira fiapos de 1-2 px
    dentro = a
    fora = a.filter(ImageFilter.MaxFilter(3))
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    linha = Image.new('RGBA', im.size, cor)
    out.paste(linha, (0, 0), fora)                                                # linha de contorno (1 px para fora)
    # dentro: a cor original; onde o buraco foi fechado, a cor do vizinho (média borrada)
    cheio = im.copy()
    borrado = im.filter(ImageFilter.BoxBlur(2))
    px, pb, pa = cheio.load(), borrado.load(), im.getchannel('A').load()
    for y in range(im.height):
        for x in range(im.width):
            if not pa[x, y]:
                q = pb[x, y]
                px[x, y] = (q[0], q[1], q[2], 255) if q[3] else (*cor[:3], 255)
    out.paste(cheio, (0, 0), dentro)
    return out


def arte(caixa, w, h, fonte=ARTE, fundo=False, escuro=False, copa=False, cores=64, esticar=False, borda=False, fiapos=0):
    """Recorte da arte encaixado numa caixa w x h tiles (proporção mantida, apoiado embaixo)."""
    bruto = fonte.crop(caixa)
    W, H = w * T, h * T
    k = (W / bruto.width, H / bruto.height) if esticar else (min(W / bruto.width, H / bruto.height),) * 2
    nw, nh = max(1, round(bruto.width * k[0])), max(1, round(bruto.height * k[1]))
    im = bruto.resize((nw, nh), Image.LANCZOS)
    im = im.filter(ImageFilter.UnsharpMask(radius=1.0, percent=90, threshold=1))
    im = im.quantize(colors=max(cores, 128), method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
    if fundo:
        im = limpar_fundo(im, escuro)
    if borda:
        im = limpar_por_borda(im, borda if isinstance(borda, (int, float)) and borda is not True else 46)
    if fiapos:
        im = limpar_fundo(abrir(im, fiapos), escuro)  # abre e fica só com o pedaço principal
    if fundo or copa:
        im = contorno(im)
    if copa:
        m = Image.new('L', im.size, 0)
        d = ImageDraw.Draw(m)
        d.ellipse([nw * 0.11, nh * 0.04, nw * 0.89, nh * 0.72], fill=255)
        d.rectangle([nw * 0.40, nh * 0.55, nw * 0.60, nh * 0.97], fill=255)
        im.putalpha(Image.composite(im.getchannel('A'), Image.new('L', im.size, 0), m))
    t = Tela(W, H)
    t.colar(im, (W - nw) // 2, H - nh)
    return t


# ============================================================ objetos desenhados
MAD = [c('#4a2c18'), c('#6e4626'), c('#8a5a32'), c('#a8703f'), c('#c48a52'), c('#e0a868')]
OURO = [c('#8c6516'), c('#c8962e'), c('#e8c14d'), c('#fff0a8')]


def castical():
    t = Tela(32, 32)
    t.sombra_chao(16, 29, 9, 2)
    t.caixa(9, 24, 14, 5, OURO[1], luz=OURO[3], sombra=OURO[0])
    t.caixa(14, 10, 5, 15, OURO[2], luz=OURO[3], sombra=OURO[0])
    t.caixa(10, 9, 13, 3, OURO[2], luz=OURO[3])
    t.caixa(12, 2, 9, 8, c('#fbf6e6'), luz=c('#ffffff'), sombra=c('#e0d8c4'))
    t.r(16, 0, 1, 2, c('#ffb030'))
    return t


def sacrario():
    t = Tela(32, 32)
    t.elipse(16, 14, 15, 14, (255, 214, 120, 60))
    t.caixa(6, 3, 20, 26, OURO[1], luz=OURO[2], sombra=OURO[0])
    t.r(10, 0, 12, 4, OUT); t.r(11, 1, 10, 2, OURO[3])
    t.caixa(10, 8, 12, 15, OURO[3], sombra=OURO[1])
    t.r(15, 10, 2, 11, OURO[1]); t.r(12, 14, 8, 2, OURO[1])
    t.caixa(4, 27, 24, 5, OURO[1], luz=OURO[2], sombra=OURO[0])
    return t


def ambao():
    t = Tela(32, 32)
    t.sombra_chao(16, 30, 10, 2)
    t.caixa(9, 14, 14, 17, MAD[2], luz=MAD[3], sombra=MAD[1])
    t.r(15, 17, 2, 9, OURO[2]); t.r(12, 20, 8, 2, OURO[2])
    t.caixa(3, 6, 26, 10, MAD[3], luz=MAD[4], sombra=MAD[1])
    t.caixa(5, 1, 22, 9, c('#fbf6e6'), luz=c('#ffffff'))
    t.r(15, 2, 2, 7, c('#d9d0bd'))
    for i in range(3):
        t.r(7, 3 + i * 2, 6, 1, c('#9a8f7a')); t.r(19, 3 + i * 2, 6, 1, c('#9a8f7a'))
    t.r(20, 6, 2, 8, c('#b8323c'))
    return t


def cadeira_alta(lado):
    """Cadeira na escala dos personagens (32x64, desenho nos 48 de baixo): encosto alto de ripas, assento e pernas.
    'costas': vista de trás (o encosto fica na frente de quem senta); 'frente': o encosto fica atrás."""
    t = Tela(32, 64)
    t.sombra_chao(16, 61, 13, 2, 80)
    def ripa(x, y0, y1, larg, cor, luz):
        t.r(x, y0, larg, y1 - y0, cor); t.r(x, y0, 1, y1 - y0, luz)
    if lado == 'costas':
        for x in (5, 24):                                         # pernas de trás
            t.r(x, 44, 3, 18, MAD[1]); t.r(x, 44, 1, 18, MAD[2])
        t.r(4, 38, 24, 6, MAD[2]); t.r(4, 38, 24, 1, MAD[4])       # beirada do assento
        ripa(5, 28, 46, 3, MAD[2], MAD[3]); ripa(24, 28, 46, 3, MAD[2], MAD[3])   # montantes do encosto
        t.r(5, 28, 22, 4, MAD[3]); t.r(5, 28, 22, 1, MAD[5]); t.r(5, 31, 22, 1, MAD[1])   # travessa de cima
        for x in (10, 15, 20):                                    # ripas
            ripa(x, 32, 36, 2, MAD[2], MAD[4])
        t.r(5, 34, 22, 3, MAD[2]); t.r(5, 34, 22, 1, MAD[4])       # travessa de baixo
    else:
        ripa(5, 26, 40, 3, MAD[1], MAD[2]); ripa(24, 26, 40, 3, MAD[1], MAD[2])   # encosto atrás do assento
        t.r(5, 26, 22, 4, MAD[2]); t.r(5, 26, 22, 1, MAD[4])
        for x in (10, 15, 20):
            ripa(x, 30, 34, 2, MAD[1], MAD[3])
        t.r(3, 34, 26, 9, MAD[3]); t.r(3, 34, 26, 2, MAD[5]); t.r(3, 42, 26, 1, MAD[1])   # assento
        for x in (4, 25):                                         # pernas da frente
            t.r(x, 43, 3, 19, MAD[2]); t.r(x, 43, 1, 19, MAD[4])
    t.im = contorno_fino(t.im, OUT); t.px = t.im.load()
    return t


def cadeira_presidencial():
    t = Tela(32, 32)
    t.sombra_chao(16, 30, 12, 2)
    t.caixa(4, 0, 24, 18, MAD[1], luz=MAD[2])
    t.caixa(7, 3, 18, 13, c('#a8252f'), luz=c('#c84a54'), sombra=c('#7a1a22'))
    t.r(14, 0, 4, 3, OURO[2])
    t.caixa(2, 16, 28, 12, c('#b8323c'), luz=c('#d8606a'), sombra=c('#8a2028'))
    t.r(3, 27, 4, 5, OUT); t.r(25, 27, 4, 5, OUT)
    t.r(2, 16, 2, 10, OURO[1]); t.r(28, 16, 2, 10, OURO[1])
    return t


def cadeira(lado):
    t = Tela(32, 32)
    t.sombra_chao(16, 30, 10, 2)
    if lado in ('frente', 'costas'):
        if lado == 'costas':
            t.caixa(8, 14, 16, 12, MAD[3], luz=MAD[4], sombra=MAD[1])
            t.caixa(8, 2, 16, 14, MAD[2], luz=MAD[3], sombra=MAD[1])
            for i in range(3):
                t.r(11 + i * 4, 5, 2, 8, MAD[1])
        else:
            t.caixa(8, 2, 16, 10, MAD[2], luz=MAD[3], sombra=MAD[1])
            t.caixa(8, 12, 16, 12, MAD[3], luz=MAD[4], sombra=MAD[1])
        t.r(9, 24, 3, 7, OUT); t.r(20, 24, 3, 7, OUT)
    else:
        esq = lado == 'esquerda'
        t.caixa(6, 14, 20, 9, MAD[3], luz=MAD[4], sombra=MAD[1])
        t.caixa(20 if esq else 6, 2, 6, 21, MAD[2], luz=MAD[3], sombra=MAD[1])
        t.r(7, 23, 3, 8, OUT); t.r(22, 23, 3, 8, OUT)
    return t


def mesa3x3():
    t = Tela(96, 96)
    for cj in range(3):
        for ci in range(3):
            ox, oy = ci * 32, cj * 32
            for y in range(32):
                for x in range(32):
                    X, Y = ox + x, oy + y
                    cor = MAD[3] if (Y // 6) % 2 else tom(MAD[3], -8)
                    if (Y % 6) == 0:
                        cor = tom(MAD[3], 14)
                    t.p(X, Y, cor)
            if cj == 0:
                t.r(ox, oy, 32, 2, OUT); t.r(ox, oy + 2, 32, 2, MAD[5])
            if cj == 2:
                t.r(ox, oy + 20, 32, 8, MAD[1]); t.r(ox, oy + 20, 32, 2, MAD[2]); t.r(ox, oy + 28, 32, 2, OUT)
                t.r(ox, oy + 30, 32, 2, (20, 12, 6, 60))
                if ci == 0:
                    t.r(ox + 2, oy + 28, 4, 4, OUT)
                if ci == 2:
                    t.r(ox + 26, oy + 28, 4, 4, OUT)
            if ci == 0:
                t.r(ox, oy, 2, 30 if cj == 2 else 32, OUT)
            if ci == 2:
                t.r(ox + 30, oy, 2, 30 if cj == 2 else 32, OUT)
    return t


def mesa_toalha():
    t = Tela(64, 32)
    t.sombra_chao(32, 30, 28, 2)
    t.caixa(2, 4, 60, 22, MAD[3], luz=MAD[4], sombra=MAD[1])
    t.caixa(8, 2, 48, 22, c('#f6efe0'), luz=c('#ffffff'), sombra=c('#d8cdb4'))
    for x in range(10, 54, 4):
        t.r(x, 21, 2, 3, c('#c8404a'))
    t.r(29, 6, 6, 8, c('#a8703f')); t.elipse(32, 6, 5, 4, c('#e8476a'), c('#b8323c')); t.p(30, 4, c('#ff8aa6'))
    t.r(4, 26, 3, 6, OUT); t.r(57, 26, 3, 6, OUT)
    return t


def sofa():
    t = Tela(96, 32)
    for ci in range(3):
        ox = ci * 32
        t.r(ox, 30, 32, 2, (20, 12, 6, 60))
        t.r(ox, 4, 32, 14, OUT); t.r(ox, 5, 32, 12, c('#8c3a2c')); t.r(ox, 5, 32, 2, c('#b85a44'))
        t.r(ox, 15, 32, 14, OUT); t.r(ox, 16, 32, 12, c('#b85a44')); t.r(ox, 16, 32, 2, c('#d87a62'))
        for x in (10, 21):
            t.r(ox + x, 16, 1, 12, c('#8c3a2c'))
        if ci == 0:
            t.caixa(ox, 5, 7, 25, c('#9c4632'), luz=c('#c06a52'))
        if ci == 2:
            t.caixa(ox + 25, 5, 7, 25, c('#9c4632'), luz=c('#c06a52'))
    return t


def balcao():
    t = Tela(96, 32)
    t.r(0, 0, 96, 12, OUT); t.r(0, 1, 96, 10, c('#c9c4bc')); t.r(0, 1, 96, 2, c('#ece8e0'))
    t.r(0, 12, 96, 20, OUT); t.r(0, 12, 96, 18, MAD[2])
    for ci in range(3):
        ox = ci * 32
        t.caixa(ox + 2, 14, 13, 15, MAD[1], luz=MAD[3]); t.caixa(ox + 17, 14, 13, 15, MAD[1], luz=MAD[3])
        t.r(ox + 13, 20, 1, 4, OURO[2]); t.r(ox + 18, 20, 1, 4, OURO[2])
    t.caixa(40, 2, 18, 8, c('#7f8890'), luz=c('#a0a8b0')); t.r(44, 4, 10, 4, c('#5c666e'))
    t.r(48, -1, 2, 4, c('#a0a8b0'))
    return t


def oratorio():
    t = Tela(32, 64)
    t.sombra_chao(16, 62, 12, 2)
    t.caixa(4, 20, 24, 42, MAD[2], luz=MAD[3], sombra=MAD[1])
    for y in range(0, 22):
        hw = int(4 + y * 0.6)
        t.r(16 - hw, y, hw * 2, 1, OUT if y == 0 else MAD[2])
    t.r(15, 0, 2, 8, OURO[2]); t.r(12, 3, 8, 2, OURO[2])
    t.caixa(8, 14, 16, 26, c('#f3e9d2'), sombra=c('#d8c9a8'))
    t.r(13, 18, 6, 4, c('#f2d3b5')); t.r(11, 22, 10, 16, c('#3f6fb5')); t.r(14, 22, 4, 16, c('#f5f2ea'))
    t.caixa(10, 44, 12, 6, OURO[1], luz=OURO[3]); t.r(14, 38, 4, 7, c('#fbf6e6')); t.r(15, 35, 2, 3, c('#ffb030'))
    return t


def livro_intencoes():
    t = Tela(32, 32)
    t.sombra_chao(16, 30, 9, 2)
    t.caixa(12, 16, 8, 15, MAD[1], luz=MAD[2])
    t.caixa(3, 8, 26, 10, MAD[3], luz=MAD[4], sombra=MAD[1])
    t.caixa(5, 3, 22, 10, c('#fbf6e6'), luz=c('#ffffff'))
    t.r(15, 4, 2, 8, c('#d9d0bd'))
    for i in range(3):
        t.r(7, 5 + i * 2, 6, 1, c('#9a8f7a')); t.r(19, 5 + i * 2, 6, 1, c('#9a8f7a'))
    t.r(19, 10, 2, 8, c('#b8323c'))
    return t


def caixa_som():
    t = Tela(32, 32)
    t.sombra_chao(16, 30, 9, 2)
    t.caixa(8, 2, 16, 28, c('#2a2a30'), luz=c('#44444c'))
    t.elipse(16, 10, 4, 4, c('#16161a'), c('#55555e')); t.elipse(16, 21, 6, 6, c('#16161a'), c('#55555e'))
    return t


def placa_construcao():
    t = Tela(32, 32)
    t.r(15, 16, 3, 16, OUT); t.r(16, 16, 1, 16, MAD[3])
    t.caixa(4, 4, 24, 14, MAD[3], luz=MAD[4], sombra=MAD[1])
    t.r(15, 6, 3, 10, c('#3f6fb5')); t.r(11, 9, 11, 3, c('#3f6fb5'))
    return t


def palco_cortina():
    t = Tela(64, 96)
    for x in range(0, 44):
        dobra = (x // 6) % 2
        for y in range(0, 96 - (0 if x < 30 else (x - 30) * 2)):
            cor = c('#a3262a') if dobra else c('#c03036')
            if x % 6 == 5:
                cor = c('#7d1b1f')
            t.p(x, y, cor)
    t.r(0, 0, 64, 6, c('#7d1b1f')); t.r(0, 0, 64, 2, OURO[2])
    for x in range(0, 64, 8):
        t.r(x + 2, 6, 4, 3, OURO[1])
    t.r(30, 52, 12, 3, OURO[2])
    return t


def quadro_cortica():
    t = Tela(96, 32)
    t.caixa(1, 2, 94, 28, c('#c49058'), luz=MAD[4], sombra=MAD[1])
    for i in range(14):
        x, y = 6 + int(hashf(i, 1, 5) * 80), 5 + int(hashf(i, 2, 5) * 16)
        cor = [c('#fff6a8'), c('#a8e0ff'), c('#ffb3c1'), c('#b8f0b0')][i % 4]
        t.caixa(x, y, 9, 8, cor, contorno=tom(cor, -60))
        t.p(x + 4, y + 1, c('#c0392b'))
    return t


def mural():
    t = Tela(96, 32)
    t.caixa(1, 2, 94, 28, c('#f4ecd6'), contorno=MAD[1], luz=c('#fffaf0'))
    for i in range(6):
        t.r(8 + i * 3, 8 + (i % 3) * 6, 22, 1, c('#c9bfa5')); t.r(66, 8 + (i % 3) * 6, 22, 1, c('#c9bfa5'))
    cx, cy = 48, 16
    for y in range(-6, 8):
        for x in range(-9, 10):
            d1 = math.hypot(x + 4, y + 2) <= 4.5
            d2 = math.hypot(x - 4, y + 2) <= 4.5
            tri = y >= 0 and abs(x) <= 8 - y
            if d1 or d2 or tri:
                t.p(cx + x, cy + y, c('#d64545'))
    t.p(cx - 5, cy - 4, c('#ff8a8a'))
    return t


def lousa(lateral=False):
    if lateral:
        t = Tela(32, 64)
        t.caixa(4, 2, 24, 60, c('#2f5a3a'), contorno=MAD[1], luz=c('#3c6e48'))
        for (x, y) in ((12, 14), (14, 13), (16, 13), (18, 14), (18, 16), (16, 18), (15, 20), (15, 21), (15, 25)):
            t.r(x, y, 2, 2, c('#f2f2e8'))
        for y in (34, 40, 46):
            t.r(9, y, 14, 1, c('#d8e0d8'))
        t.r(6, 56, 20, 3, MAD[3])
        return t
    t = Tela(96, 32)
    t.caixa(1, 1, 94, 28, c('#2f5a3a'), contorno=MAD[1], luz=c('#3c6e48'))
    for (x, y) in ((44, 7), (46, 6), (48, 6), (50, 7), (50, 9), (48, 11), (47, 13), (47, 14), (47, 18)):
        t.r(x, y, 2, 2, c('#f2f2e8'))
    for y in (8, 14, 20):
        t.r(8, y, 24, 1, c('#d8e0d8')); t.r(64, y, 22, 1, c('#d8e0d8'))
    t.r(4, 26, 88, 3, MAD[3]); t.r(70, 25, 6, 2, c('#f2f2e8'))
    return t


def via_sacra():
    t = Tela(32, 32)
    t.caixa(6, 3, 20, 24, c('#f1e4c6'), contorno=MAD[1])
    t.r(7, 4, 18, 2, MAD[3])
    t.r(15, 8, 3, 15, MAD[1]); t.r(11, 12, 11, 3, MAD[1])
    return t


def porta(larg):
    t = Tela(larg * 32, 32)
    W = larg * 32
    t.r(0, 0, W, 32, OUT)
    for x in range(2, W - 2):
        for y in range(2, 32):
            tab = (x - 2) // 8
            cor = escolhe([MAD[2], MAD[3], tom(MAD[3], -8)], hashf(tab, larg, 4))
            if (x - 2) % 8 == 0:
                cor = MAD[1]
            t.p(x, y, cor)
    t.r(W // 2 - 1, 2, 2, 30, OUT)
    t.r(W // 2 - 6, 16, 3, 3, OURO[2]); t.r(W // 2 + 3, 16, 3, 3, OURO[2])
    return t


def tapete_saida():
    t = Tela(32, 32)
    t.caixa(2, 6, 28, 24, c('#a8252f'), luz=c('#c84a54'), sombra=c('#7a1a22'))
    for y in range(10, 26, 3):
        t.r(5, y, 22, 1, c('#8c1c26'))
    for y in range(0, 8):
        t.r(16 - (8 - y), 11 + y, (8 - y) * 2, 1, OURO[2]) if y > 3 else t.r(13, 8 + y, 6, 1, OURO[2])
    return t


def janela():
    t = Tela(32, 64)
    t.caixa(3, 6, 26, 40, c('#ffe39a'), contorno=OUT)
    for y in range(7, 45):
        for x in range(4, 28):
            t.p(x, y, c('#ffe8a8') if y < 24 else c('#f2b752'))
    t.r(15, 7, 2, 38, MAD[1]); t.r(4, 25, 24, 2, MAD[1])
    t.r(5, 8, 3, 10, (255, 255, 255, 120))
    t.caixa(1, 45, 30, 5, MAD[3], luz=MAD[4])
    for i in range(0, 28, 3):
        t.r(2 + i, 41, 3, 4, c('#3d8634')); t.p(3 + i, 41, [c('#e8476a'), c('#f4c430'), c('#ffffff'), c('#ff8aa6')][i // 3 % 4])
    return t


def vitral_lateral():
    t = Tela(32, 32)
    t.caixa(10, 1, 12, 30, c('#3f72d6'), contorno=OUT)
    cores = [c('#3f72d6'), c('#d9474a'), c('#f3c84a'), c('#46b06a'), c('#9b5bd3')]
    for y in range(2, 30):
        for x in range(11, 21):
            t.p(x, y, cores[((x - 11) // 3 + (y - 2) // 4) % 5])
    t.r(15, 2, 2, 28, c('#2b2436'))
    return t


def crucifixo_casa():
    t = Tela(32, 32)
    t.r(14, 3, 5, 26, OUT); t.r(15, 4, 3, 24, MAD[3])
    t.r(8, 9, 17, 5, OUT); t.r(9, 10, 15, 3, MAD[3])
    t.r(15, 10, 3, 9, c('#f2d3b5')); t.r(11, 11, 11, 1, c('#f2d3b5'))
    return t


def confessionario():
    t = Tela(32, 64)
    t.caixa(2, 0, 28, 64, MAD[1], luz=MAD[2])
    for y in range(4, 30):
        for x in range(5, 27):
            if y > 14 or math.hypot(x - 16, y - 14) < 11:
                t.p(x, y, MAD[2])
    t.r(15, 10, 3, 14, OURO[2]); t.r(10, 14, 13, 3, OURO[2])
    t.r(5, 32, 22, 30, c('#6a3a8a'))
    for x in range(7, 27, 4):
        t.r(x, 32, 2, 30, c('#4e2a6a'))
    t.r(5, 32, 22, 2, c('#8a5aaa'))
    return t


def pia_batismal():
    t = Tela(32, 32)
    t.sombra_chao(16, 30, 10, 2)
    t.caixa(12, 16, 8, 14, c('#d8c7a4'), luz=c('#f1e4c6'))
    t.elipse(16, 12, 14, 8, c('#e8dcc0'), OUT)
    t.elipse(16, 11, 11, 5, c('#2c74b8'))
    t.r(10, 9, 6, 1, c('#b5e2f7'))
    t.caixa(9, 26, 14, 5, c('#cdbb96'))
    return t


# ---------------------------------------------------------------- objetos que antes vinham da arte (agora desenhados, com fundo limpo)
PELE, PELE_S = c('#f2d3b5'), c('#d8a888')


def altar():
    t = Tela(160, 64)
    t.sombra_chao(80, 60, 74, 4)
    t.caixa(8, 22, 144, 38, c('#e8dcc0'), luz=c('#fff6e0'), sombra=c('#bba98a'))     # pedra do altar
    for x in range(20, 140, 24):
        t.caixa(x, 40, 16, 18, c('#d8c7a4'), luz=c('#f1e4c6'))
        t.r(x + 6, 44, 4, 10, OURO[1]); t.r(x + 4, 47, 8, 3, OURO[1])
    t.caixa(4, 14, 152, 14, c('#fbf8f1'), luz=c('#ffffff'), sombra=c('#e0d8c8'))     # toalha
    for x in range(6, 154, 6):
        t.r(x, 27, 3, 3, c('#fbf8f1')); t.p(x + 1, 29, c('#d8cdb4'))
    t.r(4, 24, 152, 2, OURO[2])
    for cx in (22, 138):                                                               # castiçais com vela
        t.caixa(cx - 5, 8, 10, 7, OURO[1], luz=OURO[3])
        t.caixa(cx - 3, -4 + 4, 6, 9, c('#fbf6e6'), luz=c('#ffffff'))
        t.r(cx - 1, 0, 2, 2, c('#ffb030'))
    t.caixa(72, 2, 16, 13, OURO[2], luz=OURO[3], sombra=OURO[0])                      # cálice e patena
    t.r(77, 4, 6, 4, OURO[1])
    t.elipse(100, 12, 7, 3, OURO[2], OURO[0]); t.elipse(100, 11, 4, 2, c('#fbf6e6'))
    t.r(52, 8, 14, 8, c('#b8323c')); t.r(52, 8, 14, 2, c('#d8606a')); t.r(58, 9, 2, 6, OURO[2])  # missal
    return t


def crucifixo_grande():
    t = Tela(32, 64)
    t.r(13, 2, 7, 60, OUT); t.r(14, 3, 5, 58, MAD[2]); t.r(14, 3, 2, 58, MAD[3])
    t.r(3, 14, 27, 7, OUT); t.r(4, 15, 25, 5, MAD[2]); t.r(4, 15, 25, 2, MAD[3])
    t.caixa(11, 5, 11, 7, c('#f4efe4'), contorno=MAD[0]); t.r(13, 8, 7, 1, c('#9a8f7a'))  # INRI
    t.r(14, 15, 5, 5, PELE); t.r(14, 13, 5, 3, c('#4a2e1a'))                            # cabeça e cabelo
    t.r(6, 16, 21, 2, PELE); t.r(6, 18, 21, 1, PELE_S)                                  # braços
    t.r(14, 20, 5, 14, PELE); t.r(17, 20, 2, 14, PELE_S)
    t.r(13, 30, 7, 5, c('#f4efe4'))                                                     # pano
    t.r(14, 35, 2, 12, PELE); t.r(17, 35, 2, 12, PELE_S)
    t.r(12, 13, 9, 1, OURO[2])                                                          # auréola
    return t


def imagem(santo=False):
    t = Tela(32, 64)
    t.sombra_chao(16, 61, 12, 2)
    t.caixa(6, 48, 20, 14, c('#e8dcc0'), luz=c('#fff6e0'), sombra=c('#bba98a'))       # pedestal
    t.r(4, 46, 24, 4, OUT); t.r(5, 46, 22, 3, c('#f1e4c6'))
    manto = c('#8a5a32') if santo else c('#3f6fb5')
    for y in range(14, 47):                                                             # manto (alarga para baixo)
        hw = 5 + (y - 14) // 4
        for x in range(16 - hw, 16 + hw):
            cor = manto if abs(x - 16) > 2 or santo else c('#f5f2ea')
            if abs(x - 16) >= hw - 1:
                cor = OUT
            elif (x - 16) == -(hw - 2):
                cor = tom(manto, 30)
            t.p(x, y, cor)
    if santo:
        t.r(14, 16, 5, 30, c('#c8a070'))                                                # túnica
        t.r(22, 10, 2, 34, MAD[1]); t.elipse(23, 9, 4, 4, c('#ffffff'), c('#d8d0c0'))   # cajado com lírios
    else:
        t.r(10, 14, 12, 4, manto)                                                       # véu
    t.caixa(12, 6, 9, 10, PELE, luz=c('#ffe8d0'))
    t.p(14, 10, OUT); t.p(18, 10, OUT)
    if santo:
        t.r(12, 13, 9, 4, c('#6a4a2a'))                                                 # barba
    else:
        t.r(11, 5, 11, 3, manto); t.r(11, 5, 2, 12, manto); t.r(20, 5, 2, 12, manto)
        t.r(14, 24, 4, 4, PELE)                                                         # mãos postas
    for i in range(-6, 7):                                                              # auréola
        t.p(16 + i, 2 + abs(i) // 3, OURO[2])
    return t


def vaso_flores():
    t = Tela(32, 32)
    t.sombra_chao(16, 30, 8, 2)
    t.caixa(10, 18, 12, 12, OURO[1], luz=OURO[3], sombra=OURO[0])
    t.r(8, 17, 16, 3, OUT); t.r(9, 17, 14, 2, OURO[2])
    for i in range(9):
        x, y = 6 + int(hashf(i, 1, 4) * 18), 3 + int(hashf(i, 2, 4) * 12)
        t.r(15, y + 3, 1, 17 - y, c('#3d7a32'))
        cor = [c('#ffffff'), c('#e8476a'), c('#fff0f0')][i % 3]
        t.elipse(x + 1, y + 1, 2, 2, cor, tom(cor, -50))
    return t


def estante(larg=3, alt=2):
    W, H = larg * 32, alt * 32
    t = Tela(W, H)
    t.caixa(0, 0, W, H, MAD[1], luz=MAD[2])
    livros = [c('#b8323c'), c('#2f6fb5'), c('#2f8f4e'), c('#e0a830'), c('#7d4bb5'), c('#d26a2a'), c('#efe6d0'), c('#3a8f8f')]
    prateleiras = 4 if alt >= 2 else 2
    ph = (H - 4) // prateleiras
    for s_ in range(prateleiras):
        y0 = 3 + s_ * ph
        t.r(3, y0, W - 6, ph - 3, c('#2b1a10'))
        x = 3
        while x < W - 4:
            w = 2 + int(hashf(x, s_ + larg, 2) * 3)
            hh = ph - 5 - int(hashf(x, s_, 4) * 4)
            cor = livros[int(hashf(x + s_, larg, 6) * len(livros))]
            t.r(x, y0 + ph - 3 - hh, min(w, W - 4 - x), hh, cor)
            t.r(x, y0 + ph - 3 - hh, 1, hh, tom(cor, 30))
            x += w + (1 if hashf(x, s_, 9) > 0.8 else 0)
        t.r(1, y0 + ph - 3, W - 2, 3, MAD[3]); t.r(1, y0 + ph - 3, W - 2, 1, MAD[4])
    return t


def planta(var=0):
    t = Tela(32, 32)
    t.sombra_chao(16, 30, 9, 2)
    t.caixa(9, 19, 14, 12, c('#b55d36'), luz=c('#d0774a'), sombra=c('#8c4426'))
    t.r(7, 18, 18, 4, OUT); t.r(8, 18, 16, 3, c('#e39a6c'))
    folhas = [(16, 2, 4, 15), (8, 7, 9, 5), (16, 7, 9, 5), (4, 11, 8, 4), (21, 11, 8, 4), (11, 4, 5, 9), (17, 4, 5, 9)] if var == 0 else              [(14, 3, 4, 15), (6, 8, 10, 3), (17, 8, 10, 3), (4, 13, 10, 3), (19, 13, 10, 3), (9, 5, 6, 3), (18, 5, 6, 3)]
    for (x, y, w, h) in folhas:
        t.caixa(x, y, w, h, c('#2f7a32'), contorno=c('#1f4f20'), luz=c('#5cb34c'))
    return t


def cama():
    t = Tela(64, 64)
    t.sombra_chao(32, 61, 30, 3)
    t.caixa(2, 2, 60, 58, MAD[2], luz=MAD[3], sombra=MAD[1])
    t.caixa(2, 0, 60, 12, MAD[1], luz=MAD[3])                                           # cabeceira
    t.caixa(6, 10, 52, 46, c('#f4efe4'), luz=c('#ffffff'))
    t.caixa(9, 12, 21, 11, c('#ffffff'), contorno=c('#c8c0b0'), sombra=c('#e0d8c8'))   # travesseiros
    t.caixa(34, 12, 21, 11, c('#ffffff'), contorno=c('#c8c0b0'), sombra=c('#e0d8c8'))
    for y in range(26, 56):                                                             # colcha xadrez
        for x in range(6, 58):
            q = ((x // 4) + (y // 4)) % 2
            t.p(x, y, c('#3f74c4') if q else c('#4f86d6'))
    t.r(6, 26, 52, 2, c('#6aa0e6')); t.r(6, 54, 52, 2, c('#2f5a9c'))
    t.r(4, 56, 4, 6, OUT); t.r(56, 56, 4, 6, OUT)
    return t


def fogao():
    t = Tela(32, 64)
    t.sombra_chao(16, 61, 13, 2)
    t.r(12, 0, 7, 26, OUT); t.r(13, 0, 5, 26, c('#4a4a52')); t.r(13, 0, 1, 26, c('#6a6a74'))  # chaminé
    t.caixa(2, 24, 28, 38, c('#3a3a42'), luz=c('#5c5f66'), sombra=c('#26262c'))
    t.r(2, 24, 28, 4, c('#7a7e86'))
    t.elipse(9, 26, 4, 2, c('#26262c')); t.elipse(22, 26, 4, 2, c('#26262c'))
    t.caixa(6, 34, 20, 14, c('#1a1a1e'))
    t.r(9, 40, 14, 6, c('#e8692c')); t.r(11, 38, 4, 4, c('#ffb030')); t.r(17, 39, 4, 3, c('#ffb030')); t.r(13, 41, 3, 3, c('#fff3b0'))
    t.caixa(6, 51, 20, 8, c('#2a2a30'), luz=c('#44444c')); t.r(14, 54, 4, 2, OURO[2])
    return t


def bandeirinhas_parede():
    t = Tela(64, 32)
    for x in range(64):
        y = 3 + int(5 * math.sin(x / 64 * math.pi))
        t.p(x, y, c('#5a3620'))
        if x % 8 == 2:
            cor = [c('#e8476a'), c('#f4c430'), c('#4b9bd8'), c('#3fae5a'), c('#a06ad6')][(x // 8) % 5]
            for j in range(9):
                t.r(x, y + 1 + j, max(1, 6 - j * 6 // 9), 1, cor)
        if x % 8 == 6:
            t.r(x, y + 1, 2, 2, c('#fff0a8')); t.p(x, y + 3, (255, 230, 150, 120))
    return t


def maria_praca():
    t = Tela(128, 96)
    t.elipse(64, 76, 60, 18, c('#2f6e2b'), OUT)                                         # canteiro
    t.elipse(64, 74, 54, 14, c('#3d8634'))
    for i in range(46):
        a = hashf(i, 1, 3) * math.pi * 2
        r = 30 + hashf(i, 2, 3) * 22
        x, y = 64 + math.cos(a) * r, 74 + math.sin(a) * r * 0.27
        cor = [c('#e8476a'), c('#ffffff'), c('#f4c430'), c('#ff8aa6'), c('#a06ad6')][i % 5]
        t.r(x - 1, y - 1, 3, 3, cor); t.p(x, y - 1, tom(cor, 30))
    t.caixa(48, 60, 32, 18, c('#e8dcc0'), luz=c('#fff6e0'), sombra=c('#bba98a'))     # pedestal
    t.caixa(44, 56, 40, 7, c('#f1e4c6'), luz=c('#fffaf0'), sombra=c('#cdbb96'))
    estatua_branca(t, 64, 3)
    return t


def estatua_branca(t, cx, topo):
    """Imagem de Nossa Senhora em pedra branca: véu, rosto, mãos postas, manto com dobras."""
    B, B2, B3, L = c('#f4f1ea'), c('#e2ddd0'), c('#c8c1b0'), c('#ffffff')
    CONT = c('#7a746a')
    for y in range(topo + 12, topo + 54):                                               # manto: ombros e queda até a base
        k = (y - topo - 12) / 42
        hw = int(9 + k * 7)
        for x in range(cx - hw, cx + hw + 1):
            dx = x - cx
            cor = B
            if abs(dx) >= hw:
                cor = CONT
            elif dx <= -hw + 2:
                cor = L
            elif dx >= hw - 3:
                cor = B3
            elif (dx + 40 + int(y * 0.15)) % 7 == 0 and y > topo + 26:
                cor = B2                                                                 # dobras do manto
            t.p(x, y, cor)
    for y in range(topo + 18, topo + 52):                                               # túnica de baixo (faixa do meio)
        for x in range(cx - 3, cx + 4):
            t.p(x, y, B2 if x == cx + 3 else L if x == cx - 3 else B)
    t.r(cx - 6, topo + 30, 13, 2, c('#9cc0e8'))                                         # faixa azul clarinha
    for y in range(topo, topo + 16):                                                    # véu em volta da cabeça
        hw = 6 + min(4, (y - topo) // 2)
        for x in range(cx - hw, cx + hw + 1):
            t.p(x, y, CONT if abs(x - cx) >= hw or y == topo else (L if x < cx - hw + 3 else B2 if x > cx + hw - 3 else B))
    t.caixa(cx - 4, topo + 4, 9, 9, c('#f8f4ec'), contorno=c('#b8b0a0'), luz=L)       # rosto
    t.p(cx - 2, topo + 8, c('#8a8478')); t.p(cx + 2, topo + 8, c('#8a8478'))
    for (x, y) in ((cx - 1, topo + 21), (cx, topo + 20), (cx + 1, topo + 21)):          # mãos postas
        t.r(x - 1, y, 3, 5, L)
    t.r(cx - 2, topo + 25, 5, 1, B3)
    for i in range(-9, 10):                                                             # auréola dourada
        t.p(cx + i, topo - 3 + abs(i) // 3, OURO[2])
        t.p(cx + i, topo - 2 + abs(i) // 3, OURO[1])


def verde_da_rosa(tela):
    """Repinta a copa da cerejeira da arte de verde (mantém luz, sombra e o tronco)."""
    VERDES = [c('#1e4a22'), c('#2c6a2c'), c('#3d8634'), c('#55a443'), c('#7cc25a'), c('#a0d870')]
    for y in range(tela.h):
        for x in range(tela.w):
            px = tela.px[x, y]
            if not px[3]:
                continue
            h, l, s_ = colorsys.rgb_to_hls(px[0] / 255, px[1] / 255, px[2] / 255)
            if s_ > 0.12 and (h > 0.75 or h < 0.03) and l > 0.04:
                tela.px[x, y] = escolhe(VERDES, min(0.999, max(0, (l - 0.1) / 0.8)))
    return tela


def banco_igreja():
    """Banco comprido da nave: ponta esquerda, meio (repete), ponta direita."""
    t = Tela(96, 32)
    for ci in range(3):
        ox = ci * 32
        t.r(ox, 2, 32, 9, OUT); t.r(ox, 3, 32, 7, MAD[1]); t.r(ox, 3, 32, 2, MAD[3])   # encosto
        t.r(ox, 6, 32, 1, MAD[0])
        t.r(ox, 12, 32, 13, OUT); t.r(ox, 13, 32, 11, MAD[2]); t.r(ox, 13, 32, 2, MAD[4])  # assento
        t.r(ox, 19, 32, 1, MAD[1])
        t.r(ox, 25, 32, 3, MAD[0]); t.r(ox, 28, 32, 3, (20, 12, 6, 70))
        for x in (6, 18):
            t.p(ox + x, 15, MAD[3])
        if ci == 0:
            t.caixa(ox, 1, 6, 28, MAD[1], luz=MAD[3])
        if ci == 2:
            t.caixa(ox + 26, 1, 6, 28, MAD[1], luz=MAD[3])
    return t


def banco_igreja_alto(ci):
    """Banco da nave visto de trás, na escala dos personagens (32x64, desenho nos 40 de baixo): o encosto de
    tábuas fica na frente de quem senta; nas pontas, a lateral recortada mais alta. ci: 0 esquerda, 1 meio, 2 direita."""
    t = Tela(32, 64)
    t.r(0, 60, 32, 3, (20, 12, 6, 70))                                  # sombra no chão
    t.r(0, 35, 32, 3, MAD[2]); t.r(0, 35, 32, 1, MAD[4])                  # beirada do assento (lá atrás)
    for y in range(38, 51):                                             # encosto de tábuas
        for x in range(32):
            cor_ = MAD[3] if y < 40 else MAD[2] if (y - 40) % 4 else MAD[1]
            if y == 38:
                cor_ = MAD[5]
            t.p(x, y, cor_)
    t.r(0, 49, 32, 2, MAD[1])
    for x in (7, 24):                                                   # pés
        t.r(x, 51, 3, 10, MAD[1]); t.r(x, 51, 1, 10, MAD[2])
    if ci in (0, 2):                                                    # lateral da ponta, mais alta e arredondada
        x0 = 0 if ci == 0 else 25
        t.r(x0, 33, 7, 29, MAD[1]); t.r(x0 + (0 if ci == 0 else 6), 33, 1, 29, MAD[3])
        t.r(x0 + 1, 31, 5, 2, MAD[2]); t.r(x0 + 2, 30, 3, 1, MAD[3])
        t.r(x0 + 2, 39, 3, 9, MAD[2])                                  # almofada entalhada
    t.im = contorno_fino(t.im, OUT); t.px = t.im.load()
    return t


def poste():
    t = Tela(32, 64)
    t.sombra_chao(16, 62, 8, 2)
    t.caixa(10, 56, 12, 7, c('#2a2a33'), luz=c('#4a4a5a'))
    t.caixa(14, 22, 5, 36, c('#2a2a33'), luz=c('#55556a'))
    t.r(12, 30, 9, 2, c('#2a2a33'))
    t.elipse(16, 12, 15, 13, (255, 214, 120, 40))                                       # brilho
    t.r(9, 20, 15, 3, OUT); t.r(10, 20, 13, 2, c('#3a3a46'))
    t.caixa(10, 6, 13, 15, c('#ffe39a'), contorno=OUT)
    t.r(11, 7, 5, 6, c('#fff8dc')); t.r(16, 7, 1, 13, OUT); t.r(11, 13, 11, 1, OUT)
    for y in range(0, 6):
        t.r(16 - (y + 2), y + 1, (y + 2) * 2 + 1, 1, OUT if y in (0, 5) else c('#3a3a46'))
    t.r(15, 0, 3, 2, OUT)
    return t


# ---------------------------------------------------------------- praça
def moita(var):
    t = Tela(32, 32)
    t.sombra_chao(16, 28, 13, 3)
    t.elipse(16, 18, 14, 10, c('#2f6e2b'), OUT)
    t.elipse(14, 16, 10, 7, c('#3d8634'))
    t.elipse(11, 13, 5, 4, c('#5cb24e'))
    if var == 2:
        for i in range(7):
            t.r(6 + int(hashf(i, 3, 1) * 20), 10 + int(hashf(i, 4, 1) * 14), 2, 2, [c('#e8476a'), c('#ffffff'), c('#f4c430')][i % 3])
    return t


def banco_praca():
    t = Tela(64, 32)
    t.sombra_chao(32, 29, 30, 3)
    t.caixa(2, 4, 60, 9, MAD[2], luz=MAD[4], sombra=MAD[1])
    t.r(4, 8, 56, 1, MAD[1])
    t.caixa(2, 14, 60, 10, MAD[3], luz=MAD[5], sombra=MAD[1])
    t.r(4, 19, 56, 1, MAD[2])
    for x in (4, 54):
        t.r(x, 4, 6, 26, OUT); t.r(x + 1, 5, 4, 24, c('#2a2a33')); t.r(x + 1, 5, 1, 24, c('#55556a'))
    return t


def cerca():
    t = Tela(128, 32)
    clara, sombra = c('#f1e4c6'), c('#b59f78')
    for ci in range(4):
        ox = ci * 32
        if ci < 3:
            x0 = 0 if ci > 0 else 6
            x1 = 32 if ci < 2 else 26
            t.r(ox + x0, 10, x1 - x0, 4, OUT); t.r(ox + x0, 11, x1 - x0, 2, clara)
            t.r(ox + x0, 20, x1 - x0, 4, OUT); t.r(ox + x0, 21, x1 - x0, 2, clara)
            postes = (6, 26) if ci != 1 else (14,)
            if ci == 0:
                postes = (6, 22)
            if ci == 2:
                postes = (10, 26)
        else:
            postes = (14,)
        for px_ in postes:
            t.r(ox + px_ - 3, 4, 7, 26, OUT); t.r(ox + px_ - 2, 5, 5, 24, clara); t.r(ox + px_ + 1, 5, 1, 24, sombra)
            t.r(ox + px_ - 2, 4, 5, 1, c('#fff6e0'))
            t.r(ox + px_ - 3, 30, 7, 2, (20, 12, 6, 70))
    return t


def placa_lote():
    t = Tela(32, 32)
    t.r(15, 16, 3, 16, OUT); t.r(16, 16, 1, 16, MAD[3])
    t.caixa(4, 3, 24, 15, MAD[3], luz=MAD[4], sombra=MAD[1])
    t.r(15, 5, 3, 11, c('#3fae5a')); t.r(11, 9, 11, 3, c('#3fae5a'))
    return t


def cadeado():
    t = Tela(32, 32)
    t.r(10, 4, 12, 3, OUT); t.r(10, 4, 3, 10, OUT); t.r(19, 4, 3, 10, OUT)
    t.r(11, 5, 1, 8, c('#9e9686')); t.r(20, 5, 1, 8, c('#9e9686'))
    t.caixa(7, 12, 18, 16, c('#c9a46a'), luz=c('#e8c46b'), sombra=c('#8c6a3c'))
    t.r(15, 17, 3, 6, OUT)
    return t


def flor_canteiro(var):
    t = Tela(32, 32)
    cores = [(c('#e8476a'), c('#ff8aa6')), (c('#f4c430'), c('#ffe27a')), (c('#ffffff'), c('#fff7e0')), (c('#a06ad6'), c('#c9a3f2'))][var]
    for x in range(32):
        for y in range(32):
            t.p(x, y, mat_grama(x, y))
    for i in range(6):
        x, y = 4 + int(hashf(i, var, 1) * 22), 6 + int(hashf(i, var, 2) * 20)
        t.r(x, y + 2, 5, 4, c('#2f6e2b')); t.r(x + 1, y + 1, 3, 2, c('#3d8634'))
        t.p(x + 1, y, cores[0][:3] + (255,)); t.p(x + 3, y + 1, cores[0][:3] + (255,)); t.p(x + 2, y - 1, cores[1][:3] + (255,)); t.p(x, y + 2, cores[0][:3] + (255,))
    return t


def cerca_viva(var):
    t = Tela(32, 32)
    for x in range(32):
        top = 6 + int(ruido(x + var * 32, 0, 128, 8, 51) * 6)
        for y in range(top, 30):
            v = ruido(x + var * 32, y, 128, 8, 52)
            cor = c('#2c5a1f') if v < 0.4 else c('#3a6e26') if v < 0.7 else c('#4f8c31')
            if y == top:
                cor = c('#5aa03a')
            t.p(x, y, cor)
        t.p(x, 30, (20, 12, 6, 90)); t.p(x, 31, (20, 12, 6, 50))
    return t


def ponte(lado):
    t = Tela(32, 32)
    for y in range(32):
        for x in range(32):
            tab = y // 8
            cor = escolhe(MAD[2:5], hashf(tab, 0, 3))
            if y % 8 == 7:
                cor = MAD[0]
            elif y % 8 == 0:
                cor = MAD[5]
            t.p(x, y, cor)
    for y in range(3, 32, 8):
        t.p(4, y, OUT); t.p(27, y, OUT)
    if lado == 0:
        t.r(0, 0, 8, 32, OUT); t.r(1, 0, 6, 32, MAD[1]); t.r(2, 0, 2, 32, MAD[3])
        for y in (0, 16):
            t.r(0, y, 8, 6, OUT); t.r(1, y + 1, 6, 4, MAD[2])
    if lado == 2:
        t.r(24, 0, 8, 32, OUT); t.r(25, 0, 6, 32, MAD[1]); t.r(26, 0, 2, 32, MAD[3])
        for y in (0, 16):
            t.r(24, y, 8, 6, OUT); t.r(25, y + 1, 6, 4, MAD[2])
    return t


# ---------------------------------------------------------------- festas
def presepio_estabulo():
    t = Tela(96, 64)
    t.sombra_chao(48, 60, 44, 4)
    t.caixa(8, 22, 80, 40, c('#6e4a2c'), luz=c('#8a5a32'))
    for x in range(12, 84, 8):
        t.r(x, 24, 1, 36, c('#5a3a22'))
    for y in range(0, 26):
        hw = int(8 + y * 1.7)
        for x in range(48 - hw, 48 + hw):
            t.p(x, y, OUT if y == 0 or abs(x - 48) >= hw - 1 else (c('#d8b060') if (x + y) % 5 else c('#b8902e')))
    t.r(4, 24, 88, 4, OUT); t.r(5, 25, 86, 2, c('#d8b060'))
    t.r(16, 34, 64, 26, c('#3a2414'))
    for i in range(30):
        t.p(18 + int(hashf(i, 1, 2) * 60), 52 + int(hashf(i, 2, 2) * 8), c('#e8c46b'))
    t.r(46, 0, 4, 6, OURO[2]); t.elipse(48, 2, 5, 5, (255, 240, 160, 90))
    return t


def figura(tipo):
    t = Tela(32, 32)
    t.sombra_chao(16, 30, 9, 2)
    if tipo in ('maria', 'jose', 'pastor', 'rei1', 'rei2', 'rei3'):
        manto = {'maria': c('#3f6fb5'), 'jose': c('#8a5a32'), 'pastor': c('#9a8a6a'), 'rei1': c('#a8252f'), 'rei2': c('#6a3a8a'), 'rei3': c('#2f7a4a')}[tipo]
        t.caixa(9, 12, 14, 18, manto, luz=tom(manto, 30), sombra=tom(manto, -30))
        t.caixa(11, 4, 10, 10, c('#f2d3b5'), luz=c('#ffe8d0'))
        if tipo == 'maria':
            t.r(10, 3, 12, 4, c('#3f6fb5')); t.r(10, 3, 2, 10, c('#3f6fb5')); t.r(20, 3, 2, 10, c('#3f6fb5'))
        elif tipo.startswith('rei'):
            t.r(11, 1, 10, 4, OURO[2]); t.p(12, 0, OURO[3]); t.p(16, 0, OURO[3]); t.p(20, 0, OURO[3])
            t.caixa(18, 18, 7, 6, OURO[1], luz=OURO[3])
        else:
            t.r(11, 3, 10, 3, c('#4a2e1a'))
        if tipo == 'pastor':
            t.r(24, 6, 2, 24, MAD[2]); t.r(22, 5, 4, 2, MAD[2])
        t.p(14, 8, OUT); t.p(18, 8, OUT)
    elif tipo == 'menino':
        t.caixa(4, 16, 24, 12, c('#a8803a'), luz=c('#d8b060'))
        for x in range(6, 26, 2):
            t.p(x, 15, c('#e8c46b'))
        t.caixa(10, 12, 12, 7, c('#fbf6e6'), luz=c('#ffffff'))
        t.r(11, 11, 5, 5, c('#f2d3b5'))
        t.elipse(13, 11, 6, 4, (255, 240, 160, 80))
    elif tipo in ('boi', 'burro'):
        cor = c('#8a6a4a') if tipo == 'boi' else c('#8a8a92')
        t.caixa(4, 14, 22, 12, cor, luz=tom(cor, 26))
        t.caixa(20, 8, 10, 10, cor, luz=tom(cor, 26))
        t.r(6, 25, 3, 5, OUT); t.r(20, 25, 3, 5, OUT)
        t.p(26, 11, OUT)
        if tipo == 'boi':
            t.r(20, 6, 2, 3, c('#e8dcc0')); t.r(28, 6, 2, 3, c('#e8dcc0'))
        else:
            t.r(21, 4, 2, 5, cor); t.r(25, 4, 2, 5, cor)
    return t


def arvore_natal():
    t = Tela(64, 96)
    t.sombra_chao(32, 92, 22, 3)
    t.caixa(27, 80, 10, 14, c('#6e4626'), luz=c('#8a5a32'))
    for camada, (topo, base, hw) in enumerate(((10, 38, 14), (26, 58, 21), (44, 82, 28))):
        for y in range(topo, base):
            w = int(hw * (y - topo) / (base - topo)) + 3
            for x in range(32 - w, 32 + w):
                v = ruido(x, y, 32, 4, 60 + camada)
                cor = c('#1f5a2a') if v < 0.4 else c('#2a6e34') if v < 0.75 else c('#3a8a44')
                if abs(x - 32) >= w - 1 or y == base - 1:
                    cor = c('#123a1a')
                t.p(x, y, cor)
    for i in range(18):
        y = 18 + int(hashf(i, 1, 7) * 62)
        lim = 4 + int((y - 10) * 0.33)
        x = 32 + int((hashf(i, 2, 7) - 0.5) * 2 * lim)
        cor = [c('#e8476a'), OURO[2], c('#4b9bd8'), c('#ffffff')][i % 4]
        t.r(x, y, 3, 3, cor); t.p(x, y, (255, 255, 255, 200))
    for y in range(0, 12):
        w = 5 - abs(y - 5)
        if w > 0:
            t.r(32 - w, y, w * 2, 1, OURO[2])
    t.p(32, 4, OURO[3])
    return t


def luzes_natal():
    t = Tela(64, 32)
    for x in range(64):
        y = 6 + int(4 * math.sin(x / 64 * math.pi * 2) ** 2)
        t.p(x, y, c('#2a2a2a'))
        if x % 8 == 4:
            cor = [c('#e8476a'), OURO[2], c('#4b9bd8'), c('#3fae5a')][(x // 8) % 4]
            t.r(x - 1, y + 1, 3, 4, cor); t.p(x, y + 1, (255, 255, 255, 200))
    return t


def coroa_advento():
    t = Tela(32, 32)
    t.elipse(16, 22, 14, 7, c('#2a6e34'), c('#1f5a2a'))
    t.elipse(16, 21, 8, 3, (0, 0, 0, 0))
    for i, (x, cor) in enumerate(((7, c('#6a3a8a')), (13, c('#6a3a8a')), (19, c('#e88aaa')), (25, c('#6a3a8a')))):
        t.caixa(x - 2, 8 + (i % 2) * 2, 5, 14, cor, luz=tom(cor, 30))
    for i in range(8):
        t.p(4 + i * 3, 24 + (i % 2), c('#c0392b'))
    return t


def cirio():
    t = Tela(32, 64)
    t.caixa(10, 54, 12, 8, OURO[1], luz=OURO[3])
    t.caixa(11, 10, 10, 46, c('#fbf6e6'), luz=c('#ffffff'), sombra=c('#e0d8c4'))
    t.r(15, 22, 2, 14, c('#c0392b')); t.r(12, 26, 8, 2, c('#c0392b'))
    t.r(13, 40, 6, 2, OURO[2])
    t.r(15, 4, 2, 6, c('#ffb030')); t.r(15, 6, 2, 3, c('#fff3b0'))
    return t


def veu_roxo():
    t = Tela(32, 32)
    for y in range(2, 30):
        w = 6 + int(y * 0.3)
        for x in range(16 - w, 16 + w):
            t.p(x, y, c('#6a3a8a') if (x // 3) % 2 else c('#7e4aa0'))
    t.r(10, 2, 12, 2, c('#4e2a6a'))
    return t


def flores_maria():
    t = Tela(32, 32)
    for i in range(10):
        x, y = 3 + int(hashf(i, 1, 9) * 24), 14 + int(hashf(i, 2, 9) * 14)
        t.r(x, y + 2, 3, 4, c('#3d8634'))
        cor = [c('#ffffff'), c('#ff8aa6'), c('#e8476a'), c('#f4c430')][i % 4]
        t.r(x - 1, y, 5, 3, cor); t.p(x + 1, y + 1, c('#f3b33d'))
    return t


def bandeirinhas():
    t = Tela(64, 32)
    for x in range(64):
        y = 4 + int(3 * math.sin(x / 64 * math.pi))
        t.p(x, y, c('#5a3620'))
        if x % 8 == 1:
            cor = [c('#e8476a'), c('#f4c430'), c('#4b9bd8'), c('#3fae5a'), c('#ff8a3d')][(x // 8) % 5]
            for j in range(8):
                t.r(x, y + 1 + j, 6 - j * 6 // 8, 1, cor)
    return t


def barraca(cor):
    t = Tela(96, 96)
    t.sombra_chao(48, 92, 44, 3)
    for x in (8, 84):
        t.r(x, 30, 5, 62, OUT); t.r(x + 1, 30, 3, 62, MAD[3])
    t.caixa(4, 56, 88, 34, MAD[2], luz=MAD[4], sombra=MAD[1])
    t.r(6, 60, 84, 2, MAD[1])
    for y in range(8, 34):
        for x in range(2, 94):
            t.p(x, y, cor if ((x - 2) // 12) % 2 else c('#f4efe4'))
    for x in range(2, 94, 12):
        for j in range(6):
            t.r(x + j, 34 + j, 12 - j * 2, 1, cor if ((x - 2) // 12) % 2 else c('#f4efe4'))
    t.r(2, 8, 92, 2, OUT)
    t.caixa(30, 40, 36, 14, c('#f4efe4'), contorno=MAD[1])
    return t


def flor_jardim(var):
    t = Tela(32, 32)
    cor = [c('#e8476a'), c('#f4c430'), c('#ffffff'), c('#b48cf0')][var]
    t.r(15, 14, 2, 16, c('#3d7a32')); t.r(10, 20, 5, 3, c('#4c9a3e')); t.r(17, 18, 5, 3, c('#4c9a3e'))
    t.elipse(16, 10, 7, 7, cor, tom(cor, -50))
    t.elipse(16, 10, 3, 3, c('#f6c23a'))
    return t


# ---------------------------------------------------------------- construções do bairro (128x160)
def chao_lote(t, caminho=True):
    # o gramado do lote é desenhado pelo jogo (a mesma grama do mapa); aqui só o caminho de pedra até a porta
    if caminho:
        for y in range(140, 160):
            for x in range(t.w // 2 - 14, t.w // 2 + 14):
                t.p(x, y, mat_pedras(x, y))


def casa_base(nome_caixa, recolor=None):
    caixas = {'azul': (995, 278, 1135, 412), 'preto': (1180, 278, 1320, 412), 'branco': (1365, 278, 1505, 412)}
    return arte(caixas[nome_caixa], 4, 4, fundo=True, escuro=(nome_caixa == 'preto'), fiapos=2)


def recolorir(t, faixa, cor_nova):
    h0, h1 = faixa
    r, g, b = (v / 255 for v in cor_nova[:3])
    hn, ln, sn = colorsys.rgb_to_hls(r, g, b)
    for y in range(t.h):
        for x in range(t.w):
            px = t.px[x, y]
            if not px[3]:
                continue
            h, l, s = colorsys.rgb_to_hls(px[0] / 255, px[1] / 255, px[2] / 255)
            if s < 0.18 or not (h0 <= h <= h1) or l > 0.6:
                continue
            nr, ng, nb = colorsys.hls_to_rgb(hn, l, min(1, sn * 0.9 + s * 0.1))
            t.px[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255), px[3])
    return t


def placa_icone(t, cx, y, icone):
    t.caixa(cx - 18, y, 36, 22, MAD[3], luz=MAD[4], sombra=MAD[1])
    t.r(cx - 12, y - 6, 2, 7, OUT); t.r(cx + 10, y - 6, 2, 7, OUT)
    icone(t, cx, y + 11)


def ic_pao(t, cx, cy):
    t.elipse(cx, cy, 10, 5, c('#d08a3c'), c('#8a5420'))
    for dx in (-5, 0, 5):
        t.r(cx + dx, cy - 3, 1, 5, c('#a0602a'))
    t.r(cx - 6, cy - 4, 8, 1, c('#f0c070'))


def ic_livro(t, cx, cy):
    t.caixa(cx - 11, cy - 7, 22, 14, c('#f4efe4'), contorno=c('#3f6fb5'))
    t.r(cx, cy - 7, 1, 14, MAD[2])
    for i in range(3):
        t.r(cx - 8, cy - 3 + i * 3, 6, 1, c('#9a8f7a')); t.r(cx + 3, cy - 3 + i * 3, 6, 1, c('#9a8f7a'))


def ic_coracao(t, cx, cy):
    for y in range(-6, 8):
        for x in range(-10, 11):
            if math.hypot(x + 4.5, y + 2) <= 5 or math.hypot(x - 4.5, y + 2) <= 5 or (y >= 0 and abs(x) <= 9 - y * 1.2):
                t.p(cx + x, cy + y, c('#d64545'))
    t.p(cx - 6, cy - 4, c('#ff8a8a'))


def ic_cruz_verde(t, cx, cy):
    t.r(cx - 3, cy - 8, 7, 17, c('#3fae5a')); t.r(cx - 8, cy - 3, 17, 7, c('#3fae5a'))


def predio(tipo):
    """Construção do bairro em 176x160 (5,5 x 5 tiles), na mesma escala dos prédios da praça."""
    r = predio_base(tipo)
    if r is None or r.h != 160 or r.w == LB:
        return r
    largo = Tela(LB, 160)
    chao_lote(largo, caminho=False)
    largo.colar(r.im, (LB - r.w) // 2, 0)
    return largo


def predio_base(tipo):
    placa = lambda icone: (lambda t, cx, y: placa_icone(t, cx, y - 14, icone))
    if tipo.startswith('casa_telhado'):
        return casa_desenhada({'vermelho': 'vermelho', 'azul': 'azul', 'preto': 'preto', 'branco': 'branco'}[tipo.split('_')[-1]])
    if tipo == 'padaria':
        return casa_desenhada('vermelho', letreiro=placa(ic_pao), toldo=True)
    if tipo == 'acolhida':
        return casa_desenhada('verde', letreiro=placa(ic_coracao))
    if tipo == 'saude':
        return casa_desenhada('turquesa', letreiro=placa(ic_cruz_verde))
    if tipo == 'catequese':
        return casa_desenhada('azul', letreiro=placa(ic_livro), chamine=False)
    if tipo == 'biblioteca':
        return casa_desenhada('roxo', letreiro=placa(ic_livro), janelas=4, chamine=False)
    if tipo in ('capela', 'santuario', 'torre_sino'):
        t = Tela(LB, 160)
    else:
        t = Tela(128, 160)
    if tipo in ('capela', 'santuario'):
        chao_lote(t)
        ig = igreja_desenhada(W=LB - 4, H=156, torre=False, parede=104) if tipo == 'capela' else \
            igreja_desenhada(W=LB - 4, H=156, ouro=True, parede=104, telha=[c('#5a2a2a'), c('#7a3434'), c('#9a3a2a'), c('#b84a3a'), c('#cc6448')])
        t.sombra_chao(t.w // 2, 156, t.w // 2 - 6, 4)
        t.colar(ig.im, (t.w - ig.w) // 2, 158 - ig.h)
        return t
    if tipo == 'torre_sino':
        chao_lote(t)
        t.sombra_chao(64, 156, 34, 4)
        tx = (LB - 60) // 2
        torre_desenhada(t, tx, 60, 6, 156)
        t.caixa(tx + 12, 112, 36, 44, MAD[2], luz=MAD[3]); t.r(tx + 29, 114, 2, 42, MAD[0]); t.r(tx + 34, 134, 3, 3, OURO[2])
        t.im = contorno(t.im); t.px = t.im.load()
        return t
    if tipo == 'horta_comunitaria':
        chao_lote(t, caminho=False)
        h = horta_desenhada(120, 64)
        t.colar(h.im, 4, 160 - h.h - 8)
        cer = cerca()
        for i in range(4):
            t.colar(cer.im.crop((32, 0, 64, 32)), i * 32, 62)
        t.r(100, 30, 4, 46, MAD[1]); t.r(88, 44, 28, 4, MAD[1]); t.elipse(102, 30, 8, 8, c('#e8c46b'), OUT)
        t.r(92, 20, 20, 5, MAD[2]); t.caixa(92, 48, 20, 20, c('#3f6fb5')); t.p(99, 28, OUT); t.p(105, 28, OUT)
        return t
    if tipo == 'jardim_maria':
        chao_lote(t, caminho=False)
        for y in range(80, 160):
            for x in range(56, 72):
                t.p(x, y, mat_pedras(x, y))
        for (cx, cy) in ((28, 100), (100, 100), (28, 136), (100, 136)):
            t.elipse(cx, cy, 22, 12, c('#2f6e2b'), OUT); t.elipse(cx - 2, cy - 2, 18, 8, c('#3d8634'))
            for i in range(16):
                t.r(cx - 16 + int(hashf(i, cx, 1) * 32), cy - 8 + int(hashf(i, cy, 2) * 14), 3, 3, [c('#e8476a'), c('#ffffff'), c('#f4c430'), c('#ff8aa6'), c('#a06ad6')][i % 5])
        t.caixa(50, 104, 28, 12, c('#d8c7a4'), luz=c('#f1e4c6'))
        t.colar(imagem().im, 48, 44)
        return t
    if tipo == 'fonte':
        chao_lote(t, caminho=False)
        for y in range(86, 160):
            for x in range(6, 122):
                if ((x - 64) / 58) ** 2 + ((y - 124) / 36) ** 2 <= 1:
                    t.p(x, y, mat_pedras(x, y))
        t.elipse(64, 124, 48, 22, c('#bba98a'), OUT); t.elipse(64, 122, 42, 18, c('#d8c7a4'))
        for y in range(108, 138):
            for x in range(26, 102):
                if ((x - 64) / 36) ** 2 + ((y - 122) / 14) ** 2 <= 1:
                    t.p(x, y, mat_agua(x, y))
        t.caixa(58, 76, 12, 46, c('#e8dcc0'), luz=c('#fff6e0'), sombra=c('#bba98a'))
        t.elipse(64, 78, 20, 6, c('#bba98a'), OUT); t.elipse(64, 77, 16, 4, c('#4b9bd8'))
        for (x0, h) in ((63, 18), (54, 12), (73, 12)):
            t.r(x0, 76 - h, 2, h, c('#b5e2f7'))
        t.r(62, 56, 4, 2, c('#ffffff'))
        return t
    if tipo == 'poco':
        chao_lote(t, caminho=False)
        t.elipse(64, 128, 30, 15, c('#8f7b5f'), OUT); t.elipse(64, 126, 26, 12, c('#cdbb96'))
        for a in range(20):
            x = 64 + math.cos(a / 20 * math.pi * 2) * 24
            y = 126 + math.sin(a / 20 * math.pi * 2) * 10
            t.caixa(x - 3, y - 2, 7, 5, c('#e8dcc0') if a % 2 else c('#bba98a'))
        t.elipse(64, 124, 17, 6, c('#1a2a3a'))
        for x in (34, 88):
            t.caixa(x, 66, 7, 60, MAD[2], luz=MAD[3])
        for y in range(46, 72):
            w = 90 - (72 - y) * 3
            t.r(64 - w // 2, y, w, 1, c('#7e3424') if y % 6 == 0 else c('#d77a5c') if y < 52 else c('#b9543a'))
        t.r(18, 70, 92, 4, OUT)
        t.r(38, 80, 52, 4, MAD[1]); t.r(60, 84, 8, 18, MAD[2]); t.caixa(57, 100, 14, 10, c('#7a7a8a'), luz=c('#a0a0b0'))
        return t
    if tipo == 'coreto':
        chao_lote(t, caminho=False)
        t.elipse(64, 132, 58, 20, c('#8f7b5f'), OUT); t.elipse(64, 128, 54, 16, c('#e8dcc0')); t.elipse(64, 128, 44, 12, c('#d8c7a4'))
        for x in (16, 40, 86, 110):
            t.caixa(x, 80, 6, 50, c('#fff6e0'), sombra=c('#d8c9a8'))
        for x in range(12, 118, 6):
            t.r(x, 108, 2, 16, c('#fff6e0'))
        t.r(12, 106, 106, 3, c('#f1e4c6')); t.r(12, 109, 106, 1, OUT)
        for y in range(36, 84):
            half = min(64, 6 + (y - 36) * 1.4)
            for x in range(int(-half), int(half)):
                ly, lx = y % 6, (x + 80 + (y // 6 % 2) * 3) % 8
                t.p(64 + x, y, c('#7e3424') if ly == 5 else c('#9c4630') if lx == 0 else c('#d06a4c') if x < 0 else c('#b9543a'))
        t.r(0, 82, 128, 3, OUT); t.r(62, 22, 4, 14, OURO[2]); t.r(58, 26, 12, 3, OURO[2])
        return t
    if tipo == 'campinho':
        for y in range(64, 160):
            for x in range(0, 128):
                t.p(x, y, c('#5fa03e') if ((y - 64) // 10) % 2 else c('#6cb049'))
        for (x, y, w, h) in ((6, 68, 116, 2), (6, 152, 116, 2), (6, 68, 2, 86), (120, 68, 2, 86), (63, 68, 2, 86)):
            t.r(x, y, w, h, c('#ffffff'))
        for a in range(80):
            ang = a / 80 * math.pi * 2
            t.p(64 + round(math.cos(ang) * 14), 111 + round(math.sin(ang) * 12), c('#ffffff'))
        for x in (4, 114):
            t.caixa(x, 96, 10, 30, c('#f4f4f4'))
        t.elipse(44, 120, 4, 4, c('#ffffff'), OUT)
        return t
    if tipo == 'lago_pesca':
        chao_lote(t, caminho=False)
        for y in range(70, 156):
            for x in range(4, 124):
                d = ((x - 64) / 58) ** 2 + ((y - 114) / 40) ** 2
                if d <= 1:
                    t.p(x, y, mat_agua(x, y) if d < 0.86 else c('#6e5236') if d < 0.95 else OUT)
        t.caixa(80, 96, 34, 12, MAD[3], luz=MAD[4]); t.r(84, 108, 4, 10, MAD[1]); t.r(106, 108, 4, 10, MAD[1])
        for (cx, cy) in ((40, 104), (54, 132)):
            t.elipse(cx, cy, 7, 4, c('#3f8f3a'), c('#2c6e2a'))
        return t
    if tipo == 'roda_gigante_base':
        chao_lote(t, caminho=False)
        t.caixa(30, 140, 68, 14, c('#bba98a'), luz=c('#e8dcc0'))
        for (x0, x1) in ((40, 62), (88, 66)):
            for i in range(80):
                y = 140 - i
                x = x0 + (x1 - x0) * i / 80
                t.r(x, y, 4, 1, c('#e8e8f0') if i % 10 else OUT)
        return t
    if tipo == 'roda_gigante_aro':
        t2 = Tela(128, 128)
        for a in range(720):
            ang = a / 720 * math.pi * 2
            for r_, cor in ((56, c('#e8e8f0')), (55, c('#b0b0c0'))):
                t2.p(64 + math.cos(ang) * r_, 64 + math.sin(ang) * r_, cor)
        for k in range(8):
            ang = k / 8 * math.pi * 2
            for i in range(56):
                t2.p(64 + math.cos(ang) * i, 64 + math.sin(ang) * i, c('#c8c8d4'))
        t2.elipse(64, 64, 6, 6, c('#7a7a8a'), OUT)
        t2.caixa(2, 104, 22, 20, c('#d9534f'), luz=c('#f08a86'))
        return t2
    if tipo.startswith('obra_'):
        t3 = Tela(128, 96)
        etapa = int(tipo[-1])
        h = [20, 44, 68][etapa - 1]
        for y in range(88 - h, 88):
            for x in range(12, 116):
                fila = y // 6
                lx, ly = (x + (fila % 2) * 6) % 12, y % 6
                t3.p(x, y, c('#7a3f28') if ly == 5 or lx == 11 else c('#c9774f') if ly == 0 else c('#b8633f'))
        t3.r(12, 88 - h, 104, 2, OUT)
        for x in (8, 60, 114):
            t3.caixa(x, 4, 6, 84, MAD[3], luz=MAD[4])
        for y in (24, 52):
            t3.caixa(8, y, 112, 6, MAD[4], luz=MAD[5])
        t3.caixa(84, 68, 28, 18, c('#b8633f'))
        t3.caixa(20, 60, 14, 11, c('#f4c430'), luz=c('#ffe27a'))
        return t3
    return None


# ============================================================ prédios desenhados (sem recorte nenhum)
TELHA = [c('#7e3424'), c('#9c4630'), c('#b9543a'), c('#cc6448'), c('#dc7a5a')]
REBOCO = [c('#d9b98a'), c('#e6c99a'), c('#f0d7a8'), c('#f6e2bd')]
PEDRA_CL = [c('#a8977a'), c('#bba98a'), c('#d8c7a4'), c('#e8dcc0')]


def mascara(w, h, pontos):
    m = Image.new('L', (w, h), 0)
    ImageDraw.Draw(m).polygon(pontos, fill=255)
    return m.load()


def plano_telhado(t, pontos, frente, lado=0, cor=None, passo=(7, 5)):
    """Água de telhado com telhas: fileiras paralelas à borda da frente (frente(x) = y da borda), luz pela água."""
    pal = [tom(cc, (14 if lado < 0 else -16 if lado > 0 else 0)) for cc in (cor or TELHA)]
    m = mascara(t.w, t.h, pontos)
    tw, th = passo
    for y in range(t.h):
        for x in range(t.w):
            if not m[x, y]:
                continue
            v = frente(x) - y                      # distância para trás da borda da frente
            fila = int(v // th)
            lx = (x + (fila % 2) * (tw // 2)) % tw
            ly = v % th
            ti = int((x + (fila % 2) * (tw // 2)) // tw)
            var = (hashf(ti, fila, 31) - 0.5) * 22
            base = tom(pal[2] if (ti + fila) % 5 else pal[1], var)
            if ruido(x, y, 256, 16, 33) > 0.78 and hashf(ti, fila, 34) > 0.5:
                base = tom(c('#6a7a3a'), var)            # musgo nas telhas velhas
            if ly < 1:
                cor_ = pal[0]                      # sombra embaixo da telha de cima
            elif lx == 0:
                cor_ = tom(pal[1], -8)
            elif ly > th - 2:
                cor_ = pal[4] if lx < tw - 2 else pal[3]
            elif lx < 2:
                cor_ = pal[3]
            else:
                cor_ = base
            t.p(x, y, cor_)


def linha_grossa(t, a, b, larg, cor, luz=None):
    d = ImageDraw.Draw(t.im)
    d.line([a, b], fill=cor, width=larg)
    if luz:
        d.line([(a[0], a[1] - larg // 2), (b[0], b[1] - larg // 2)], fill=luz, width=1)
    t.px = t.im.load()


def reboco(t, x0, y0, w, h, pal=None, sombra_topo=True):
    pal = pal or REBOCO
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            k = (y - y0) / max(1, h)
            v = ruido(x, y, 64, 8, 91) * 0.35 + ruido(x, y * 2, 64, 4, 93) * 0.15 + 0.42 - abs(k - 0.35) * 0.35
            v += (hashf(x, y, 92) - 0.5) * 0.1
            if ruido(x, y, 128, 16, 94) > 0.74:
                v -= 0.18                                  # manchas de tempo no reboco
            t.p(x, y, escolhe(pal, v))
    if sombra_topo:
        t.r(x0, y0, w, 3, (40, 20, 10, 70))


def tijolinho(t, x0, y0, w, h):
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            t.p(x, y, mat_parede_tijolo(x, y))


def base_pedra(t, x0, y0, w, h):
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            fila = (y - y0) // 6
            lx = (x + fila * 5) % 12
            cor_ = PEDRA_CL[0] if (y - y0) % 6 == 5 or lx == 11 else escolhe(PEDRA_CL[1:], hashf(x // 12, fila, 4))
            t.p(x, y, cor_)
    t.r(x0, y0, w, 1, PEDRA_CL[3])


def pilastra(t, x, y0, y1, larg=8):
    larg = max(larg, 10)
    t.r(x - 1, y0, larg + 2, y1 - y0, OUT)
    t.r(x, y0, larg, y1 - y0, c('#d8b888'))
    t.r(x + 1, y0, 3, y1 - y0, c('#f6e2bd'))
    t.r(x + larg - 3, y0, 3, y1 - y0, c('#a8875a'))
    t.r(x + larg + 1, y0 + 2, 3, y1 - y0 - 2, (60, 30, 10, 70))      # sombra na parede
    t.caixa(x - 3, y0, larg + 6, 6, c('#e8cfa0'), luz=c('#fff0d0'), sombra=c('#a8875a'))   # capitel
    t.caixa(x - 3, y1 - 7, larg + 6, 7, c('#c9a77a'), luz=c('#e8cfa0'), sombra=c('#8a6a44'))


def cornija(t, x0, x1, y, alt=7):
    t.r(x0, y, x1 - x0, alt, OUT)
    t.r(x0, y + 1, x1 - x0, alt - 2, c('#e8cfa0'))
    t.r(x0, y + 1, x1 - x0, 1, c('#fff0d0'))
    t.r(x0, y + alt - 3, x1 - x0, 2, c('#a8875a'))
    t.r(x0, y + alt, x1 - x0, 3, (60, 30, 10, 80))


def arco(t, cx, base, w, h, preencher, moldura=c('#c9b48f'), esp=4):
    """Abertura em arco (portas, janelas): preencher(x, y, lx, ly) dá a cor de dentro; moldura de pedra em volta."""
    r = w / 2
    topo = base - h
    for y in range(int(topo - esp), base):
        for x in range(int(cx - r - esp), int(cx + r + esp) + 1):
            dy = (topo + r) - y
            if dy > 0:
                d = math.hypot(x + 0.5 - cx, dy)
                dentro, fora = d <= r, d <= r + esp
            else:
                dentro, fora = abs(x + 0.5 - cx) <= r, abs(x + 0.5 - cx) <= r + esp
            if dentro:
                t.p(x, y, preencher(x, y, x - (cx - r), y - topo))
            elif fora:
                aduela = int(math.atan2(max(0.1, dy), x + 0.5 - cx) * 6) % 2 if dy > 0 else (y // 6) % 2
                t.p(x, y, tom(moldura, 12 if aduela else -8))


def porta_dupla(t, cx, base, w, h, arqueada=True):
    def madeira(x, y, lx, ly):
        meio = abs(lx - w / 2) < 1.2
        if meio:
            return MAD[0]
        tab = int(lx // 6)
        cor_ = MAD[2] if tab % 2 else MAD[3]
        if int(lx) % 6 == 0:
            cor_ = MAD[1]
        if int(ly) % 18 == 17:
            cor_ = MAD[1]
        return cor_
    if arqueada:
        arco(t, cx, base, w, h, madeira)
    else:
        t.r(cx - w // 2 - 3, base - h - 3, w + 6, h + 3, c('#c9b48f'))
        for y in range(base - h, base):
            for x in range(cx - w // 2, cx + w // 2):
                t.p(x, y, madeira(x, y, x - (cx - w // 2), y - (base - h)))
    t.r(cx - 5, base - h * 0.45, 3, 4, OURO[2]); t.r(cx + 2, base - h * 0.45, 3, 4, OURO[2])
    for yy in (base - h * 0.75, base - h * 0.3):
        t.r(cx - w // 2 + 2, yy, 6, 2, c('#2a2a30')); t.r(cx + w // 2 - 8, yy, 6, 2, c('#2a2a30'))


VIDROS = [c('#3f72d6'), c('#d9474a'), c('#f3c84a'), c('#46b06a'), c('#9b5bd3'), c('#58c2d9')]


def janela_vitral(t, cx, base, w, h):
    def vidro(x, y, lx, ly):
        if int(lx) % 5 == 0 or int(ly) % 7 == 0:
            return c('#2b2436')
        cor_ = VIDROS[(int(lx // 5) * 2 + int(ly // 7)) % len(VIDROS)]
        return tom(cor_, 30) if lx < 5 and ly < h * 0.6 else cor_
    arco(t, cx, base, w, h, vidro, moldura=c('#c9b48f'), esp=3)
    t.r(cx - w // 2 - 4, base, w + 8, 3, c('#d8c7a4')); t.r(cx - w // 2 - 4, base, w + 8, 1, c('#f1e4c6'))


def janela_quente(t, x, y, w, h, venezianas=False, floreira=True, panos=2):
    t.r(x - 3, y - 3, w + 6, h + 6, MAD[1])
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            cor_ = c('#ffe8a8') if yy < y + h * 0.45 else c('#f2b752')
            if (xx - x) % max(4, w // panos) == 0 and xx > x or (yy - y) == h // 2:
                cor_ = MAD[1]
            t.p(xx, yy, cor_)
    t.r(x + 1, y + 1, 2, h // 2, (255, 255, 255, 110))
    if venezianas:
        for vx in (x - 3 - w // 2, x + w + 3):
            t.caixa(vx, y - 3, w // 2, h + 6, c('#3f7a4a'), luz=c('#5aa065'))
            for yy in range(y, y + h, 3):
                t.r(vx + 1, yy, w // 2 - 2, 1, c('#2e5c38'))
    t.r(x - 4, y + h + 3, w + 8, 3, c('#d8c7a4'))
    if floreira:
        t.caixa(x - 3, y + h + 5, w + 6, 6, MAD[2], luz=MAD[3])
        for i in range(0, w + 4, 3):
            t.r(x - 2 + i, y + h + 1, 3, 4, c('#3d8634'))
            t.p(x - 1 + i, y + h + 1, [c('#e8476a'), c('#f4c430'), c('#ffffff'), c('#ff8aa6'), c('#a06ad6')][(i // 3) % 5])


def lampiao_parede(t, x, y):
    t.elipse(x + 3, y + 5, 9, 9, (255, 214, 120, 45))
    t.r(x + 2, y - 3, 2, 3, c('#2a2a33'))
    t.caixa(x, y, 7, 10, c('#ffe39a'), contorno=c('#1e1e26'))
    t.r(x + 1, y + 1, 2, 3, c('#fff8dc'))
    t.r(x - 1, y - 1, 9, 2, c('#1e1e26')); t.r(x + 1, y + 10, 5, 2, c('#1e1e26'))


def moita_flor(t, x, y, w, flor=None):
    h = max(8, w * 2 // 3)
    t.elipse(x + w / 2, y + h / 2 + 1, w / 2, h / 2, c('#2f6e2b'), OUT)
    t.elipse(x + w / 2 - 1, y + h / 2 - 1, w / 2 - 2, h / 2 - 2, c('#3d8634'))
    t.elipse(x + w / 3, y + h / 3, w / 5, h / 5, c('#5cb24e'))
    if flor:
        for i in range(w // 3):
            t.r(x + 2 + int(hashf(i, x, 1) * (w - 4)), y + 2 + int(hashf(i, y, 2) * (h - 5)), 2, 2, flor)


def vaso_planta(t, x, y):
    t.caixa(x, y + 8, 10, 8, c('#b55d36'), luz=c('#d0774a'))
    t.r(x - 1, y + 7, 12, 3, c('#d0774a'))
    moita_flor(t, x - 3, y - 2, 16, c('#e8476a'))


def cruz_dourada(t, cx, y, h=14):
    t.r(cx - 1, y, 3, h, OUT); t.r(cx - h // 3 - 1, y + h // 4 - 1, h * 2 // 3 + 3, 3, OUT)
    t.r(cx, y + 1, 1, h - 2, OURO[2]); t.r(cx - h // 3, y + h // 4, h * 2 // 3 + 1, 1, OURO[2])


def degraus(t, cx, base, w, n=3):
    for i in range(n):
        ww = w - i * 10
        t.caixa(cx - ww // 2, base - (i + 1) * 5, ww, 6, PEDRA_CL[2], contorno=PEDRA_CL[0], luz=PEDRA_CL[3])


def igreja_desenhada(W=352, H=288, telha=None, torre=True, ouro=False, parede=132):
    """Igreja com frontão: as duas águas do telhado aparecem atrás do frontão, torre do sino à direita.
    A geometria acompanha o tamanho (W, H); portas, vitrais, lampiões e pilastras têm sempre o tamanho real,
    para a capela e o santuário do bairro ficarem na mesma escala da Matriz."""
    t = Tela(W, H)
    k = W / 352
    G = lambda v: int(v * k)                       # geometria
    pequena = W < 260
    cx = W // 2
    beiral = H - parede
    A, B = (cx, max(G(46), beiral - 110)), (cx, max(2, G(6)))
    esq, dir_ = max(4, G(8)), W - max(4, G(8))
    tw = 60 if not pequena else 40
    tx = dir_ - tw - (G(18) if not pequena else 2)
    # águas do telhado (a esquerda mais clara)
    plano_telhado(t, [B, A, (esq, beiral), (esq, beiral - G(40))], lambda x: A[1] + (beiral - A[1]) * (A[0] - x) / (A[0] - esq), lado=-1, cor=telha)
    plano_telhado(t, [B, A, (dir_, beiral), (dir_, beiral - G(40))], lambda x: A[1] + (beiral - A[1]) * (x - A[0]) / (dir_ - A[0]), lado=1, cor=telha)
    linha_grossa(t, B, A, 6, c('#8e3b28'), c('#d77a5c'))                                               # cumeeira
    # parede da frente e frontão
    reboco(t, esq + 4, beiral, dir_ - esq - 8, H - beiral - 8, sombra_topo=False)
    fr = mascara(W, H, [A, (esq + 4, beiral + 1), (dir_ - 4, beiral + 1)])
    for y in range(A[1], beiral + 1):
        for x in range(esq, dir_):
            if fr[x, y]:
                t.p(x, y, escolhe(REBOCO, ruido(x, y, 64, 8, 91) * 0.5 + 0.4))
    linha_grossa(t, A, (esq, beiral + 2), 7, c('#7e3424'), c('#d06a4c'))                              # beira do frontão
    linha_grossa(t, A, (dir_, beiral + 2), 7, c('#6e2c1e'), c('#b9543a'))
    cornija(t, esq + 2, dir_ - 2, beiral + 1, 8)
    if not pequena:
        cornija(t, esq + 4, dir_ - 4, H - 70, 5)
    pil = (esq + 6, dir_ - 16) if pequena else (esq + 10, cx - 52, cx + 44, dir_ - 18)
    for x in pil:
        pilastra(t, x, beiral + 6, H - 16, 8)
    base_pedra(t, esq + 4, H - 22, dir_ - esq - 8, 14)
    # vitral do frontão e cruz
    if A[1] + 40 < beiral:
        janela_vitral(t, cx, beiral - 10, 18, min(34, beiral - A[1] - 20))
    cruz_dourada(t, cx, max(0, A[1] - 18 if pequena else B[1] - 4), 16)
    # porta (sempre 48x70), escada, vitrais e lampiões
    porta_dupla(t, cx, H - 18, 48, 70)
    degraus(t, cx, H, 90, 3)
    jx = (cx - 92, cx + 92) if not pequena else (esq + 26, (tx - 14) if torre else dir_ - 26)
    for x in jx:
        janela_vitral(t, x, H - 52, 22 if not pequena else 16, 48 if not pequena else 40)
    if not pequena:
        lampiao_parede(t, cx - 42, H - 84); lampiao_parede(t, cx + 36, H - 84)
    # torre do sino
    if torre:
        ttop = 4 if pequena else G(18)
        reboco(t, tx, ttop + 36, tw, H - ttop - 36 - 10, pal=[c('#d8b888'), c('#e6c99a'), c('#f0d7a8'), c('#f6e2bd')])
        t.r(tx, ttop + 36, 2, H - ttop - 46, OUT); t.r(tx + tw - 2, ttop + 36, 2, H - ttop - 46, OUT)
        t.r(tx + tw - 8, ttop + 36, 6, H - ttop - 46, (60, 30, 10, 60))
        cornija(t, tx - 2, tx + tw + 2, ttop + 36, 5)
        cornija(t, tx - 2, tx + tw + 2, ttop + 96, 5)
        arco(t, tx + tw // 2, ttop + 92, 26 if not pequena else 20, 40, lambda x, y, lx, ly: c('#2b1c14'), moldura=c('#c9b48f'), esp=3)
        t.elipse(tx + tw // 2, ttop + 76, 10 if not pequena else 8, 11, OURO[3] if ouro else OURO[2], OURO[0])
        t.r(tx + tw // 2 - 11, ttop + 84, 22, 4, OURO[1])
        if H - ttop > 190:
            janela_vitral(t, tx + tw // 2, ttop + 160, 16, 28)
        for y in range(ttop, ttop + 38):
            hw = int(((y - ttop) / 38) * (tw / 2 + 6)) + 1
            for x in range(tx + tw // 2 - hw, tx + tw // 2 + hw):
                lado = -1 if x < tx + tw // 2 else 1
                v = (y - ttop) % 5
                base_c = OURO[1] if ouro else TELHA[2]
                t.p(x, y, tom(base_c, (14 if lado < 0 else -16) - (30 if v == 4 else 0)))
        cruz_dourada(t, tx + tw // 2, max(0, ttop - 14), 16)
    # moitas e vasos ao longo da base
    for i, x in enumerate(range(esq, cx - 70, 30)):
        moita_flor(t, x, H - 24, 34, [c('#ffffff'), c('#f4a9cb'), None, c('#f4c430')][i % 4])
    for i, x in enumerate(range(cx + 56, dir_ - 10, 30)):
        moita_flor(t, x, H - 24, 34, [c('#e8476a'), None, c('#ffffff')][i % 3])
    vaso_planta(t, cx - 60, H - 20); vaso_planta(t, cx + 50, H - 20)
    t.im = contorno(t.im); t.px = t.im.load()
    return t


def predio_quatro_aguas(W, H, frontao=True, emblema=None, tijolo=False, janelas=2, hera=False, banco=False, telha=None, letreiro=None, parede=90, porta=(34, 62)):
    """Prédio de telhado de quatro águas (Centro de Pastoral, Salão, casas grandes) com frontão no meio."""
    t = Tela(W, H)
    beiral = H - parede - int(H * 0.06)          # a parede tem sempre a mesma altura (escala igual em todos)
    m = int(W * 0.03)
    topo = int(H * 0.05)
    recuo = int(W * 0.22)
    # águas: a de trás (faixa de cima) e a da frente (grande), laterais mais escuras
    plano_telhado(t, [(m + recuo, topo), (W - m - recuo, topo), (W - m, beiral), (m, beiral)], lambda x: beiral, cor=telha)
    for (pts, lado) in (([(m + recuo, topo), (m, beiral), (m + recuo // 2, beiral)], -1), ([(W - m - recuo, topo), (W - m, beiral), (W - m - recuo // 2, beiral)], 1)):
        mm = mascara(W, H, pts)
        for y in range(H):
            for x in range(W):
                if mm[x, y]:
                    q = t.px[x, y]
                    t.px[x, y] = tom(q, -22 if lado > 0 else -8)
    linha_grossa(t, (m + recuo, topo), (W - m - recuo, topo), 4, c('#8e3b28'), c('#d77a5c'))
    linha_grossa(t, (m + recuo, topo), (m, beiral), 3, c('#7e3424'))
    linha_grossa(t, (W - m - recuo, topo), (W - m, beiral), 3, c('#6e2c1e'))
    t.r(m, beiral - 3, W - 2 * m, 4, c('#6e2c1e'))
    # paredes
    py0, py1 = beiral + 1, H - int(H * 0.06)
    reboco(t, m + 4, py0, W - 2 * m - 8, py1 - py0)
    if tijolo:
        tijolinho(t, m + 4, py1 - int((py1 - py0) * 0.28), W - 2 * m - 8, int((py1 - py0) * 0.28))
    else:
        base_pedra(t, m + 4, py1 - 10, W - 2 * m - 8, 10)
    cornija(t, m + 2, W - m - 2, py0, 6)
    pilastra(t, m + 4, py0 + 6, py1, 10); pilastra(t, W - m - 15, py0 + 6, py1, 10)
    # frontão do meio com seu telhadinho
    cx = W // 2
    if frontao:
        fw = min(48, int(W * 0.17))
        fa = int((beiral - topo) * 0.55)
        ap = (cx, beiral - fa)
        fr = mascara(W, H, [ap, (cx - fw, beiral + 2), (cx + fw, beiral + 2)])
        for y in range(ap[1], beiral + 3):
            for x in range(cx - fw - 2, cx + fw + 3):
                if fr[x, y]:
                    t.p(x, y, escolhe(REBOCO, ruido(x, y, 64, 8, 91) * 0.5 + 0.42))
        linha_grossa(t, (ap[0], ap[1] - 2), (cx - fw - 4, beiral + 3), 5, c('#9c4630'), c('#dc7a5a'))
        linha_grossa(t, (ap[0], ap[1] - 2), (cx + fw + 4, beiral + 3), 5, c('#7e3424'), c('#b9543a'))
        if emblema == 'cruz':
            t.caixa(cx - 2, ap[1] + fa // 3, 5, fa // 2, MAD[2], contorno=MAD[0]); t.caixa(cx - 7, ap[1] + fa // 3 + 4, 15, 5, MAD[2], contorno=MAD[0])
        elif emblema == 'coracao':
            t.caixa(cx - 18, ap[1] + fa // 3 - 2, 36, fa // 2 + 8, c('#f4ecd6'), contorno=MAD[1])
            hy = ap[1] + fa // 3 + fa // 4 + 2
            for y in range(-6, 8):
                for x in range(-9, 10):
                    if math.hypot(x + 4, y + 2) <= 4.5 or math.hypot(x - 4, y + 2) <= 4.5 or (y >= 0 and abs(x) <= 8 - y):
                        if not (math.hypot(x + 4, y + 2) <= 2.5 or math.hypot(x - 4, y + 2) <= 2.5 or (y >= 1 and abs(x) <= 5 - y)):
                            t.p(cx + x, hy + y, c('#b8323c'))
    # porta e janelas
    pw, ph = porta
    porta_dupla(t, cx, py1, pw, ph, arqueada=emblema == 'cruz')
    t.caixa(cx - pw // 2 - 10, py1, pw + 20, H - py1, PEDRA_CL[2], contorno=PEDRA_CL[0], luz=PEDRA_CL[3])
    lampiao_parede(t, cx - pw // 2 - 14, py0 + 10); lampiao_parede(t, cx + pw // 2 + 7, py0 + 10)
    jw = 34 if janelas == 2 else min(104, (W - pw) // 2 - 50)
    jh = 30
    vao = (W - 2 * m - pw) // 2                                        # espaço de cada lado da porta
    for jx in (m + max(14, (vao - jw) // 2), W - m - max(14, (vao - jw) // 2) - jw):
        janela_quente(t, jx, py0 + int((py1 - py0) * 0.24), jw, jh, panos=2 if janelas == 2 else 5)
    if letreiro:
        letreiro(t, cx, py0 + 2)
    if hera:
        for x0 in (m + 4, W - m - 14):
            for i in range(60):
                x, y = x0 + int(hashf(i, x0, 5) * 10), py0 + int(hashf(i, x0, 6) * (py1 - py0))
                t.r(x, y, 3, 3, c('#3d8634') if i % 2 else c('#2f6e2b')); t.p(x, y, c('#5cb24e'))
    if banco:
        t.caixa(m + 12, py1 - 12, 34, 7, MAD[3], luz=MAD[4]); t.r(m + 14, py1 - 5, 3, 6, OUT); t.r(m + 40, py1 - 5, 3, 6, OUT)
    for i, x in enumerate(range(m, cx - pw // 2 - 34, 26)):
        moita_flor(t, x, H - 16, 30, [c('#ffffff'), c('#f4a9cb'), None][i % 3])
    for i, x in enumerate(range(cx + pw // 2 + 30, W - m - 24, 26)):
        moita_flor(t, x, H - 16, 30, [c('#e8476a'), None, c('#f4c430')][i % 3])
    vaso_planta(t, cx - pw // 2 - 26, H - 18); vaso_planta(t, cx + pw // 2 + 16, H - 18)
    t.im = contorno(t.im); t.px = t.im.load()
    return t


TELHAS = {
    'vermelho': TELHA,
    'azul': [c('#22365e'), c('#2f4a80'), c('#3f62a8'), c('#5276c0'), c('#6a8ed6')],
    'preto': [c('#1e1e26'), c('#2a2a36'), c('#3a3a4a'), c('#4a4a5e'), c('#5c5c72')],
    'branco': [c('#9a9aa6'), c('#b8b8c2'), c('#d2d2da'), c('#e6e6ec'), c('#f6f6fa')],
    'verde': [c('#2c4a24'), c('#3a5e2e'), c('#4c7a3a'), c('#5f8f4a'), c('#74a85a')],
    'turquesa': [c('#1f5a54'), c('#2a7068'), c('#3a8a80'), c('#4ea096'), c('#68b8ae')],
    'roxo': [c('#3a2a5a'), c('#4e3a7a'), c('#6a4a9a'), c('#7e5eb0'), c('#9478c8')],
}


LB = 176  # largura do desenho das construções do bairro (5,5 tiles): mesma escala da igreja e dos salões


def casa_desenhada(telha='vermelho', letreiro=None, toldo=False, janelas=2, chamine=True):
    """Construção do bairro (128x160): gramado do lote + casa de quatro águas com água-furtada no meio."""
    t = Tela(LB, 160)
    chao_lote(t)
    corpo = predio_quatro_aguas(LB - 8, 150, frontao=True, emblema=None, janelas=janelas, telha=TELHAS[telha], letreiro=letreiro)
    if chamine:
        corpo.caixa(LB - 56, 4, 14, 28, c('#9c5a3c'), luz=c('#c07a56'))
        corpo.r(LB - 58, 2, 18, 5, OUT); corpo.r(LB - 57, 3, 16, 3, c('#5a3620'))
        for yy in range(9, 30, 4):
            corpo.r(LB - 55, yy, 12, 1, c('#7e4630'))
    if toldo:
        x0, larg = 26, LB - 8 - 52
        for i in range(0, larg, 8):
            cor_ = c('#c0392b') if (i // 8) % 2 == 0 else c('#f4efe4')
            corpo.r(x0 + i, 54, 8, 9, cor_); corpo.r(x0 + 2 + i, 63, 4, 2, cor_)
        corpo.r(x0, 54, larg, 2, OUT)
    t.sombra_chao(LB // 2, 156, LB // 2 - 6, 4)
    t.colar(corpo.im, 4, 8)
    return t


def casa_mascara():
    """Onde fica o telhado e onde fica a parede na casa de morador: desenha a casa de novo trocando só o telhado
    (o que muda é telhado) e só o reboco (o que muda é parede). Vermelho = telhado, verde = parede."""
    global REBOCO
    base = predio('casa_telhado_vermelho').im
    outro_telhado = predio('casa_telhado_azul').im
    antigo = REBOCO
    REBOCO = [c('#203040'), c('#304050'), c('#405060'), c('#506070')]
    outra_parede = predio('casa_telhado_vermelho').im
    REBOCO = antigo
    t = Tela(base.width, base.height)
    a, b2, c2 = base.load(), outro_telhado.load(), outra_parede.load()
    for y in range(base.height):
        for x in range(base.width):
            if not a[x, y][3]:
                continue
            if a[x, y][:3] != b2[x, y][:3]:
                t.p(x, y, (255, 0, 0, 255))
            elif a[x, y][:3] != c2[x, y][:3]:
                t.p(x, y, (0, 255, 0, 255))
    return t


def torre_desenhada(t, tx, tw, ttop, base, ouro=False):
    reboco(t, tx, ttop + 36, tw, base - ttop - 36, pal=[c('#d8b888'), c('#e6c99a'), c('#f0d7a8'), c('#f6e2bd')])
    t.r(tx, ttop + 36, 2, base - ttop - 36, OUT); t.r(tx + tw - 2, ttop + 36, 2, base - ttop - 36, OUT)
    t.r(tx + tw - 8, ttop + 36, 6, base - ttop - 36, (60, 30, 10, 60))
    cornija(t, tx - 2, tx + tw + 2, ttop + 36, 5)
    cornija(t, tx - 2, tx + tw + 2, ttop + 96, 5)
    arco(t, tx + tw // 2, ttop + 92, max(12, tw * 2 // 5), 40, lambda x, y, lx, ly: c('#2b1c14'), moldura=c('#c9b48f'), esp=3)
    t.elipse(tx + tw // 2, ttop + 76, max(5, tw // 6), 11, OURO[3] if ouro else OURO[2], OURO[0])
    t.r(tx + tw // 2 - tw // 5, ttop + 84, tw * 2 // 5, 4, OURO[1])
    for y in range(ttop, ttop + 38):
        hw = int(((y - ttop) / 38) * (tw / 2 + 6)) + 1
        for x in range(tx + tw // 2 - hw, tx + tw // 2 + hw):
            lado = -1 if x < tx + tw // 2 else 1
            v = (y - ttop) % 5
            base_c = OURO[1] if ouro else TELHA[2]
            t.p(x, y, tom(base_c, (14 if lado < 0 else -16) - (30 if v == 4 else 0)))
    cruz_dourada(t, tx + tw // 2, max(0, ttop - 14), 16)


def arvore_desenhada(w=96, h=96, rosa=False, pal=None, cachos=None):
    """Árvore de copa redonda feita de cachos de folhas, luz de cima à esquerda, tronco com raízes."""
    t = Tela(w, h)
    cx = w / 2
    t.sombra_chao(cx, h - 6, w * 0.36, 5, 80)
    # tronco
    for y in range(int(h * 0.52), h - 6):
        larg = 6 + (2 if y > h - 14 else 0) + (y - h * 0.52) * 0.06
        for x in range(int(cx - larg), int(cx + larg) + 1):
            k = (x - (cx - larg)) / (2 * larg)
            cor_ = c('#4a2c18') if k < 0.15 or k > 0.85 else c('#8a5a32') if k < 0.4 else c('#6e4626')
            if hashf(x, y // 3, 5) > 0.86:
                cor_ = c('#4a2c18')
            t.p(x, y, cor_)
    for dx in (-10, -6, 7, 11):                                     # raízes
        t.r(cx + dx - 2, h - 9, 5, 3, c('#6e4626')); t.r(cx + dx - 2, h - 9, 5, 1, c('#8a5a32'))
    pal = pal or ([c('#7d3657'), c('#9c4470'), c('#b85283'), c('#de7fac'), c('#f4a9cb'), c('#fcd6e8')] if rosa else
                  [c('#1e4a22'), c('#2c6a2c'), c('#3d8634'), c('#55a443'), c('#7cc25a'), c('#a0d870')])
    cachos = cachos or [(0.5, 0.36, 0.30), (0.28, 0.46, 0.2), (0.72, 0.46, 0.2), (0.5, 0.18, 0.22), (0.33, 0.26, 0.17), (0.67, 0.26, 0.17), (0.5, 0.52, 0.18)]
    cachos = [(a * w, b * h, r * w) for a, b, r in cachos]
    for y in range(h):
        for x in range(w):
            folga, luz = -9.0, -9
            for (ccx, ccy, r) in cachos:
                d = math.hypot(x - ccx, (y - ccy) * 1.05)
                folga = max(folga, r - d)                 # quanto o pixel está para dentro da copa (o mais fundo entre os cachos)
                if d < r:
                    luz = max(luz, 1 - math.hypot(x - ccx + r * 0.35, y - ccy + r * 0.45) / (r * 1.25))
            if folga <= 0:
                continue
            borda = folga < 1.6                           # só a borda de fora da copa inteira
            folha = ruido(x, y, 256, 4, 61) * 0.35 + hashf(x // 2, y // 2, 62) * 0.15        # textura de folhas
            v = luz * 0.75 + folha
            cor_ = pal[0] if borda else escolhe(pal, max(0, min(0.999, v)))
            if rosa and hashf(x // 2, y // 2, 63) > 0.93:
                cor_ = c('#4c8a3a')                                                        # folhinhas verdes no meio das flores
            t.p(x, y, cor_)
    t.im = contorno(t.im); t.px = t.im.load()
    return t


# ============================================================ vegetação em camadas e mata
def contorno_fino(im, cor=OUT):
    """Linha de 1 px em volta, sem apagar detalhes finos (folhas de capim, frondes)."""
    a = im.getchannel('A').point(lambda v: 255 if v > 0 else 0)
    fora = a.filter(ImageFilter.MaxFilter(3))
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    out.paste(Image.new('RGBA', im.size, cor), (0, 0), fora)
    out.alpha_composite(im)
    return out


VERDES = [c('#24501c'), c('#2f6422'), c('#3d7a28'), c('#4f9230'), c('#66aa3a'), c('#84c24a'), c('#a6d860')]


def pinheiro_desenhado(w=64, h=96):
    t = Tela(w, h)
    cx = w / 2
    t.sombra_chao(cx, h - 6, 18, 4, 80)
    for y in range(h - 22, h - 6):                                  # tronco
        for x in range(int(cx - 4), int(cx + 4)):
            k = (x - (cx - 4)) / 8
            t.p(x, y, c('#4a2c18') if k < 0.2 or k > 0.8 else c('#8a5a32') if k < 0.45 else c('#6e4626'))
    pal = [c('#0f3a2c'), c('#16503a'), c('#1f6646'), c('#2b7c52'), c('#3f945e'), c('#5fae6c')]
    camadas = [(3, 28, 11), (14, 44, 18), (26, 60, 23), (40, 78, 28)]      # (ponta, base, meia-largura)
    for k, (ya, yb, hw) in reversed(list(enumerate(camadas))):          # de baixo para cima: a de cima cobre a de baixo
        for y in range(ya, yb + 4):
            for x in range(w):
                f = (y - ya) / (yb - ya)
                serra = 2.5 * abs(((x + k * 3) % 7) - 3) / 3 + hashf(x, k, 91) * 1.5
                if y > yb - serra + 2:
                    continue
                larg = hw * min(1, f) + (hashf(x // 2, y // 2, 92) - 0.5) * 2
                s = (x + 0.5 - cx) / max(1, larg)
                if abs(s) > 1:
                    continue
                v = 0.38 - s * 0.3 + f * 0.16 + ruido(x, y, 64, 4, 93) * 0.25
                if y < ya + 5 and k > 0:
                    v -= 0.12
                if y > yb - serra - 1:
                    v += 0.15                                             # pontas das agulhas pegam luz
                t.p(x, y, escolhe(pal, max(0, min(0.999, v))))
    t.im = contorno(t.im); t.px = t.im.load()
    return t


def planta_baixa(var):
    t = Tela(32, 32)
    h = lambda i, s: hashf(var * 31 + i, s, 95)
    if var == 0:                                                   # capim alto
        t.sombra_chao(16, 28, 9, 2, 50)
        for i in range(13):
            bx = 7 + h(i, 1) * 18
            alt = 15 + h(i, 2) * 11
            curva = (h(i, 3) - 0.5) * 8
            for k in range(int(alt)):
                f = k / alt
                x = bx + curva * f * f
                cor_ = escolhe(VERDES[1:], 0.15 + f * 0.8)
                t.p(x, 29 - k, cor_)
                if f < 0.7:
                    t.p(x + 1, 29 - k, escolhe(VERDES, 0.05 + f * 0.8))
    elif var == 1:                                                 # samambaia
        t.sombra_chao(16, 27, 11, 3, 55)
        for i in range(7):
            ang = math.pi * (0.08 + i * 0.14) + (h(i, 4) - 0.5) * 0.15
            comp = 13 + h(i, 5) * 4
            for k in range(int(comp)):
                f = k / comp
                x = 16 - math.cos(ang) * k * 1.15
                y = 26 - math.sin(ang) * k * 0.95 + f * f * 4
                t.p(x, y, escolhe(VERDES, 0.25 + f * 0.5))
                if k % 2 == 0 and 0.15 < f < 0.95:
                    fol = int((1 - f) * 3) + 1
                    for j in range(1, fol + 1):
                        t.p(x - math.sin(ang) * j, y - math.cos(ang) * j * 0.6 + j * 0.4, escolhe(VERDES, 0.45 + f * 0.4))
                        t.p(x + math.sin(ang) * j, y + math.cos(ang) * j * 0.6 + j * 0.4, escolhe(VERDES, 0.3 + f * 0.35))
    elif var in (2, 3, 6):                                         # moitinha, moita com frutinhas, folhagem larga
        t.sombra_chao(16, 28, 12, 3, 70)
        cachos = [(16, 19, 11), (8, 22, 7.5), (24, 22, 7.5), (14, 12, 7.5)] if var != 6 else [(16, 21, 10), (7, 23, 7), (25, 23, 7)]
        for y in range(32):
            for x in range(32):
                folga, luz = -9, -9
                for (a, b, r) in cachos:
                    d = math.hypot(x - a, (y - b) * 1.15)
                    folga = max(folga, r - d)
                    if d < r:
                        luz = max(luz, 1 - math.hypot(x - a + r * 0.4, y - b + r * 0.5) / (r * 1.3))
                if folga <= 0:
                    continue
                fol = ruido(x, y, 32, 4, 96 + var) * 0.35
                cor_ = escolhe(VERDES if var != 6 else VERDES[1:], max(0, min(0.999, luz * 0.8 + fol)))
                if var == 6 and (x + y // 2) % 6 == 0:
                    cor_ = VERDES[1]                                       # nervuras das folhas largas
                t.p(x, y, cor_)
        if var == 3:
            for i in range(9):
                x, y = 5 + int(h(i, 6) * 22), 8 + int(h(i, 7) * 17)
                t.r(x, y, 2, 2, c('#d8402e')); t.p(x, y, c('#ff8a6a')); t.p(x + 1, y + 1, c('#8a2418'))
    elif var in (4, 5):                                            # flores do mato
        t.sombra_chao(16, 28, 10, 2, 45)
        for i in range(12):                                        # folhinhas embaixo
            bx = 5 + h(i, 8) * 22
            for k in range(5 + int(h(i, 9) * 7)):
                t.p(bx + (k % 2), 28 - k, escolhe(VERDES, 0.2 + k * 0.08))
        cores = [c('#f7d23a'), c('#ffe98a'), c('#c89414')] if var == 4 else [c('#f4f0ff'), c('#ffffff'), c('#b8a8e0')]
        for i in range(9):
            x, y = 6 + int(h(i, 10) * 20), 10 + int(h(i, 11) * 14)
            t.p(x - 1, y, cores[0]); t.p(x + 1, y, cores[0]); t.p(x, y - 1, cores[1]); t.p(x, y + 1, cores[2]); t.p(x, y, c('#e88a2a'))
            t.p(x, y + 2, VERDES[2]); t.p(x, y + 3, VERDES[2])
    elif var == 7:                                                 # pedra com musgo
        t.sombra_chao(16, 26, 11, 3, 80)
        for y in range(32):
            for x in range(32):
                d = ((x - 16) / 12) ** 2 + ((y - 20) / 8) ** 2
                if d > 1:
                    continue
                v = 0.5 - (x - 16) / 30 - (y - 21) / 14 + ruido(x, y, 32, 4, 97) * 0.3
                cor_ = escolhe([c('#5c5a56'), c('#76726a'), c('#908a80'), c('#aaa498'), c('#c6c0b2')], max(0, min(0.999, v)))
                if y < 19 + ruido(x, 0, 32, 4, 98) * 4 and d < 0.85:
                    cor_ = escolhe(VERDES, 0.35 + v * 0.5)
                t.p(x, y, cor_)
    t.im = contorno_fino(t.im, c('#1e2c12')); t.px = t.im.load()
    return t


COPA = [c('#0c2614'), c('#12341a'), c('#184420'), c('#205628'), c('#2b6a30'), c('#3a7e38'), c('#4f9644')]


def mat_copa(x, y):
    """Copa fechada vista de cima: cachos de folhas, cada um com luz em cima e sombra embaixo (emenda a cada 32)."""
    v = 0.0
    for k in range(9):
        ccx, ccy, r = hashf(k, 1, 99) * 32, hashf(k, 2, 99) * 32, 5 + hashf(k, 3, 99) * 4
        for ox in (-32, 0, 32):
            for oy in (-32, 0, 32):
                dx, dy = x - ccx - ox, y - ccy - oy
                d = math.hypot(dx, dy * 1.1)
                if d < r:
                    v = max(v, 0.12 + (1 - d / r) * 0.5 - dy / r * 0.3 - dx / r * 0.1)
    v += ruido(x, y, 32, 2, 100) * 0.16 - 0.04
    return escolhe(COPA, max(0, min(0.999, v)))


def detalhe_copa(t, ox, oy, var, lados, canto, dmap):
    """Folhas da beirada pegando luz; embaixo da copa (lado de baixo), sombra na grama e troncos aparecendo."""
    for y in range(32):
        for x in range(32):
            if not dmap[y][x]:
                continue
            perto = [(xx, yy) for xx, yy in ((x - 2, y), (x + 2, y), (x, y - 2), (x, y + 2), (x - 3, y), (x, y - 3))
                     if 0 <= xx < 32 and 0 <= yy < 32 and not dmap[yy][xx]]
            if perto and all(dmap[yy][xx] for xx, yy in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)) if 0 <= xx < 32 and 0 <= yy < 32):
                t.p(ox + x, oy + y, tom(t.px[ox + x, oy + y], 30 if any(yy < y or xx < x for xx, yy in perto) else 14))
    if not (lados and lados[2]):
        return
    for x in range(32):
        borda = max((y for y in range(32) if dmap[y][x]), default=None)
        if borda is None:
            continue
        for k in range(1, 6):
            y = borda + k
            if y < 32:
                b = t.px[ox + x, oy + y]
                t.p(ox + x, oy + y, tom(b, -34 + k * 6))
    for tx in (6, 21):
        bx = tx + int(hashf(var, tx, 101) * 4)
        borda = max((y for y in range(32) if dmap[y][bx]), default=None)
        if borda is None or borda > 27:
            continue
        for y in range(borda + 1, min(32, borda + 6)):
            for x in range(bx, bx + 4):
                t.p(ox + x, oy + y, c('#3a2414') if x in (bx, bx + 3) else c('#6e4626') if x == bx + 1 else c('#55361e'))



TERRA_CAMINHO = [c('#9a7040'), c('#ac8048'), c('#bc9052'), c('#c99e5c'), c('#d6ad68'), c('#e2bd78')]


def terra_caminho(var):
    """Terra batida amarelada: manchas suaves, marquinhas de pisada e pedrinhas (emenda nas bordas)."""
    t = Tela(32, 32)
    for y in range(32):
        for x in range(32):
            v = ruido(x, y, 32, 8, 110 + var) * 0.55 + ruido(x, y, 32, 4, 114 + var) * 0.3 + (BAYER[y & 3][x & 3] / 16 - 0.5) * 0.15
            t.p(x, y, escolhe(TERRA_CAMINHO, v))
    for i in range(3 + var):
        x, y = 3 + int(hashf(var, i, 115) * 26), 3 + int(hashf(var, i, 116) * 26)
        g = [c('#8c8478'), c('#aaa294'), c('#c8c0b0')]
        t.r(x, y, 2, 2, g[1]); t.p(x, y, g[2]); t.p(x + 1, y + 1, g[0]); t.p(x, y + 2, c('#86643a')); t.p(x + 1, y + 2, c('#86643a'))
    return t


def vitoria_regia(var):
    t = Tela(32, 32)
    folhas = [(16, 17, 9, 6)] if var != 1 else [(11, 14, 7, 4.5), (21, 21, 6, 4)]
    for (cx, cy, rx, ry) in folhas:
        for y in range(32):
            for x in range(32):
                d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
                ang = math.atan2(y - cy, x - cx)
                if d > 1 or (-0.35 < ang < 0.05 and d > 0.05):       # o cortezinho da folha
                    continue
                cor_ = c('#2f6e2e') if d > 0.75 else c('#58a44a') if (x - cx) + (y - cy) * 1.5 < -2 else c('#438a3c')
                if abs(ang) % 0.9 < 0.08 and d < 0.7:
                    cor_ = c('#2f6e2e')                                        # nervuras
                t.p(x, y, cor_)
    if var == 2:
        for (dx, dy, cor_) in ((0, -2, c('#fbe0ec')), (-2, 0, c('#f4a9cb')), (2, 0, c('#f4a9cb')), (0, 0, c('#f7d23a')), (-1, -1, c('#ffffff')), (1, -1, c('#ffffff'))):
            t.r(14 + dx, 14 + dy, 2, 2, cor_)
    t.im = contorno_fino(t.im, c('#1e3c26')); t.px = t.im.load()
    return t


def pedras_margem(var):
    t = Tela(32, 32)
    pedras = [[(14, 18, 8, 6), (23, 22, 5, 4)], [(16, 19, 10, 6.5)], [(10, 20, 5, 4), (19, 17, 6, 5), (24, 23, 4, 3)]][var]
    for (cx, cy, rx, ry) in pedras:
        for y in range(32):
            for x in range(32):
                d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
                if d > 1:
                    continue
                v = 0.55 - (x - cx) / (rx * 2.5) - (y - cy) / (ry * 1.6) + ruido(x, y, 32, 4, 120 + var) * 0.25
                cor_ = escolhe([c('#4a4844'), c('#64605a'), c('#7e7a72'), c('#9a958a'), c('#bab4a6'), c('#d6d0c0')], max(0, min(0.999, v)))
                if y > cy + ry * 0.45:
                    cor_ = tom(cor_, -26)                                     # parte molhada
                t.p(x, y, cor_)
    t.im = contorno_fino(t.im, c('#24221e')); t.px = t.im.load()
    return t



MADEIRA = [c('#4a2c18'), c('#6e4626'), c('#8a5a32'), c('#a8743f'), c('#c48e52')]


def tabuas(t, x0, y0, w, h, vertical=True, pal=MADEIRA):
    """Tábuas com veio, luz em cima/esquerda e frestas escuras."""
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            k = (x - x0) if vertical else (y - y0)
            fresta = k % 5 == 4
            v = 0.62 - (x - x0) / (w * 3) - (y - y0) / (h * 3) + (hashf(x if vertical else x // 3, y // 3 if vertical else y, 130) - 0.5) * 0.25
            t.p(x, y, pal[0] if fresta else escolhe(pal[1:], max(0, min(0.999, v))))


def objeto(var):
    t = Tela(32, 32)
    if var == 0:                                                   # barril
        t.sombra_chao(16, 29, 10, 2, 80)
        for y in range(9, 29):
            bojo = 9 + math.sin((y - 9) / 20 * math.pi) * 2
            for x in range(int(16 - bojo), int(16 + bojo)):
                k = (x - 16 + bojo) / (2 * bojo)
                cor_ = escolhe(MADEIRA[1:], 0.9 - k * 0.8 + (0.1 if (x % 4 == 0) else 0))
                if y in (12, 13, 24, 25):
                    cor_ = c('#5a5a62') if k > 0.2 else c('#8a8a94')       # aros de ferro
                t.p(x, y, cor_)
        t.elipse(16, 9, 9, 3, c('#8a5a32')); t.elipse(16, 9, 7, 2, c('#5a3a20'))
    elif var == 1:                                                 # caixote
        t.sombra_chao(16, 29, 12, 2, 80)
        tabuas(t, 5, 12, 22, 17, vertical=False)
        t.r(5, 12, 22, 2, MADEIRA[4]); t.r(5, 12, 2, 17, MADEIRA[3]); t.r(25, 12, 2, 17, MADEIRA[1])
        for i in range(16):                                         # travessa em X
            t.r(7 + i, 14 + i * 13 // 16, 2, 2, MADEIRA[2])
        for (x, y, cor_) in ((9, 9, c('#d8402e')), (14, 8, c('#f7d23a')), (19, 9, c('#5aa83a')), (12, 10, c('#e88a2a'))):   # frutas por cima
            t.r(x, y, 4, 4, cor_); t.p(x + 1, y + 1, tom(cor_, 50))
    elif var == 2:                                                 # sacos de farinha
        t.sombra_chao(16, 29, 13, 2, 80)
        for (cx, cy, rx, ry) in ((10, 22, 7, 7), (22, 22, 7, 7), (16, 14, 6, 6)):
            for y in range(int(cy - ry), int(cy + ry)):
                for x in range(int(cx - rx), int(cx + rx)):
                    d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
                    if d <= 1:
                        t.p(x, y, escolhe([c('#b8a888'), c('#d4c6a4'), c('#e8dcc0'), c('#f4ecd8')], max(0, min(0.999, 0.75 - (x - cx) / (rx * 2.2) - (y - cy) / (ry * 2.5)))))
            t.r(cx - 2, cy - ry, 4, 2, c('#8a7a5a'))                                         # amarração
            t.r(cx - 2, cy - 1, 4, 2, c('#c8962e'))                                          # carimbo de trigo
    elif var == 3:                                                 # bancada com mudas
        t.sombra_chao(16, 29, 14, 2, 80)
        tabuas(t, 3, 17, 26, 4, vertical=True)
        t.r(4, 21, 3, 8, MADEIRA[1]); t.r(25, 21, 3, 8, MADEIRA[1])
        for i, x in enumerate((5, 12, 19)):
            t.r(x, 12, 7, 5, c('#b8603c')); t.r(x, 12, 7, 1, c('#d87a50')); t.r(x + 1, 11, 5, 1, c('#5a3a20'))   # vasinho de barro
            for k in range(5):
                t.p(x + 3 + (k % 3) - 1, 10 - k, VERDES[3 + k % 3]); t.p(x + 2 + k % 2, 9 - k // 2, VERDES[5])
    elif var == 4:                                                 # carrinho de mão
        t.sombra_chao(16, 29, 13, 2, 80)
        for y in range(13, 22):
            larg = 11 - (y - 13) * 0.6
            for x in range(int(14 - larg), int(14 + larg)):
                t.p(x, y, c('#4f7aa8') if y > 14 else c('#7aa0c8'))
        t.r(4, 13, 20, 2, c('#3a5a80'))
        for y in range(10, 13):
            t.r(5, y, 18, 1, c('#6a4a2a')); t.p(6 + (y * 5) % 15, y, c('#8a6440'))        # terra dentro
        t.r(22, 16, 8, 2, MADEIRA[2]); t.r(26, 18, 2, 10, MADEIRA[1])                      # cabo e pé
        t.elipse(9, 25, 4, 4, c('#2a2a30')); t.elipse(9, 25, 2, 2, c('#8a8a94'))           # roda
    elif var == 5:                                                 # placa de madeira
        t.sombra_chao(16, 29, 6, 2, 80)
        t.r(14, 14, 4, 15, MADEIRA[1]); t.r(14, 14, 1, 15, MADEIRA[3])
        tabuas(t, 4, 5, 24, 10, vertical=False)
        t.r(4, 5, 24, 1, MADEIRA[4])
        for x in (8, 12, 16, 20):
            t.r(x, 9, 3, 1, c('#3a2414'))                                                    # letrinhas entalhadas
        t.r(22, 8, 2, 4, c('#3a2414')); t.r(21, 9, 4, 1, c('#3a2414'))                       # cruz
    elif var == 6:                                                 # pilha de lenha
        t.sombra_chao(16, 29, 14, 2, 80)
        for fila, (y, n, ox) in enumerate(((23, 4, 3), (17, 3, 6), (11, 2, 9))):
            for i in range(n):
                cx = ox + i * 7 + 3
                t.elipse(cx, y + 2, 3.5, 3.5, c('#8a5a32'), c('#4a2c18'))
                t.elipse(cx, y + 2, 2, 2, c('#d8b07a')); t.p(cx, y + 2, c('#a8743f'))
    elif var == 7:                                                 # vasos com regador
        t.sombra_chao(16, 29, 13, 2, 80)
        for (x, w, h) in ((3, 9, 9), (13, 7, 7)):
            y0 = 29 - h
            t.r(x, y0, w, h, c('#b8603c')); t.r(x, y0, w, 2, c('#d87a50')); t.r(x + w - 2, y0 + 2, 2, h - 2, c('#8a4428'))
            for k in range(7):
                t.p(x + 1 + (k * 3) % (w - 1), y0 - 1 - (k % 3), VERDES[2 + k % 4])
            t.r(x + 2, y0 - 4, 2, 2, c('#e8476a') if x == 3 else c('#f7d23a'))
        t.r(21, 19, 8, 9, c('#5a9aa8')); t.r(21, 19, 8, 2, c('#8ac4d0')); t.r(19, 15, 2, 6, c('#4a8494'))   # regador
        t.r(16, 13, 5, 2, c('#4a8494')); t.r(24, 16, 3, 3, c('#4a8494'))
    t.im = contorno_fino(t.im, OUT); t.px = t.im.load()
    return t


def gruta_desenhada():
    t = Tela(64, 96)
    t.sombra_chao(32, 92, 28, 3)
    for y in range(10, 90):
        for x in range(4, 60):
            dy = 34 - y
            if dy > 0 and math.hypot(x - 32, dy) > 28:
                continue
            fila = y // 7
            lx = (x + fila * 4) % 10
            cor_ = PEDRA_CL[0] if y % 7 == 6 or lx == 9 else escolhe(PEDRA_CL[1:], hashf((x + fila * 4) // 10, fila, 4))
            t.p(x, y, cor_)
    for y in range(26, 84):                                       # nicho azul-escuro
        for x in range(16, 48):
            dy = 40 - y
            if dy > 0 and math.hypot(x - 32, dy) > 16:
                continue
            t.p(x, y, c('#1c2a4a') if (y - 26) < 40 else c('#26385e'))
    t.colar(imagem().im.crop((0, 0, 32, 58)), 16, 28)
    cruz_dourada(t, 32, 0, 14)
    degraus(t, 32, 96, 52, 2)
    for x in (10, 50):
        t.caixa(x - 2, 78, 5, 9, c('#fbf6e6')); t.r(x - 1, 75, 2, 3, c('#ffb030'))
    moita_flor(t, 0, 84, 16, c('#ffffff')); moita_flor(t, 48, 84, 16, c('#f4a9cb'))
    t.im = contorno(t.im); t.px = t.im.load()
    return t


def quadro_avisos_desenhado():
    t = Tela(64, 64)
    t.sombra_chao(32, 61, 26, 3)
    for x in (8, 52):
        t.caixa(x, 14, 5, 48, MAD[2], luz=MAD[3])
    for y in range(4, 14):
        hw = 30 - (13 - y)
        t.r(32 - hw, y, hw * 2, 1, OUT if y == 4 else MAD[2] if y < 9 else MAD[3])
    t.caixa(6, 14, 52, 32, c('#c49058'), contorno=MAD[0], luz=MAD[4])
    for i, (x, y) in enumerate(((10, 18), (36, 17), (12, 32), (40, 31))):
        cor_ = [c('#fff6a8'), c('#a8e0ff'), c('#ffb3c1'), c('#f4efe4')][i]
        t.caixa(x, y, 12, 11, cor_, contorno=tom(cor_, -70)); t.p(x + 6, y + 1, c('#c0392b'))
    t.r(30, 18, 4, 24, MAD[0]); t.r(25, 23, 14, 4, MAD[0])
    t.r(31, 19, 2, 22, OURO[2]); t.r(26, 24, 12, 2, OURO[2])
    t.im = contorno(t.im); t.px = t.im.load()
    return t


def horta_desenhada(w=96, h=64):
    t = Tela(w, h)
    for (y0, hh) in ((4, 26), (34, 26)):
        t.caixa(2, y0, w - 4, hh, c('#6e4a2c'), contorno=OUT, luz=MAD[3])
        for y in range(y0 + 3, y0 + hh - 3):
            for x in range(5, w - 5):
                t.p(x, y, c('#5a3a22') if (y - y0) % 7 == 0 else escolhe(TERRA, ruido(x, y, 64, 4, 9)))
        for x in range(10, w - 8, 12):
            yy = y0 + hh // 2
            if (x // 12) % 2:
                t.elipse(x, yy, 5, 4, c('#5aa64a'), c('#2f6e2b')); t.elipse(x - 1, yy - 1, 2, 2, c('#8cd06a'))   # repolho
            else:
                for dx in (-2, 0, 2):
                    t.r(x + dx, yy - 5, 1, 6, c('#3d8634'))
                t.r(x - 1, yy + 1, 3, 3, c('#e8782a'))                                                            # cenoura
    t.im = contorno(t.im); t.px = t.im.load()
    return t


def vitral_desenhado():
    t = Tela(32, 64)
    janela_vitral(t, 16, 58, 18, 46)
    return t


# ============================================================ unificar paleta e textura
# peças que já vêm da arte (só passam pela paleta); as outras ganham a granulação, a luz e o tom quente da arte
DA_ARTE = {'casa_mascara'}  # nenhuma peça vem de recorte; a máscara da casa não passa pelo acabamento pintado
EMENDAVEIS = {'grama', 'copa_mata', 'terra_caminho', 'caminho_pedra', 'agua_rio', 'terra_lote', 'canteiro_flores', 'cerca_viva', 'piso_pedra_igreja', 'marmore_presbiterio',
              'degrau_presbiterio', 'madeira_salao', 'madeira_palco', 'tapete_vermelho', 'carpete_pastoral', 'tapete_sala',
              'parede_pedra_igreja', 'parede_tijolo', 'parede_reboco', 'ponte_madeira'}


def paleta_da_arte(n=150):
    """Paleta: as cores das artes de referência + os tons de destaque que elas usam, exatamente (grama, água, branco...)."""
    destaques = ['#fbf8f1', '#f4efe4', '#e8e4da', '#b5e2f7', '#7cc4ec', '#4b9bd8', '#2c74b8', '#e8c14d', '#fff0a8', '#c8962e',
                 '#6a3a8a', '#9b5bd3', '#b8323c', '#e8476a', '#f4a9cb', '#3f6fb5', '#2a2a33', '#7a7a8a', '#c8c8d4', '#ffffff',
                 '#2f5a9c', '#4f86d6', '#6aa0e6', '#215f9c', '#3586c9', '#9cc0e8',
                 '#36641a', '#41721d', '#4c8122', '#5a9029', '#6aa031', '#7cb13a', '#8cc046', '#9cd052',
                 '#4f7f86', '#5e9198', '#6599a0', '#9ccaca', '#f2d3b5', '#d8a888',
                 '#7d3657', '#9c4470', '#b85283', '#cc6a98', '#de7fac', '#ec98bf', '#f4a9cb', '#fcd6e8', '#e2a0b8',
                 # vegetação: pinheiro verde-azulado, copa da mata, plantas baixas, frutinhas e flores do mato
                 '#0f3a2c', '#16503a', '#1f6646', '#2b7c52', '#3f945e', '#5fae6c',
                 '#0c2614', '#12341a', '#184420', '#205628', '#2b6a30', '#3a7e38',
                 '#24501c', '#2f6422', '#3d7a28', '#4f9230', '#66aa3a', '#84c24a', '#a6d860',
                 '#d8402e', '#ff8a6a', '#f7d23a', '#ffe98a', '#e88a2a',
                 '#9a7040', '#ac8048', '#bc9052', '#c99e5c', '#d6ad68', '#e2bd78', '#86643a', '#2f6e2e', '#438a3c', '#58a44a']
    q = ARTE.quantize(n, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    cores = q.getpalette()[:n * 3]
    for h in destaques:
        cores += list(c(h)[:3])
    cores += [0, 0, 0] * (256 - len(cores) // 3)
    pal = Image.new('P', (1, 1))
    pal.putpalette(cores[:768])
    return pal


def tom_quente(r, g, b):
    """A luz da arte: dourada (mais vermelho/amarelo, menos azul) e verdes puxando para o oliva."""
    h, l, s_ = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    if 0.17 < h < 0.45:                       # verdes: só um toque mais quente (a grama da arte é verde vivo)
        h = h - (h - 0.22) * 0.1
    r2, g2, b2 = colorsys.hls_to_rgb(h, l, s_)
    azul = 0.5 < h < 0.78 and s_ > 0.25                # azuis (manto, água, colcha) ficam azuis
    k = 0.0 if azul else (1 - max(0, l - 0.7) / 0.3) if l > 0.7 else 1.0   # tons muito claros esquentam pouco
    return (min(255, int(r2 * 255 * (1 + 0.05 * k) + 6 * k)), min(255, int(g2 * 255 + 2 * k)), max(0, int(b2 * 255 * (1 - 0.14 * k))))


def texturizar(folha, pos):
    """Granulação suave + luz de cima à esquerda nas peças desenhadas (emendáveis: granulação periódica, sem degradê)."""
    px = folha.px
    for (grupo, nome, w, h, desc, tipo) in PECAS:
        if nome in DA_ARTE:
            continue
        x0, y0 = pos[nome][0] * T, pos[nome][1] * T
        W, H = w * T, h * T
        emenda = nome in EMENDAVEIS
        for y in range(H):
            for x in range(W):
                q = px[x0 + x, y0 + y]
                if not q[3]:
                    continue
                lx, ly = (x % 32, y % 32) if emenda else (x, y)
                k = (ruido(lx, ly, 32, 4, 71) - 0.5) * 16 + (hashf(lx, ly, 72) - 0.5) * 8
                if not emenda:
                    k += 10 - 20 * ((x / W) * 0.4 + (y / H) * 0.6)      # luz de cima à esquerda
                r, g, b = tom_quente(*q[:3])
                px[x0 + x, y0 + y] = (max(0, min(255, int(r + k))), max(0, min(255, int(g + k))), max(0, min(255, int(b + k * 0.8))), q[3])


def _espelhar(im, p):
    """Bordas espelhadas (p pixels) para o desfoque não puxar cor de fora do tile."""
    w, h = im.size
    g = Image.new('RGBA', (w + 2 * p, h + 2 * p))
    g.paste(im, (p, p))
    g.paste(im.crop((0, 0, p, h)).transpose(Image.FLIP_LEFT_RIGHT), (0, p))
    g.paste(im.crop((w - p, 0, w, h)).transpose(Image.FLIP_LEFT_RIGHT), (w + p, p))
    topo = g.crop((0, p, w + 2 * p, 2 * p)).transpose(Image.FLIP_TOP_BOTTOM)
    base = g.crop((0, h, w + 2 * p, h + p)).transpose(Image.FLIP_TOP_BOTTOM)
    g.paste(topo, (0, 0))
    g.paste(base, (0, h + p))
    return g


def pintura(im, modo=None):
    """Acabamento pintado da arte: relevo com luz de cima à esquerda, cores suavizadas e granulação leve.
    modo 'emenda': processa em volta de si mesmo (3x3); 'espelho': bordas espelhadas (tiles de borda e canto)."""
    w, h = im.size
    if modo == 'emenda':
        grande = Image.new('RGBA', (w * 3, h * 3))
        for j in range(3):
            for i in range(3):
                grande.paste(im, (i * w, j * h))
        return pintura(grande).crop((w, h, 2 * w, 2 * h))
    if modo == 'espelho':
        p = 6
        return pintura(_espelhar(im, p)).crop((p, p, p + w, p + h))
    E = 3
    alfa = im.getchannel('A')
    up = im.resize((w * E, h * E), Image.NEAREST)
    a_hard = up.getchannel('A')
    # desfoque "pré-multiplicado": só mistura cores de pixels que existem (nada de puxar para o preto)
    r, g, b = up.convert('RGB').split()
    from PIL import ImageChops
    rb = ImageChops.multiply(r, a_hard).filter(ImageFilter.GaussianBlur(1.3))
    gb = ImageChops.multiply(g, a_hard).filter(ImageFilter.GaussianBlur(1.3))
    bb = ImageChops.multiply(b, a_hard).filter(ImageFilter.GaussianBlur(1.3))
    ab = a_hard.filter(ImageFilter.GaussianBlur(1.3))
    lum = up.convert('RGB').convert('L').filter(ImageFilter.GaussianBlur(2.2))
    a_luz = a_hard.filter(ImageFilter.GaussianBlur(2.5))
    R_, G_, B_, A_, L_, AL = rb.load(), gb.load(), bb.load(), ab.load(), lum.load(), a_luz.load()
    RO, GO, BO = r.load(), g.load(), b.load()
    out = Image.new('RGB', up.size)
    O = out.load()
    W2, H2 = w * E, h * E
    for y in range(H2):
        for x in range(W2):
            a = A_[x, y]
            if a > 8:
                cr, cg, cb = R_[x, y] * 255 / a, G_[x, y] * 255 / a, B_[x, y] * 255 / a
            else:
                cr, cg, cb = RO[x, y], GO[x, y], BO[x, y]
            x0, y0, x1, y1 = max(0, x - 2), max(0, y - 2), min(W2 - 1, x + 2), min(H2 - 1, y + 2)
            relevo = (L_[x0, y0] - L_[x1, y1]) * 0.5 + (AL[x0, y0] - AL[x1, y1]) * 0.16   # luz de cima à esquerda
            O[x, y] = (max(0, min(255, int(cr + relevo))), max(0, min(255, int(cg + relevo))), max(0, min(255, int(cb + relevo * 0.85))))
    down = out.resize((w, h), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.2, percent=70, threshold=2))
    res = down.convert('RGBA')
    res.putalpha(alfa)
    return res


def pintar_pecas(folha, pos):
    for (grupo, nome, w, h, desc, tipo) in PECAS:
        if nome in DA_ARTE:
            continue
        x0, y0 = pos[nome][0] * T, pos[nome][1] * T
        caixa = (x0, y0, x0 + w * T, y0 + h * T)
        pedaco = folha.im.crop(caixa)
        if nome in EMENDAVEIS:
            # tile a tile: centro e variações emendam sozinhos; bordas e cantos com borda espelhada
            novo = Image.new('RGBA', pedaco.size)
            for j in range(h):
                for i in range(w):
                    cel = pedaco.crop((i * T, j * T, (i + 1) * T, (j + 1) * T))
                    centro = tipo != AUTOTILE or (i, j) in ((1, 1), (3, 0), (3, 1), (3, 2))
                    novo.paste(pintura(cel, 'emenda' if centro and tipo != 'pecas' else 'espelho'), (i * T, j * T))
            pedaco = novo
        else:
            pedaco = pintura(pedaco)
        folha.im.paste(pedaco, caixa[:2])
    folha.px = folha.im.load()


def vivo(r, g, b):
    """Cores mais vivas: verdes puxando para o verde-limão, terra e madeira mais quentes, azuis mais limpos,
    e um pouco mais de contraste. Aplicado na paleta final (vale para a folha inteira de uma vez)."""
    h, l, s_ = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    if 0.16 < h < 0.46 and s_ > 0.12:            # verdes
        h -= (h - 0.2) * 0.14
        s_ = min(1, s_ * 1.24)
        l = min(1, l * 1.05)
    elif 0.03 < h <= 0.16 and s_ > 0.15:         # amarelos, laranjas, terra, madeira, telhas
        s_ = min(1, s_ * 1.14)
        l = min(1, l * 1.02)
    elif 0.5 < h < 0.7 and s_ > 0.2:             # azuis (água, vitrais)
        s_ = min(1, s_ * 1.12)
    l = max(0, min(1, 0.5 + (l - 0.5) * 1.07))
    r2, g2, b2 = colorsys.hls_to_rgb(h, l, s_)
    return [int(r2 * 255), int(g2 * 255), int(b2 * 255)]


def unificar(folha, pos):
    pintar_pecas(folha, pos)
    texturizar(folha, pos)
    pal = paleta_da_arte()
    q = folha.im.convert('RGB').quantize(palette=pal, dither=Image.Dither.NONE)
    cores = q.getpalette()
    for i in range(0, len(cores) - 2, 3):
        cores[i:i + 3] = vivo(*cores[i:i + 3])
    q.putpalette(cores)
    rgb = q.convert('RGB')
    alfa = folha.im.getchannel('A')
    folha.im = Image.merge('RGBA', (*rgb.split(), alfa))
    folha.px = folha.im.load()


# ============================================================ montagem
def gerar():
    pos, linhas = empacotar()
    folha = Tela(COLS * T, linhas * T)

    def colocar(nome, tela):
        x, y, w, h = pos[nome]
        dx = max(0, (w * T - tela.w) // 2)              # desenho mais estreito que a célula: centralizado
        folha.colar(tela.im.crop((0, 0, min(tela.w, w * T), min(tela.h, h * T))), x * T + dx, y * T)

    def colocar_lista(nome, telas):
        x, y, w, h = pos[nome]
        for i, tt in enumerate(telas):
            folha.colar(tt.im, (x + (i % w)) * T, (y + i // w) * T)

    # --- chão de fora
    gr = []
    for v in range(16):
        tt = textura(mat_grama_tufos)
        detalhe_grama(tt, 0, 0, v)
        gr.append(tt)
    colocar_lista('grama', gr)
    colocar('caminho_pedra', autotile(mat_pedras, mat_grama_tufos, margem=6, contorno=c('#6e4a2c'), detalhe=detalhe_pedras))
    colocar('agua_rio', autotile_rio())
    colocar('terra_lote', autotile(mat_terra, mat_grama_tufos, margem=5, contorno=c('#4a2e18')))
    colocar_lista('canteiro_flores', [flor_canteiro(i) for i in range(4)])
    colocar_lista('ponte_madeira', [ponte(i) for i in range(3)])
    colocar_lista('cerca_viva', [cerca_viva(i) for i in range(4)])
    # --- pisos de dentro
    colocar_lista('piso_pedra_igreja', [piso_pedra(i) for i in range(4)])
    colocar_lista('marmore_presbiterio', [piso_marmore(i) for i in range(4)])
    colocar_lista('degrau_presbiterio', [degrau(i) for i in range(4)])
    colocar_lista('madeira_salao', [piso_madeira(i) for i in range(4)])
    colocar_lista('madeira_palco', [piso_madeira(i, escura=True) for i in range(4)])
    colocar('tapete_vermelho', autotile(mat_tapete_vermelho, None, margem=0, jitter=0, faixa=(4, c('#e0b548'), c('#8c6a1e')), estilo='tapete'))
    colocar('carpete_pastoral', autotile(mat_carpete, None, margem=0, jitter=0, faixa=(3, c('#3e6a70'), c('#2c5056')), estilo='tapete'))
    colocar('tapete_sala', autotile(mat_tapete_sala, None, margem=0, jitter=0, faixa=(4, c('#dcae4a'), c('#6e1f2b')), estilo='tapete'))
    # --- paredes
    colocar('parede_pedra_igreja', parede(mat_parede_pedra, lambda x, y: c('#c9b893') if y < 2 else c('#d8c7a4') if y < 10 else c('#a8977a')))
    colocar('parede_tijolo', parede(mat_parede_tijolo, lambda x, y: mat_parede_tijolo(x, y + 3) if y < 9 else c('#5a2e1e')))
    colocar('parede_reboco', parede(mat_parede_reboco, lambda x, y: c('#e6cfa2') if y < 4 else c('#8a5a32') if y < 10 else c('#4a2c18')))
    colocar('vitral', vitral_desenhado())
    colocar('vitral_lateral', vitral_lateral())
    colocar('janela', janela())
    colocar('porta_igreja', porta(3))
    colocar('porta_simples', porta(2))
    colocar('tapete_saida', tapete_saida())
    colocar('quadro_avisos', quadro_cortica())
    colocar('mural_palavra', mural())
    colocar('lousa', lousa())
    colocar('lousa_lateral', lousa(True))
    colocar('via_sacra', via_sacra())
    colocar('crucifixo_parede', crucifixo_casa())
    # --- igreja
    colocar('altar', altar())
    colocar('crucifixo_grande', crucifixo_grande())
    colocar('sacrario', sacrario())
    colocar('ambao', ambao())
    colocar('castical', castical())
    colocar('cadeira_presidencial', cadeira_presidencial())
    colocar('cadeira_acolito', cadeira('frente'))
    colocar('banco_igreja', banco_igreja())
    colocar_lista('banco_igreja_alto', [banco_igreja_alto(i) for i in range(3)])
    colocar('pia_batismal', pia_batismal())
    colocar('confessionario', confessionario())
    colocar('imagem_nossa_senhora', imagem())
    colocar('imagem_santo', imagem(santo=True))
    colocar('vaso_flores_altar', vaso_flores())
    # --- salas
    colocar_lista('cadeira', [cadeira(l) for l in ('frente', 'costas', 'esquerda', 'direita')])
    colocar_lista('cadeira_alta', [cadeira_alta('frente'), cadeira_alta('costas')])
    colocar('mesa', mesa3x3())
    colocar('mesa_toalha', mesa_toalha())
    colocar('estante_larga', estante(3, 2))
    colocar('estante', estante(1, 2))
    colocar('planta', planta(0))
    colocar('planta_2', planta(1))
    colocar('sofa', sofa())
    colocar('cama', cama())
    colocar('balcao_cozinha', balcao())
    colocar('fogao', fogao())
    colocar('oratorio', oratorio())
    colocar('livro_intencoes', livro_intencoes())
    colocar('palco_cortina', palco_cortina())
    colocar('caixa_som', caixa_som())
    colocar('bandeirinhas_parede', bandeirinhas_parede())
    colocar('placa_construcao', placa_construcao())
    # --- praça
    colocar('arvore_verde', arvore_desenhada())
    colocar('arvore_florida', arvore_desenhada(rosa=True))
    colocar('arvore_pequena', arvore_desenhada(64, 64))
    colocar_lista('moita', [moita(i) for i in range(3)])
    colocar('pinheiro', pinheiro_desenhado())
    colocar('arvore_copa_larga', arvore_desenhada(pal=[c('#2a5a1a'), c('#3c7422'), c('#548f2a'), c('#6ea834'), c('#8cc044'), c('#b2d85c')],
                                                  cachos=[(0.5, 0.34, 0.26), (0.24, 0.42, 0.21), (0.76, 0.4, 0.21), (0.38, 0.2, 0.19), (0.66, 0.22, 0.18),
                                                          (0.14, 0.32, 0.12), (0.86, 0.3, 0.12), (0.5, 0.5, 0.2), (0.32, 0.52, 0.14), (0.68, 0.52, 0.14)]))
    colocar_lista('plantas_baixas', [planta_baixa(i) for i in range(8)])
    colocar_lista('terra_caminho', [terra_caminho(i) for i in range(4)])
    colocar_lista('vitoria_regia', [vitoria_regia(i) for i in range(3)])
    colocar_lista('pedras_margem', [pedras_margem(i) for i in range(3)])
    colocar_lista('objetos', [objeto(i) for i in range(8)])
    colocar('copa_mata', autotile(mat_copa, mat_grama_tufos, margem=9, jitter=7, contorno=c('#08180c'), detalhe=detalhe_copa))
    colocar('poste', poste())
    colocar('banco_praca', banco_praca())
    colocar('cerca_madeira', cerca())
    colocar('quadro_avisos_praca', quadro_avisos_desenhado())
    colocar('imagem_maria_praca', maria_praca())
    colocar('gruta', gruta_desenhada())
    colocar('horta_canteiros', horta_desenhada())
    colocar('placa_lote', placa_lote())
    colocar('cadeado_lote', cadeado())
    # --- festas
    colocar('presepio_estabulo', presepio_estabulo())
    colocar_lista('presepio_figuras', [figura(f) for f in ('maria', 'jose', 'menino', 'pastor', 'boi', 'burro')])
    colocar_lista('reis_magos', [figura(f) for f in ('rei1', 'rei2', 'rei3')])
    colocar('arvore_natal', arvore_natal())
    colocar('luzes_natal', luzes_natal())
    colocar('coroa_advento', coroa_advento())
    colocar('cirio_pascal', cirio())
    colocar('veu_roxo', veu_roxo())
    colocar('flores_maria', flores_maria())
    colocar('bandeirinhas', bandeirinhas())
    colocar('barraca_festa', barraca(c('#e85d5d')))
    colocar_lista('flor_jardim', [flor_jardim(i) for i in range(4)])
    # --- prédios da praça (resolução natural da arte)
    colocar('igreja_fachada', igreja_desenhada())
    colocar('centro_pastoral_fachada', predio_quatro_aguas(288, 192, emblema='cruz', hera=True, banco=True))
    colocar('salao_fachada', predio_quatro_aguas(384, 224, emblema='coracao', tijolo=True, janelas=4, parede=104, porta=(46, 72)))
    # --- bairro
    for nome in ('casa_telhado_vermelho', 'casa_telhado_azul', 'casa_telhado_preto', 'casa_telhado_branco', 'padaria', 'catequese',
                 'biblioteca', 'acolhida', 'saude', 'capela', 'torre_sino', 'santuario', 'coreto', 'fonte', 'poco', 'horta_comunitaria',
                 'jardim_maria', 'campinho', 'lago_pesca', 'roda_gigante_base', 'roda_gigante_aro', 'obra_1', 'obra_2', 'obra_3'):
        tt = predio(nome)
        if tt:
            colocar(nome, tt)
    colocar('casa_mascara', casa_mascara())

    unificar(folha, pos)
    destino = os.path.join(RAIZ, 'public', 'img', 'tileset32')
    os.makedirs(destino, exist_ok=True)
    folha.im.save(os.path.join(destino, 'tileset.png'), optimize=True)
    # o mapa das posições vai junto, para o jogo
    with open(os.path.join(RAIZ, 'arte', 'tileset-32', 'tileset32.json')) as f:
        atlas = json.load(f)
    with open(os.path.join(destino, 'tileset.json'), 'w') as f:
        json.dump(atlas, f, ensure_ascii=False)
    # prévia ampliada
    folha.im.resize((folha.w * 2, folha.h * 2), Image.NEAREST).save(os.path.join(RAIZ, 'arte', 'tileset-32', 'previa.png'))
    print('tileset 32x32:', folha.w, 'x', folha.h)


if __name__ == '__main__':
    gerar()
