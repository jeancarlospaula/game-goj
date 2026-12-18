#!/usr/bin/env python3
"""Gera o tileset do visual Novo a partir das artes de referência (arte/referencia/).

Recorta cada peça (prédios, casas, árvores, enfeites da praça, móveis dos interiores e texturas de chão),
reduz para a escala do jogo (metade: um pixel da arte vira ~1 pixel do jogo, e uma casa fica com 64 px,
o tamanho de um lote), reduz a paleta para ficar com cara de pixel art, tira o fundo dos prédios
e torna as texturas de chão emendáveis (repetem sem costura).

Saída:
  public/img/tileset/tileset.png   folha com todas as peças (fundo transparente)
  public/img/tileset/tileset.json  nome -> { x, y, w, h, grupo }
  arte/tileset-previa.png          prévia ampliada, agrupada e com os nomes

Uso: python3 scripts/tileset.py
"""
import colorsys
import json
import os
from collections import deque
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = os.path.join(RAIZ, 'arte', 'referencia')
FONTES = {
    'A': Image.open(os.path.join(REF, 'cidade-e-interiores.webp')).convert('RGB'),
    'B': Image.open(os.path.join(REF, 'paineis.jpg')).convert('RGB'),
}
ESCALA = 0.5

# nome, fonte, caixa na arte (x0, y0, x1, y1), grupo, opções
PECAS = [
    # prédios (fundo removido)
    ('igreja', 'A', (600, 30, 936, 286), 'predios', {'fundo': True}),
    ('centro_pastoral', 'B', (470, 50, 760, 240), 'predios', {'fundo': True}),
    ('salao_paroquial', 'B', (820, 25, 1190, 250), 'predios', {'fundo': True}),
    ('casa_azul', 'A', (995, 278, 1135, 412), 'predios', {'fundo': True}),
    ('casa_preta', 'A', (1180, 278, 1320, 412), 'predios', {'fundo': True, 'escuro': True}),
    ('casa_branca', 'A', (1365, 278, 1505, 412), 'predios', {'fundo': True}),
    # natureza
    ('arvore_rosa', 'A', (50, 0, 170, 110), 'natureza', {'fundo': True}),
    ('arvore_rosa_grande', 'A', (880, 800, 1000, 945), 'natureza', {'fundo': True}),
    ('arvore_verde', 'A', (95, 135, 210, 250), 'natureza', {'copa': True}),
    # praça e bairro
    ('poste', 'A', (448, 335, 478, 410), 'praca', {'fundo': True, 'escuro': True}),
    ('banco', 'A', (1290, 885, 1355, 945), 'praca', {}),
    ('maria_praca', 'A', (685, 330, 840, 450), 'praca', {}),
    ('quadro_avisos', 'A', (548, 340, 640, 420), 'praca', {'fundo': True}),
    ('gruta', 'A', (1370, 805, 1460, 960), 'praca', {'fundo': True}),
    ('cerca', 'A', (1125, 395, 1265, 435), 'praca', {}),
    ('ponte', 'A', (1130, 80, 1180, 185), 'praca', {}),
    ('ponte_arco', 'A', (1050, 880, 1195, 965), 'praca', {}),
    ('horta', 'A', (1215, 5, 1310, 60), 'praca', {}),
    # chão (32x32 do jogo = 2x2 tiles, emendável)
    ('grama', 'A', (40, 176, 104, 240), 'chao', {'emenda': True}),
    ('grama_flores', 'A', (330, 150, 394, 214), 'chao', {'emenda': True}),
    ('pedras', 'A', (515, 135, 579, 199), 'chao', {'emenda': True}),
    ('agua', 'A', (1240, 112, 1304, 176), 'chao', {'emenda': True}),
    ('piso_madeira', 'A', (600, 640, 664, 704), 'chao', {'emenda': True}),
    ('piso_pedra_igreja', 'A', (470, 690, 502, 722), 'chao', {'emenda': True}),
    ('tapete_vermelho', 'A', (245, 690, 277, 722), 'chao', {}),
    # igreja (interior)
    ('vitral', 'A', (110, 490, 150, 562), 'igreja', {}),
    ('crucifixo', 'A', (248, 485, 292, 548), 'igreja', {}),
    ('altar', 'A', (205, 540, 330, 622), 'igreja', {}),
    ('imagem_maria', 'A', (22, 532, 62, 602), 'igreja', {}),
    ('imagem_santo', 'A', (478, 532, 518, 602), 'igreja', {}),
    ('vaso_flores', 'A', (88, 555, 132, 612), 'igreja', {}),
    ('banco_igreja', 'A', (85, 676, 222, 706), 'igreja', {}),
    # centro de pastoral (interior)
    ('estante', 'A', (590, 505, 702, 572), 'pastoral', {}),
    ('mesa_reuniao', 'A', (695, 600, 856, 705), 'pastoral', {}),
    ('planta', 'A', (573, 700, 615, 752), 'pastoral', {}),
    # salão (interior)
    ('mesa_salao', 'A', (1078, 540, 1182, 602), 'salao', {}),
    ('mesinha_salao', 'A', (1088, 602, 1162, 665), 'salao', {}),
    ('cortina_palco', 'A', (1100, 690, 1200, 752), 'salao', {}),
    ('caixa_som', 'A', (1048, 688, 1078, 742), 'salao', {}),
    ('bandeirinhas', 'A', (1290, 472, 1410, 520), 'salao', {}),
    # casa (interior)
    ('cama', 'A', (72, 880, 152, 962), 'casa', {}),
    ('lareira', 'A', (348, 832, 406, 918), 'casa', {}),
    ('fogao', 'A', (440, 828, 486, 908), 'casa', {}),
    ('estante_casa', 'A', (254, 838, 306, 918), 'casa', {}),
    ('escrivaninha', 'A', (152, 855, 250, 918), 'casa', {}),
    ('mesa_casa', 'A', (330, 918, 442, 1002), 'casa', {}),
    ('tapete_casa', 'A', (170, 928, 282, 990), 'casa', {}),
    ('cruz_parede', 'A', (98, 848, 136, 896), 'casa', {}),
    ('porta_casa', 'A', (33, 848, 77, 928), 'casa', {}),
]


def pixel_art(img, cores=48):
    """Reduz para a escala do jogo e limita a paleta (sem pontilhado)."""
    w, h = img.size
    p = img.resize((max(1, round(w * ESCALA)), max(1, round(h * ESCALA))), Image.LANCZOS)
    p = p.filter(ImageFilter.UnsharpMask(radius=1, percent=60, threshold=2))
    return p.quantize(colors=cores, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')


def emendavel(img):
    """Torna a textura repetível: mistura com uma cópia deslocada meia volta, com máscara em losango."""
    w, h = img.size
    deslocada = ImageChops.offset(img, w // 2, h // 2)
    mascara = Image.new('L', (w, h))
    m = mascara.load()
    for y in range(h):
        for x in range(w):
            d = max(abs(x - w / 2 + 0.5) / (w / 2), abs(y - h / 2 + 0.5) / (h / 2))
            m[x, y] = int(255 * min(1, max(0, (d - 0.55) / 0.4)))
    return Image.composite(deslocada, img, mascara)


def eh_fundo(c, manter_escuro=False):
    r, g, b = (v / 255 for v in c[:3])
    h, s, v = colorsys.rgb_to_hsv(r, g, b)
    return (0.14 < h < 0.56 and s > 0.22) or (v < 0.16 and not manter_escuro)


def sem_fundo(img, manter_escuro=False):
    """Apaga o verde/escuro ligado às bordas (mato, árvores, rio) e mantém só o maior pedaço (o prédio)."""
    im = img.convert('RGBA')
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
    # só o maior pedaço opaco (some com os pontinhos soltos de flor e luz em volta)
    rotulo = {}
    pedacos = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 0 or (x, y) in rotulo:
                continue
            atual = []
            fila = deque([(x, y)])
            rotulo[(x, y)] = len(pedacos)
            while fila:
                cx, cy = fila.popleft()
                atual.append((cx, cy))
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in rotulo and px[nx, ny][3]:
                            rotulo[(nx, ny)] = len(pedacos)
                            fila.append((nx, ny))
            pedacos.append(atual)
    if pedacos:
        maior = max(range(len(pedacos)), key=lambda i: len(pedacos[i]))
        for i, pts in enumerate(pedacos):
            if i != maior:
                for x, y in pts:
                    px[x, y] = (0, 0, 0, 0)
    return im


def mascara_copa(im):
    """Árvore verde sobre grama verde: recorta pela forma (copa redonda em cima, tronco embaixo)."""
    im = im.convert('RGBA')
    w, h = im.size
    m = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(m)
    d.ellipse([w * 0.11, h * 0.04, w * 0.89, h * 0.72], fill=255)
    d.rectangle([w * 0.40, h * 0.55, w * 0.60, h * 0.97], fill=255)
    im.putalpha(m)
    return im


def gerar():
    pecas = []
    for nome, fonte, caixa, grupo, op in PECAS:
        bruto = FONTES[fonte].crop(caixa)
        if op.get('emenda'):
            im = emendavel(pixel_art(bruto, 32)).convert('RGBA')
        else:
            im = pixel_art(bruto)
            im = sem_fundo(im, op.get('escuro', False)) if op.get('fundo') else mascara_copa(im) if op.get('copa') else im.convert('RGBA')
        pecas.append((nome, grupo, im))

    # empacota em fileiras por grupo, alinhado a 16 px
    LARG = 512
    x = y = 0
    linha = 0
    grupo_atual = None
    atlas = {}
    posicoes = []
    for nome, grupo, im in pecas:
        w = -(-im.width // 16) * 16
        h = -(-im.height // 16) * 16
        if grupo != grupo_atual or x + w > LARG:
            x = 0
            y += linha
            linha = 0
            grupo_atual = grupo
        posicoes.append((x, y))
        atlas[nome] = {'x': x, 'y': y, 'w': im.width, 'h': im.height, 'grupo': grupo}
        x += w
        linha = max(linha, h)
    folha = Image.new('RGBA', (LARG, y + linha), (0, 0, 0, 0))
    for (nome, grupo, im), pos in zip(pecas, posicoes):
        folha.paste(im, pos)
    destino = os.path.join(RAIZ, 'public', 'img', 'tileset')
    os.makedirs(destino, exist_ok=True)
    folha.save(os.path.join(destino, 'tileset.png'), optimize=True)
    with open(os.path.join(destino, 'tileset.json'), 'w') as f:
        json.dump(atlas, f, ensure_ascii=False, indent=1)

    # prévia para olhar: agrupada, com nomes, fundo xadrez e ampliada 2x
    TITULOS = {'predios': 'Prédios e casas', 'natureza': 'Árvores', 'praca': 'Praça, parque e bairro', 'chao': 'Chão (emendável, 2x2 tiles)',
               'igreja': 'Igreja Matriz (interior)', 'pastoral': 'Centro de Pastoral (interior)', 'salao': 'Salão Paroquial (interior)', 'casa': 'Casa (interior)'}
    W = 1180
    x, y, linha, grupo_atual = 10, 0, 0, None
    lugar = []
    for nome, grupo, im in pecas:
        if grupo != grupo_atual:
            x = 10
            y += linha + (40 if grupo_atual else 10)
            linha = 0
            grupo_atual = grupo
            lugar.append(('titulo', grupo, (x, y)))
            y += 18
        if x + max(im.width, 70) > W:
            x = 10
            y += linha + 24
            linha = 0
        lugar.append(('peca', (nome, im), (x, y)))
        x += max(im.width, 70) + 12
        linha = max(linha, im.height + 14)
    prev = Image.new('RGBA', (W, y + linha + 20), (34, 25, 19, 255))
    d = ImageDraw.Draw(prev)
    fonte = None
    for caminho in ('/usr/share/fonts/google-noto-vf/NotoSans[wght].ttf', '/usr/share/fonts/dejavu-sans-fonts/DejaVuSans.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/google-noto/NotoSans-Regular.ttf'):
        if os.path.exists(caminho):
            fonte = ImageFont.truetype(caminho, 11)
            break
    fonte = fonte or ImageFont.load_default()
    for tipo, info, (px_, py) in lugar:
        if tipo == 'titulo':
            d.text((px_, py), TITULOS[info].upper(), fill=(255, 200, 110), font=fonte)
            continue
        nome, im = info
        for cy in range(0, im.height, 4):
            for cx in range(0, im.width, 4):
                d.rectangle([px_ + cx, py + 13 + cy, px_ + cx + 3, py + 16 + cy], fill=(74, 64, 58) if (cx + cy) // 4 % 2 else (94, 84, 76))
        prev.alpha_composite(im, (px_, py + 13))
        d.text((px_, py), nome, fill=(255, 236, 190), font=fonte)
    prev = prev.resize((prev.width * 2, prev.height * 2), Image.NEAREST)
    prev.save(os.path.join(RAIZ, 'arte', 'tileset-previa.png'))
    print(f'{len(pecas)} peças -> tileset {folha.size[0]}x{folha.size[1]}')


if __name__ == '__main__':
    gerar()
