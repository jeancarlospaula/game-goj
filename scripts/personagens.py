#!/usr/bin/env python3
"""Prancha de amostra dos personagens do visual Novo (32x64). O desenho fica no próprio jogo
(public/js/personagens.js); este script pede os quadros a ele (scripts/prancha_personagens.mjs) e monta a imagem.

Uso: python3 scripts/personagens.py  ->  arte/personagens/prancha.png
"""
import base64
import json
import os
import subprocess
from PIL import Image, ImageDraw, ImageFont

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H = 32, 64

PESSOAS = [
    ('Ana', dict(pele=0, cabelo=3, penteado='longo', camisa=7, roupa='vestido', calca=0)),
    ('Pedro', dict(pele=2, cabelo=0, penteado='curto', camisa=1, roupa='camiseta', calca=0)),
    ('Júlia', dict(pele=4, cabelo=0, penteado='cacheado', camisa=3, roupa='moletom', calca=1)),
    ('Lucas', dict(pele=1, cabelo=5, penteado='franja', camisa=2, roupa='xadrez', calca=2)),
    ('Maria', dict(pele=3, cabelo=1, penteado='trancas', camisa=8, roupa='camiseta', calca=4, acc='terco')),
    ('José', dict(pele=5, cabelo=6, penteado='careca', camisa=9, roupa='xadrez', calca=3)),
    ('Padre (Advento)', dict(veste={'tipo': 'padre', 'cor': '#6a3a8a'}, pele=1, cabelo=6)),
    ('Padre (Natal)', dict(veste={'tipo': 'padre', 'cor': '#f4efe4'}, pele=3, cabelo=0)),
    ('Diácono', dict(veste={'tipo': 'diacono', 'cor': '#3f8a4a'}, pele=2, cabelo=1)),
    ('Coroinha', dict(veste={'tipo': 'coroinha'}, pele=0, cabelo=4)),
]
COLUNAS = [('frente', 0, None, 'frente'), ('frente', 1, None, 'andando'), ('frente', 3, None, 'andando'),
           ('costas', 0, None, 'costas'), ('costas', 1, None, 'andando'), ('esquerda', 0, None, 'esquerda'),
           ('esquerda', 1, None, 'andando'), ('direita', 0, None, 'direita'), ('direita', 3, None, 'andando'),
           ('frente', 0, 'sentado', 'sentado'), ('frente', 0, 'rezando', 'rezando'), ('frente', 0, 'acenando', 'acenando')]


def prancha():
    pedidos = [[args, dirc, q, pose] for _, args in PESSOAS for dirc, q, pose, _ in COLUNAS]
    r = subprocess.run(['node', os.path.join(RAIZ, 'scripts', 'prancha_personagens.mjs')], input=json.dumps(pedidos),
                       capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(r.stderr)
    quadros = [Image.frombytes('RGBA', (W, H), base64.b64decode(b)) for b in json.loads(r.stdout)['quadros']]
    E = 3
    cel_w, cel_h = (W + 8) * E, (H + 6) * E
    lab = 120
    img = Image.new('RGB', (lab + cel_w * len(COLUNAS), 40 + cel_h * len(PESSOAS)), (52, 40, 30))
    d = ImageDraw.Draw(img)
    try:
        fonte = ImageFont.truetype('/usr/share/fonts/google-noto-vf/NotoSans[wght].ttf', 14)
    except OSError:
        fonte = ImageFont.load_default()
    for i, col in enumerate(COLUNAS):
        d.text((lab + i * cel_w + 8, 12), col[3], fill=(255, 225, 160), font=fonte)
    k = 0
    for j, (nome, args) in enumerate(PESSOAS):
        y0 = 40 + j * cel_h
        d.rectangle([0, y0, img.width, y0 + cel_h - 2], fill=(74, 120, 52) if j % 2 == 0 else (68, 112, 48))
        d.text((8, y0 + cel_h // 2 - 8), nome, fill=(255, 245, 220), font=fonte)
        for i in range(len(COLUNAS)):
            sp = quadros[k].resize((W * E, H * E), Image.NEAREST)
            k += 1
            img.paste(sp, (lab + i * cel_w + 4 * E, y0 + 3 * E), sp)
    destino = os.path.join(RAIZ, 'arte', 'personagens')
    os.makedirs(destino, exist_ok=True)
    img.save(os.path.join(destino, 'prancha.png'))
    print('prancha:', img.size)


if __name__ == '__main__':
    prancha()
