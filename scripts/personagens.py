#!/usr/bin/env python3
"""Personagens do visual Novo (32x64, 1 tile de largura por 2 de altura), desenhados pixel a pixel em camadas:
corpo (pele), rosto, cabelo, roupa, calça/saia e sapatos. 4 direções, 4 quadros de andar e poses
(sentado, rezando, acenando). Também os ministros da missa.

Uso: python3 scripts/personagens.py  ->  arte/personagens/prancha.png (amostra para aprovar)
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tileset32 import Tela, c, tom, OUT, OURO  # noqa: E402

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H = 32, 64
CONT = c('#2b1c14')

PELES = ['#f6d3b3', '#e8b48f', '#c98e62', '#a8693f', '#7d4a2a', '#5a3420']
CABELOS = ['#2b1d14', '#4a2e1a', '#7a4a24', '#b07a3a', '#e3c46b', '#a0462a', '#9a9a9a', '#f2f2f2']
CAMISAS = ['#d64545', '#3f7fd6', '#3fae5a', '#e0a32e', '#8a4fd6', '#f2f2f2', '#2e2e3a', '#e06aa0', '#2aa3a3', '#9c6b3f']
CALCAS = ['#2d3b5c', '#3b3b3b', '#6b4a2e', '#4d6b3a', '#7a7a8a']


def tons(hexcor):
    b = c(hexcor)
    return {'esc': tom(b, -48), 'som': tom(b, -24), 'base': b, 'luz': tom(b, 26), 'brilho': tom(b, 48)}


def personagem(pele=0, cabelo=0, penteado='curto', camisa=1, roupa='camiseta', calca=0, direcao='frente', quadro=0, pose=None,
               veste=None):
    """Desenha um quadro do personagem. direcao: frente, costas, esquerda, direita. quadro 0-3 (andar).
    pose: None, 'sentado', 'rezando', 'acenando'. veste: None ou dict (ministros: padre, diacono, coroinha)."""
    t = Tela(W, H)
    P = tons(PELES[pele])
    CB = tons(CABELOS[cabelo])
    CM = tons(CAMISAS[camisa])
    CL = tons(CALCAS[calca])
    lado = direcao in ('esquerda', 'direita')
    passo = [0, 1, 0, -1][quadro] if pose is None else 0       # perna da frente (andar)
    bob = 1 if (pose is None and quadro in (1, 3)) else 0     # sobe e desce ao andar
    sent = pose == 'sentado'
    oy = bob + (6 if sent else 0)                             # sentado: corpo mais baixo
    cx = 16

    # sombra no chão
    t.sombra_chao(cx, 61, 9, 2, 70)

    # ---------------- pernas e sapatos
    def perna(x, y0, comp, cor, sapato_dx=0):
        t.r(x - 1, y0, 6, comp + 1, CONT)
        t.r(x, y0, 4, comp, cor['base']); t.r(x, y0, 1, comp, cor['luz']); t.r(x + 3, y0, 1, comp, cor['som'])
        t.r(x - 1 + sapato_dx, y0 + comp - 1, 7, 4, CONT)
        t.r(x + sapato_dx, y0 + comp, 5, 2, c('#4a2c18')); t.r(x + sapato_dx, y0 + comp, 5, 1, c('#6e4626'))

    saia = roupa == 'vestido' or (veste is not None)
    if veste is None and not sent:
        if lado:
            d = 1 if direcao == 'direita' else -1
            perna(cx - 3 - passo * 3 * d, 48 + oy, 10, CL, d)
            perna(cx - 1 + passo * 3 * d, 48 + oy, 10, CL, d)
        else:
            perna(cx - 6, 48 + oy - (2 if passo > 0 else 0), 10, CL)      # perna que avança sobe
            perna(cx + 2, 48 + oy - (2 if passo < 0 else 0), 10, CL)
    elif sent and veste is None:
        # sentado: coxas para a frente, canelas para baixo
        for x in (cx - 6, cx + 2):
            t.r(x - 1, 46 + oy - 2, 6, 6, CONT); t.r(x, 46 + oy - 2, 4, 5, CL['base']); t.r(x, 46 + oy - 2, 4, 1, CL['luz'])
            t.r(x - 1, 50 + oy - 2, 6, 6, CONT); t.r(x, 50 + oy - 2, 4, 5, CL['som'])
            t.r(x - 1, 55 + oy - 2, 7, 3, CONT); t.r(x, 55 + oy - 2, 5, 2, c('#4a2c18'))

    # ---------------- tronco (camisa / vestes)
    ty0 = 31 + oy
    larg = 12 if lado else 16
    x0 = cx - larg // 2
    if veste:
        # túnica/alva até os pés, com casula/dalmática/sobrepeliz por cima
        alva = tons(veste.get('alva', '#f4f1ea'))
        for y in range(ty0, 61):
            k = (y - ty0) / (61 - ty0)
            hw = int(larg / 2 + k * 3)
            t.r(cx - hw - 1, y, hw * 2 + 2, 1, CONT)
            t.r(cx - hw, y, hw * 2, 1, alva['base'])
            t.p(cx - hw, y, alva['luz']); t.p(cx + hw - 1, y, alva['som'])
        t.r(cx - 6, 59, 12, 2, c('#4a2c18'))
        if veste['tipo'] == 'padre':
            cas = tons(veste['cor'])
            for y in range(ty0, 54):
                k = (y - ty0) / (54 - ty0)
                hw = int(larg / 2 + 2 + k * 3)
                t.r(cx - hw - 1, y, hw * 2 + 2, 1, CONT)
                t.r(cx - hw, y, hw * 2, 1, cas['base'])
                t.p(cx - hw, y, cas['luz']); t.p(cx - hw + 1, y, cas['luz']); t.p(cx + hw - 1, y, cas['som'])
            if not direcao == 'costas' or True:
                t.r(cx - 1, ty0 + 2, 2, 20, OURO[2]); t.r(cx - 5, ty0 + 6, 10, 2, OURO[2])     # cruz bordada
                t.r(cx - 1, ty0 + 2, 1, 20, OURO[3])
        elif veste['tipo'] == 'diacono':
            dal = tons(veste['cor'])
            for y in range(ty0, 52):
                t.r(x0 - 3, y, larg + 6, 1, CONT); t.r(x0 - 2, y, larg + 4, 1, dal['base']); t.p(x0 - 2, y, dal['luz'])
            t.r(x0 - 2, ty0 + 8, larg + 4, 2, OURO[2]); t.r(x0 - 2, ty0 + 16, larg + 4, 2, OURO[2])
            t.r(cx - 7, ty0, 2, 18, tom(dal['base'], 30))                                     # estola transversal
        elif veste['tipo'] == 'coroinha':
            bat = tons('#a4232d')
            for y in range(ty0, 59):
                k = (y - ty0) / (59 - ty0)
                hw = int(larg / 2 + k * 2)
                t.r(cx - hw - 1, y, hw * 2 + 2, 1, CONT); t.r(cx - hw, y, hw * 2, 1, bat['base']); t.p(cx - hw, y, bat['luz'])
            sob = tons('#fbfbf7')
            for y in range(ty0, ty0 + 15):
                k = (y - ty0) / 15
                hw = int(larg / 2 + 1 + k * 3)
                t.r(cx - hw - 1, y, hw * 2 + 2, 1, CONT); t.r(cx - hw, y, hw * 2, 1, sob['base']); t.p(cx + hw - 1, y, sob['som'])
            for x in range(cx - 8, cx + 8, 2):
                t.p(x, ty0 + 14, c('#d8d0c0'))
    else:
        # camisa
        t.r(x0 - 1, ty0, larg + 2, 18, CONT)
        for y in range(ty0 + 1, ty0 + 17):
            for x in range(x0, x0 + larg):
                cor = CM['base']
                if roupa == 'xadrez':
                    if (x // 2 + y // 2) % 2 == 0:
                        cor = CM['som']
                    if x % 4 == 0 or y % 4 == 0:
                        cor = CM['esc'] if (x % 4 == 0 and y % 4 == 0) else cor
                if x == x0:
                    cor = CM['luz']
                if x >= x0 + larg - 2:
                    cor = CM['som']
                t.p(x, y, cor)
        t.r(x0 + 1, ty0 + 1, larg - 2, 1, CM['brilho'])
        t.p(x0 - 1, ty0, (0, 0, 0, 0)); t.p(x0 + larg, ty0, (0, 0, 0, 0)); t.p(x0, ty0, CONT); t.p(x0 + larg - 1, ty0, CONT)   # ombros redondos
        t.r(x0, ty0 + 12, larg, 1, CM['som'])                                                         # dobra na cintura
        if not lado and direcao != 'costas':
            if roupa == 'moletom':
                t.r(x0 + 3, ty0 + 11, larg - 6, 4, CM['som']); t.r(x0 + 3, ty0 + 11, larg - 6, 1, CM['esc'])   # bolso
                t.r(cx - 4, ty0 + 1, 8, 3, CM['som']); t.r(cx - 3, ty0 + 1, 6, 1, CM['esc'])                # capuz na nuca
                t.p(cx - 2, ty0 + 5, c('#f2f2f2')); t.p(cx + 1, ty0 + 5, c('#f2f2f2'))                    # cordões
            else:
                t.r(cx - 3, ty0 + 1, 6, 2, P['base']); t.r(cx - 2, ty0 + 3, 4, 1, P['som'])               # gola
        if roupa == 'moletom' and direcao == 'costas':
            t.r(x0 + 2, ty0, larg - 4, 4, CM['som'])                                                   # capuz
        if roupa == 'vestido':
            for y in range(ty0 + 15, 56 + oy):
                k = (y - ty0 - 15) / max(1, 56 + oy - ty0 - 15)
                hw = int(larg / 2 + k * 4)
                t.r(cx - hw - 1, y, hw * 2 + 2, 1, CONT); t.r(cx - hw, y, hw * 2, 1, CM['base'])
                t.p(cx - hw, y, CM['luz']); t.p(cx + hw - 1, y, CM['som'])
                if y % 4 == 0:
                    t.p(cx - hw // 2, y, CM['som']); t.p(cx + hw // 2, y, CM['som'])
            t.r(x0, ty0 + 14, larg, 2, CM['esc'])                                                      # cinto

    # ---------------- braços e mãos
    curta = veste is None and roupa in ('camiseta', 'vestido')

    def braco(x, y0, comp, cor_m, mao=True):
        t.r(x - 1, y0, 5, comp + 1, CONT)
        t.r(x, y0, 3, comp, cor_m['base']); t.r(x, y0, 1, comp, cor_m['luz'])
        if curta:                                   # manga curta: antebraço de pele
            t.r(x - 1, y0 + 5, 5, 1, CONT)
            t.r(x, y0 + 6, 3, comp - 6, P['base']); t.r(x, y0 + 6, 1, comp - 6, P['luz']); t.r(x + 2, y0 + 6, 1, comp - 6, P['som'])
        if mao:
            t.r(x - 1, y0 + comp - 1, 5, 4, CONT); t.r(x, y0 + comp, 3, 2, P['base']); t.p(x, y0 + comp, P['luz'])

    manga = tons(veste['cor']) if veste and veste['tipo'] in ('padre', 'diacono') else tons('#fbfbf7') if veste else CM
    if pose == 'rezando':
        for x in (cx - 7, cx + 4):
            braco(x, ty0 + 1, 7, manga, mao=False)
        t.r(cx - 3, ty0 + 6, 6, 7, CONT); t.r(cx - 2, ty0 + 6, 4, 6, P['base']); t.r(cx - 2, ty0 + 6, 1, 6, P['luz']); t.r(cx, ty0 + 6, 1, 6, P['som'])
    elif pose == 'acenando':
        braco(x0 - 3, ty0 + 1, 12, manga)
        t.r(x0 + larg - 1, ty0 - 8, 5, 10, CONT); t.r(x0 + larg, ty0 - 8, 3, 9, manga['base'])
        t.r(x0 + larg - 1, ty0 - 13, 6, 6, CONT); t.r(x0 + larg, ty0 - 12, 4, 4, P['base']); t.p(x0 + larg, ty0 - 12, P['luz'])
    elif lado:
        d = 1 if direcao == 'direita' else -1
        braco(cx - 1 + passo * d * 3, ty0 + 1, 12, manga)
    else:
        sw = passo if pose is None else 0
        braco(x0 - 3, ty0 + 1 + max(0, sw) * 2, 12 - max(0, sw), manga)
        braco(x0 + larg, ty0 + 1 + max(0, -sw) * 2, 12 - max(0, -sw), manga)

    # ---------------- cabeça (redonda, queixo mais estreito, luz em cima à esquerda)
    hy = 12 + oy
    d = 1 if direcao == 'direita' else -1 if direcao == 'esquerda' else 0
    hcx = cx + d                                   # de lado, a cabeça avança um pouco para onde olha
    RX, RY = 9.0, 9.6
    def dentro_cabeca(x, y):
        dx = (x + 0.5 - hcx) / RX
        dy = (y + 0.5 - (hy + RY)) / RY
        if dy > 0.35:                              # afina no queixo
            dx /= (1 - (dy - 0.35) * 0.55)
        return dx * dx + dy * dy
    t.r(cx - 2, ty0 - 3, 4, 4, CONT); t.r(cx - 1, ty0 - 3, 2, 4, P['som'])                     # pescoço
    for y in range(hy - 1, hy + 21):
        for x in range(hcx - 11, hcx + 11):
            v = dentro_cabeca(x, y)
            if v > 1.0:
                continue
            dx = (x + 0.5 - hcx) / RX; dy = (y + 0.5 - (hy + RY)) / RY
            if v > 0.84:
                cor = CONT
            elif dx - dy * 0.3 < -0.45 and dy < 0.3:
                cor = P['luz']
            elif dx * (1 if d >= 0 else -1) > 0.55 or dy > 0.62:
                cor = P['som']
            else:
                cor = P['base']
            t.p(x, y, cor)
    if not lado:                                   # orelhas
        for ex, sx in ((hcx - 10, 1), (hcx + 9, -1)):
            t.r(ex, hy + 9, 2, 4, CONT); t.r(ex + (1 if sx > 0 else 0), hy + 10, 1, 2, P['som'])
    else:
        ex = hcx - 2 * d - (1 if d > 0 else 0)
        t.r(ex, hy + 9, 3, 4, CONT); t.r(ex + 1, hy + 10, 1, 2, P['som'])

    # ---------------- rosto
    if direcao == 'frente':
        fechados = pose == 'rezando'
        for ex in (hcx - 5, hcx + 3):
            if fechados:
                t.r(ex, hy + 11, 3, 1, CONT); t.p(ex + 1, hy + 12, CONT) if False else None
            else:
                t.r(ex, hy + 9, 2, 4, CONT); t.p(ex, hy + 9, c('#ffffff')); t.p(ex + 1, hy + 12, c('#4a3428'))
            t.r(ex - (1 if ex < hcx else 0), hy + 7, 3, 1, tom(CB['base'], -10))                  # sobrancelha
        t.r(hcx - 8, hy + 14, 3, 1, c('#f08a8a')); t.r(hcx + 5, hy + 14, 3, 1, c('#f08a8a'))     # bochechas
        t.r(hcx - 1, hy + 15, 2, 1, tom(P['som'], -40))                                          # boca
    elif lado:
        ex = hcx + 4 * d - (1 if d < 0 else 0)
        t.r(ex, hy + 9, 2, 4, CONT); t.p(ex + (1 if d > 0 else 0), hy + 9, c('#ffffff'))
        t.r(ex - (1 if d > 0 else -1), hy + 7, 3, 1, tom(CB['base'], -10))
        nx = hcx + 9 * d - (1 if d < 0 else 0)
        t.p(nx, hy + 11, CONT); t.p(nx - d, hy + 11, P['base'])                                    # nariz
        t.r(hcx + 5 * d - (1 if d < 0 else 0), hy + 14, 2, 1, c('#f08a8a'))
        t.p(hcx + 7 * d - (1 if d < 0 else 0), hy + 15, tom(P['som'], -40))

    # ---------------- cabelo (forma de capacete com brilho, franja recortada, nuca)
    def cobre(x, y, alt, nuca=False):
        v = dentro_cabeca(x, y)
        if v > 1.06:
            return False
        if y < hy + alt:
            return True
        if lado and nuca:                          # de lado: o cabelo cobre a parte de trás da cabeça
            return (x + 0.5 - hcx) * d < -1 and y < hy + 15
        return False

    def pintar_cabelo(alt, nuca=True, franja=True):
        for y in range(hy - 2, hy + 22):
            for x in range(hcx - 12, hcx + 12):
                if not cobre(x, y, alt, nuca):
                    continue
                v = dentro_cabeca(x, y)
                dx = (x + 0.5 - hcx) / RX; dy = (y + 0.5 - (hy + RY)) / RY
                cor = CB['base']
                if v > 0.86:
                    cor = CONT
                elif -0.75 < dx < -0.05 and -0.85 < dy < -0.55:
                    cor = CB['brilho']                                    # brilho curvo
                elif dx < -0.3 and dy < -0.2:
                    cor = CB['luz']
                elif dy > -0.15 or dx > 0.55:
                    cor = CB['som']
                if (x - hcx) % 5 == 0 and cor == CB['base'] and y > hy + 2:
                    cor = CB['som']                                       # mechas
                t.p(x, y, cor)
        if franja and direcao == 'frente':                                # franja recortada em pontas
            for x in range(hcx - 7, hcx + 7):
                ponta = 1 + ((x - hcx + 7) % 4 == 1)
                for k in range(ponta):
                    t.p(x, hy + alt + k, CB['som'] if k else CB['base'])
                t.p(x, hy + alt + ponta, CONT) if (x - hcx + 7) % 4 == 1 else None

    padre = veste and veste['tipo'] == 'padre'
    if direcao == 'costas' and penteado != 'careca':
        alt_c = 16 if not padre else 13
        for y in range(hy - 2, hy + alt_c + 3):
            for x in range(hcx - 12, hcx + 12):
                v = dentro_cabeca(x, y)
                if v > 1.06 or y > hy + alt_c:
                    continue
                dx = (x + 0.5 - hcx) / RX; dy = (y + 0.5 - (hy + RY)) / RY
                cor = CONT if v > 0.86 else CB['brilho'] if (-0.7 < dx < 0 and -0.85 < dy < -0.55) else CB['luz'] if dx < -0.3 and dy < 0 else CB['som'] if dx > 0.5 or dy > 0.4 else CB['base']
                if (x - hcx) % 4 == 0 and cor == CB['base']:
                    cor = CB['som']
                t.p(x, y, cor)
        t.r(hcx - 8, hy + alt_c, 16, 1, CONT)
    elif padre:
        pintar_cabelo(5, franja=False)
    elif penteado == 'careca':
        t.r(hcx - 4, hy + 2, 4, 2, P['brilho']); t.p(hcx - 5, hy + 4, P['brilho'])
    else:
        pintar_cabelo({'curto': 6, 'franja': 8, 'cacheado': 6, 'longo': 6, 'rabo': 6, 'coque': 6, 'trancas': 6}.get(penteado, 6),
                      franja=penteado in ('curto', 'franja', 'longo', 'rabo', 'trancas'))
    if penteado == 'cacheado' and not padre:
        for x in range(hcx - 10, hcx + 10, 3):
            yy = hy - 2 + (0 if (x // 3) % 2 else 1)
            t.r(x, yy, 4, 3, CONT); t.r(x + 1, yy + 1, 2, 2, CB['base']); t.p(x + 1, yy + 1, CB['luz'])
        if not lado and direcao != 'costas':
            for sx in (hcx - 11, hcx + 8):
                for y in range(hy + 3, hy + 12, 3):
                    t.r(sx, y, 3, 3, CONT); t.p(sx + 1, y + 1, CB['base'])
    if penteado == 'longo' and not padre:
        for x in ((hcx - 11, hcx + 8) if not lado else ((hcx - 9 * d - (2 if d > 0 else 0)),)):
            t.r(x, hy + 6, 4, 18, CONT); t.r(x + 1, hy + 6, 2, 17, CB['base']); t.r(x + 1, hy + 6, 1, 17, CB['luz'])
            t.r(x + 1, hy + 22, 2, 1, CB['som'])
        if direcao == 'costas':                    # cabelo comprido caindo nas costas, afinando em pontas
            for y in range(hy + 14, hy + 27):
                k = (y - hy - 14) / 13
                hw = int(9 - k * 3)
                for x in range(hcx - hw, hcx + hw):
                    borda = x in (hcx - hw, hcx + hw - 1) or (y == hy + 26)
                    ponta = y > hy + 23 and (x - hcx) % 3 == 0
                    if ponta:
                        continue
                    t.p(x, y, CONT if borda else CB['som'] if (x - hcx) % 3 == 1 else CB['base'])
    if penteado == 'rabo' and not padre:
        rx = hcx - 2 if direcao in ('costas', 'frente') else hcx - 11 * d - (3 if d > 0 else 0)
        if direcao != 'frente':
            t.r(rx, hy + 6, 5, 14, CONT); t.r(rx + 1, hy + 6, 3, 13, CB['base']); t.r(rx + 1, hy + 6, 1, 13, CB['luz'])
        t.r(rx, hy + 5, 5, 2, c('#e8476a')) if direcao != 'frente' else t.r(hcx + 6, hy + 2, 3, 3, c('#e8476a'))
    if penteado == 'coque' and not padre:
        t.elipse(hcx, hy - 2, 5, 4, CB['base'], CONT); t.p(hcx - 2, hy - 4, CB['luz'])
    if penteado == 'trancas' and not padre:
        for x in ((hcx - 11, hcx + 8) if not lado else ((hcx - 9 * d - (2 if d > 0 else 0)),)):
            for y in range(hy + 9, hy + 25, 3):
                t.r(x, y, 4, 3, CONT); t.r(x + 1, y, 2, 2, CB['base']); t.p(x + 1, y, CB['luz'])
            t.r(x, hy + 25, 4, 2, c('#e8476a'))
    return t


# ============================================================ prancha
def prancha():
    pessoas = [
        dict(nome='Ana', pele=0, cabelo=3, penteado='longo', camisa=7, roupa='vestido', calca=0),
        dict(nome='Pedro', pele=2, cabelo=0, penteado='curto', camisa=1, roupa='camiseta', calca=0),
        dict(nome='Júlia', pele=4, cabelo=0, penteado='cacheado', camisa=3, roupa='moletom', calca=1),
        dict(nome='Lucas', pele=1, cabelo=5, penteado='franja', camisa=2, roupa='xadrez', calca=2),
        dict(nome='Maria', pele=3, cabelo=1, penteado='trancas', camisa=8, roupa='camiseta', calca=4),
        dict(nome='José', pele=5, cabelo=6, penteado='careca', camisa=9, roupa='xadrez', calca=3),
    ]
    ministros = [
        ('Padre (Advento)', dict(veste={'tipo': 'padre', 'cor': '#6a3a8a'}, pele=1, cabelo=6)),
        ('Padre (Natal)', dict(veste={'tipo': 'padre', 'cor': '#f4efe4'}, pele=3, cabelo=0)),
        ('Diácono', dict(veste={'tipo': 'diacono', 'cor': '#3f8a4a'}, pele=2, cabelo=1, penteado='curto')),
        ('Coroinha', dict(veste={'tipo': 'coroinha'}, pele=0, cabelo=4, penteado='curto')),
    ]
    colunas = [('frente', 0, None), ('frente', 1, None), ('frente', 3, None), ('costas', 0, None), ('esquerda', 0, None),
               ('esquerda', 1, None), ('direita', 0, None), ('direita', 3, None), ('frente', 0, 'sentado'), ('frente', 0, 'rezando'), ('frente', 0, 'acenando')]
    titulos = ['frente', 'andando', 'andando', 'costas', 'esquerda', 'andando', 'direita', 'andando', 'sentado', 'rezando', 'acenando']
    E = 3
    cel_w, cel_h = (W + 8) * E, (H + 6) * E
    lab = 110
    linhas = len(pessoas) + len(ministros)
    img = Image.new('RGB', (lab + cel_w * len(colunas), 40 + cel_h * linhas), (52, 40, 30))
    d = ImageDraw.Draw(img)
    try:
        fonte = ImageFont.truetype('/usr/share/fonts/google-noto-vf/NotoSans[wght].ttf', 14)
    except OSError:
        fonte = ImageFont.load_default()
    for i, tt in enumerate(titulos):
        d.text((lab + i * cel_w + 8, 12), tt, fill=(255, 225, 160), font=fonte)
    todas = [(p['nome'], {k: v for k, v in p.items() if k != 'nome'}) for p in pessoas] + ministros
    for j, (nome, args) in enumerate(todas):
        y0 = 40 + j * cel_h
        d.rectangle([0, y0, img.width, y0 + cel_h - 2], fill=(74, 120, 52) if j % 2 == 0 else (68, 112, 48))
        d.text((8, y0 + cel_h // 2 - 8), nome, fill=(255, 245, 220), font=fonte)
        for i, (dirc, q, pose) in enumerate(colunas):
            if args.get('veste') and pose == 'sentado':
                continue
            p = personagem(direcao=dirc, quadro=q, pose=pose, **args)
            sp = p.im.resize((W * E, H * E), Image.NEAREST)
            img.paste(sp, (lab + i * cel_w + 4 * E, y0 + 3 * E), sp)
    destino = os.path.join(RAIZ, 'arte', 'personagens')
    os.makedirs(destino, exist_ok=True)
    img.save(os.path.join(destino, 'prancha.png'))
    print('prancha:', img.size)


if __name__ == '__main__':
    prancha()
