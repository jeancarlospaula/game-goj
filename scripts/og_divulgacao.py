#!/usr/bin/env python3
"""Imagens da página de divulgação a partir de uma foto do jogo (a praça à noite, 3000x1425 ou parecido):
- public/conheca/praca-noite.webp (2400x1140): fundo do topo e do fim da página
- public/og.png (1200x630): imagem de compartilhamento (WhatsApp etc.), com o nome do jogo e o botão, em letras pixeladas

Uso: python3 scripts/og_divulgacao.py caminho/da/foto.png
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFont

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTE = '/usr/share/fonts/google-noto-vf/NotoSans[wght].ttf'


def texto_pixelado(txt, px, escala, cor, sombra=(40, 22, 10, 255), peso=800):
    """Escreve pequeno, sem suavizar, e amplia sem borrar: parece letra de pixel art."""
    f = ImageFont.truetype(FONTE, px)
    try:
        f.set_variation_by_axes([peso])
    except Exception:
        pass
    bb = f.getbbox(txt)
    w, h = bb[2] - bb[0] + 4, bb[3] - bb[1] + 4
    m = Image.new('L', (w, h), 0)
    ImageDraw.Draw(m).text((2 - bb[0], 2 - bb[1]), txt, font=f, fill=255)
    m = m.point(lambda v: 255 if v > 110 else 0)
    out = Image.new('RGBA', (w + 1, h + 1), (0, 0, 0, 0))
    out.paste(Image.new('RGBA', (w, h), sombra), (1, 1), m)
    out.paste(Image.new('RGBA', (w, h), cor), (0, 0), m)
    return out.resize(((w + 1) * escala, (h + 1) * escala), Image.NEAREST)


def gerar(foto):
    src = Image.open(foto).convert('RGB')
    src.resize((2400, 1140), Image.LANCZOS).save(os.path.join(RAIZ, 'public', 'conheca', 'praca-noite.webp'), quality=80, method=6)

    w, h = src.size
    ch = int(w / (1200 / 630))
    topo = (h - ch) // 4
    im = src.crop((0, topo, w, topo + ch)).resize((1200, 630), Image.LANCZOS).convert('RGBA')
    sombra = Image.new('RGBA', im.size, (0, 0, 0, 0))
    g = ImageDraw.Draw(sombra)
    for x in range(1200):                                   # lado esquerdo escurecido para o texto
        g.line([(x, 0), (x, 630)], fill=(14, 10, 24, int(215 * max(0, min(1, (760 - x) / 420)))))
    im = Image.alpha_composite(im, sombra)
    poe = lambda t, x, y: im.alpha_composite(t, (x, y))
    poe(texto_pixelado('SERVOS', 20, 7, (246, 200, 90, 255)), 52, 40)
    poe(texto_pixelado('REZAR E CONSTRUIR', 12, 4, (255, 250, 240, 255)), 58, 232)
    poe(texto_pixelado('JUNTOS, TODO DIA', 12, 4, (255, 250, 240, 255)), 58, 292)
    d = ImageDraw.Draw(im)
    d.rectangle([58, 388, 616, 470], fill=(40, 22, 10, 255))
    d.rectangle([52, 382, 610, 462], fill=(214, 72, 58, 255))
    d.rectangle([52, 382, 610, 390], fill=(236, 110, 92, 255))
    for i in range(9):                                      # triângulo de "play" em pixels grossos
        larg = (i if i < 5 else 8 - i) * 6 + 3
        d.rectangle([86, 400 + i * 4, 86 + larg, 403 + i * 4], fill=(120, 30, 24, 255))
        d.rectangle([84, 398 + i * 4, 84 + larg, 401 + i * 4], fill=(255, 244, 224, 255))
    poe(texto_pixelado('JOGUE AGORA!', 12, 4, (255, 244, 224, 255), sombra=(120, 30, 24, 255)), 132, 392)
    poe(texto_pixelado('GAME.GOJCORACAODEMARIA.COM', 9, 3, (246, 200, 90, 255)), 58, 520)
    poe(texto_pixelado('GRÁTIS · CELULAR OU COMPUTADOR', 9, 3, (235, 230, 220, 255)), 58, 566)
    # até 256 cores: fica leve (o WhatsApp não mostra a prévia de imagens muito pesadas)
    im.convert('RGB').quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(
        os.path.join(RAIZ, 'public', 'og.png'), optimize=True)
    for n in ('public/conheca/praca-noite.webp', 'public/og.png'):
        print(n, os.path.getsize(os.path.join(RAIZ, n)) // 1024, 'KB')


if __name__ == '__main__':
    gerar(sys.argv[1])
