#!/usr/bin/env python3
"""Gera a especificação do tileset 32x32 do Servos: folha-guia em grade, documento e mapa das posições.

Uma lista só (PECAS) define tudo; o mesmo arquivo de posições (tileset32.json) será usado pelo jogo
para recortar a folha desenhada pelo artista. Uso: python3 scripts/tileset32_guia.py
Saída em arte/tileset-32/: guia.png, ESPECIFICACAO.md, tileset32.json
"""
import json
import os
from PIL import Image, ImageDraw, ImageFont

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA = os.path.join(RAIZ, 'arte', 'tileset-32')
T = 32          # tamanho do tile
COLS = 16       # largura da folha em tiles (512 px)

AUTOTILE = 'autotile'  # bloco 4x4: bordas, cantos de fora, cantos de dentro e variações (ver ESPECIFICACAO)
CELULAS_AUTOTILE = [
    ['canto sup. esq.', 'borda de cima', 'canto sup. dir.', 'variação 1'],
    ['borda esquerda', 'centro', 'borda direita', 'variação 2'],
    ['canto inf. esq.', 'borda de baixo', 'canto inf. dir.', 'variação 3'],
    ['canto interno sup. esq.', 'canto interno sup. dir.', 'canto interno inf. esq.', 'canto interno inf. dir.'],
]

# (grupo, nome, largura, altura em tiles, descrição, tipo)
GRUPOS = [
    ('chao', 'Chão de fora'),
    ('chao_dentro', 'Pisos de dentro'),
    ('paredes', 'Paredes, portas e janelas'),
    ('igreja', 'Igreja Matriz (objetos)'),
    ('salas', 'Salão, Centro de Pastoral e casas (móveis)'),
    ('praca', 'Praça, parque e rua'),
    ('festas', 'Tempos litúrgicos e festas'),
    ('predios', 'Prédios da praça (vistos de fora)'),
    ('bairro', 'Construções do bairro (lote de 4x3 tiles; o desenho tem 5,5 x 5 tiles, na escala da igreja, e ocupa a grama ao lado)'),
]
PECAS = [
    # ---------------------------------------------------------------- chão de fora
    ('chao', 'grama', 4, 4, 'Grama lisa da praça: 16 variações que emendam entre si em qualquer ordem (algumas com florzinhas, trevos, pedrinhas). É o chão de quase todo o mapa.', 'variacoes'),
    ('chao', 'caminho_pedra', 4, 4, 'Calçamento de pedras arredondadas (cor de tijolo claro), com borda de grama em volta.', AUTOTILE),
    ('chao', 'agua_rio', 4, 4, 'Água do rio com margem de terra e grama, vitórias-régias nas variações. Animação: 2 quadros (pode vir numa segunda folha).', AUTOTILE),
    ('chao', 'terra_lote', 4, 4, 'Terra arada do lote vazio, com borda de grama.', AUTOTILE),
    ('chao', 'canteiro_flores', 4, 1, 'Canteiro de flores (4 variações de cor).', 'variacoes'),
    ('chao', 'ponte_madeira', 3, 1, 'Ponte de tábuas atravessando o rio de cima para baixo: lado esquerdo (corrimão), meio, lado direito (corrimão).', 'pecas'),
    ('chao', 'cerca_viva', 4, 1, 'Cerca viva baixa na borda da mata (atrás dos prédios): 4 variações que emendam na horizontal.', 'variacoes'),
    # ---------------------------------------------------------------- pisos de dentro
    ('chao_dentro', 'piso_pedra_igreja', 4, 1, 'Lajotas claras da nave da igreja (4 variações).', 'variacoes'),
    ('chao_dentro', 'marmore_presbiterio', 4, 1, 'Mármore claro do presbitério (4 variações).', 'variacoes'),
    ('chao_dentro', 'degrau_presbiterio', 4, 1, 'Degrau de pedra entre a nave e o presbitério (esquerda, meio, meio, direita).', 'pecas'),
    ('chao_dentro', 'madeira_salao', 4, 1, 'Tábuas de madeira do Salão e das casas (4 variações).', 'variacoes'),
    ('chao_dentro', 'madeira_palco', 4, 1, 'Tábuas do palco do Salão (mais escuras) + 1 com a beirada da frente.', 'variacoes'),
    ('chao_dentro', 'tapete_vermelho', 4, 4, 'Tapete vermelho com borda dourada do corredor central da igreja.', AUTOTILE),
    ('chao_dentro', 'carpete_pastoral', 4, 4, 'Carpete azul-esverdeado com desenho de losangos do Centro de Pastoral.', AUTOTILE),
    ('chao_dentro', 'tapete_sala', 4, 4, 'Tapete estampado (vermelho e dourado) das casas e do Centro de Pastoral.', AUTOTILE),
    # ---------------------------------------------------------------- paredes
    ('paredes', 'parede_pedra_igreja', 4, 4, 'Parede de pedra clara da igreja, vista de cima (topo da parede + face).', AUTOTILE),
    ('paredes', 'parede_tijolo', 4, 4, 'Parede de tijolinho do Salão e do Centro de Pastoral, vista de cima.', AUTOTILE),
    ('paredes', 'parede_reboco', 4, 4, 'Parede de reboco claro com vigas de madeira das casas, vista de cima.', AUTOTILE),
    ('paredes', 'vitral', 1, 2, 'Vitral em arco (colorido), na parede de cima da igreja.', 'peca'),
    ('paredes', 'vitral_lateral', 1, 1, 'Vitral nas paredes laterais da igreja (visto de lado).', 'peca'),
    ('paredes', 'janela', 1, 2, 'Janela de madeira com luz quente, nas paredes das casas e do Salão.', 'peca'),
    ('paredes', 'porta_igreja', 3, 1, 'Porta de entrada da igreja vista por dentro (3 tiles na parede de baixo).', 'peca'),
    ('paredes', 'porta_simples', 2, 1, 'Porta de saída das salas e casas, vista por dentro (2 tiles na parede de baixo).', 'peca'),
    ('paredes', 'tapete_saida', 1, 1, 'Capacho vermelho com seta para baixo (pisar nele sai da construção).', 'peca'),
    ('paredes', 'quadro_avisos', 3, 1, 'Quadro de cortiça com bilhetes coloridos, na parede (Quadro das Fases).', 'peca'),
    ('paredes', 'mural_palavra', 3, 1, 'Mural branco com um coração vermelho, na parede (Mural da Palavra).', 'peca'),
    ('paredes', 'lousa', 3, 1, 'Lousa verde com moldura de madeira e um "?" de giz (Quiz), na parede de cima.', 'peca'),
    ('paredes', 'lousa_lateral', 1, 2, 'A mesma lousa numa parede lateral (vista de lado).', 'peca'),
    ('paredes', 'via_sacra', 1, 1, 'Quadrinho da Via Sacra (cruz) na parede.', 'peca'),
    ('paredes', 'crucifixo_parede', 1, 1, 'Crucifixo pequeno na parede das casas.', 'peca'),
    # ---------------------------------------------------------------- igreja
    ('igreja', 'altar', 5, 2, 'Altar com toalha branca e borda dourada, cálice e velas.', 'peca'),
    ('igreja', 'crucifixo_grande', 1, 2, 'Crucifixo grande na parede atrás do altar.', 'peca'),
    ('igreja', 'sacrario', 1, 1, 'Sacrário dourado (com brilho).', 'peca'),
    ('igreja', 'ambao', 1, 1, 'Ambão de madeira com a Bíblia aberta (Lectio Divina).', 'peca'),
    ('igreja', 'castical', 1, 1, 'Castiçal dourado com vela acesa.', 'peca'),
    ('igreja', 'cadeira_presidencial', 1, 1, 'Cadeira do padre, de veludo vermelho e madeira.', 'peca'),
    ('igreja', 'cadeira_acolito', 1, 1, 'Cadeira simples de madeira (acólitos e coroinhas).', 'peca'),
    ('igreja', 'banco_igreja', 3, 1, 'Banco comprido da nave: ponta esquerda, meio (repete), ponta direita.', 'pecas'),
    ('igreja', 'banco_igreja_alto', 3, 2, 'Banco da nave na escala dos personagens, visto de trás (encosto alto na frente de quem senta): ponta esquerda, meio, ponta direita.', 'pecas'),
    ('igreja', 'pia_batismal', 1, 1, 'Pia batismal de pedra com água.', 'peca'),
    ('igreja', 'confessionario', 1, 2, 'Confessionário embutido na parede da direita: arco com cruz em cima, cortina roxa embaixo.', 'peca'),
    ('igreja', 'imagem_nossa_senhora', 1, 2, 'Imagem de Nossa Senhora (manto azul) num pedestal.', 'peca'),
    ('igreja', 'imagem_santo', 1, 2, 'Imagem de um santo (São José) num pedestal.', 'peca'),
    ('igreja', 'vaso_flores_altar', 1, 1, 'Vaso de flores brancas e vermelhas perto do altar.', 'peca'),
    # ---------------------------------------------------------------- salas e casas
    ('salas', 'cadeira', 4, 1, 'Cadeira de madeira vista de 4 lados (de frente, de costas, esquerda, direita).', 'pecas'),
    ('salas', 'cadeira_alta', 2, 2, 'Cadeira de madeira na escala dos personagens, com encosto alto: de frente e de costas (1 tile de largura, 1,5 de altura).', 'pecas'),
    ('salas', 'mesa', 3, 3, 'Mesa de madeira que cresce em qualquer tamanho (cantos, bordas e meio).', 'pecas'),
    ('salas', 'mesa_toalha', 2, 1, 'Mesa pequena do Salão com toalha e vasinho de flores.', 'peca'),
    ('salas', 'estante_larga', 3, 2, 'Estante larga cheia de livros (encostada na parede de cima).', 'peca'),
    ('salas', 'estante', 1, 2, 'Estante estreita de livros.', 'peca'),
    ('salas', 'planta', 1, 1, 'Planta num vaso de barro (2 versões pode ficar na mesma célula seguinte).', 'peca'),
    ('salas', 'planta_2', 1, 1, 'Outra planta (samambaia ou palmeirinha).', 'peca'),
    ('salas', 'sofa', 3, 1, 'Sofá vermelho: ponta esquerda, meio, ponta direita.', 'pecas'),
    ('salas', 'cama', 2, 2, 'Cama de casal com colcha (azul), travesseiros e cabeceira de madeira.', 'peca'),
    ('salas', 'balcao_cozinha', 3, 1, 'Balcão de cozinha com pia: esquerda, meio, direita.', 'pecas'),
    ('salas', 'fogao', 1, 2, 'Fogão a lenha de ferro com fogo aceso.', 'peca'),
    ('salas', 'oratorio', 1, 2, 'Oratório de madeira com imagem e vela.', 'peca'),
    ('salas', 'livro_intencoes', 1, 1, 'Livro de Intenções aberto num atril.', 'peca'),
    ('salas', 'palco_cortina', 2, 3, 'Cortina vermelha do palco (lado esquerdo; o direito é o espelho).', 'peca'),
    ('salas', 'caixa_som', 1, 1, 'Caixa de som preta.', 'peca'),
    ('salas', 'bandeirinhas_parede', 2, 1, 'Varal de bandeirinhas coloridas com luzinhas (repete na horizontal).', 'peca'),
    ('salas', 'placa_construcao', 1, 1, 'Plaquinha de madeira com informações (dentro das construções).', 'peca'),
    # ---------------------------------------------------------------- praça
    ('praca', 'arvore_verde', 3, 3, 'Árvore de copa redonda (o tronco fica no tile do meio embaixo).', 'peca'),
    ('praca', 'arvore_florida', 3, 3, 'Cerejeira de flores cor-de-rosa.', 'peca'),
    ('praca', 'arvore_pequena', 2, 2, 'Árvore pequena / arbusto alto.', 'peca'),
    ('praca', 'moita', 3, 1, 'Moitas e arbustos (3 variações, 1 com flores).', 'variacoes'),
    ('praca', 'pinheiro', 2, 3, 'Pinheiro em camadas, verde-azulado (o tronco fica embaixo, no meio).', 'peca'),
    ('praca', 'arvore_copa_larga', 3, 3, 'Árvore de copa larga e irregular, verde-claro.', 'peca'),
    ('praca', 'plantas_baixas', 8, 1, 'Plantas baixas na grama: capim alto, samambaia, moitinha, moita com frutinhas, flores amarelas, flores brancas, folhagem larga, pedra com musgo.', 'variacoes'),
    ('praca', 'copa_mata', 4, 4, 'Copa fechada da mata na borda do mapa, com troncos aparecendo embaixo.', AUTOTILE),
    ('praca', 'terra_caminho', 4, 1, 'Terra batida das trilhas do bairro, com pedrinhas (4 variações que emendam).', 'variacoes'),
    ('praca', 'vitoria_regia', 3, 1, 'Vitórias-régias na água (2 folhas e 1 com flor).', 'variacoes'),
    ('praca', 'pedras_margem', 3, 1, 'Pedras na beira da água, molhadas embaixo.', 'variacoes'),
    ('praca', 'objetos', 8, 1, 'Objetos de quintal: barril, caixote, sacos de farinha, bancada com mudas, carrinho de mão, placa de madeira, lenha, vasos com regador.', 'variacoes'),
    ('praca', 'poste', 1, 2, 'Poste de ferro com lampião aceso.', 'peca'),
    ('praca', 'banco_praca', 2, 1, 'Banco de praça de madeira e ferro (2 lugares).', 'peca'),
    ('praca', 'cerca_madeira', 4, 1, 'Cerquinha de madeira: ponta esquerda, meio, ponta direita, poste sozinho.', 'pecas'),
    ('praca', 'quadro_avisos_praca', 2, 2, 'Quadro de avisos de madeira com cruz, na praça.', 'peca'),
    ('praca', 'imagem_maria_praca', 4, 3, 'Imagem de Nossa Senhora branca num pedestal, com canteiro de flores em volta.', 'peca'),
    ('praca', 'gruta', 2, 3, 'Gruta de pedra com a imagem de Nossa Senhora e uma cruz no alto.', 'peca'),
    ('praca', 'horta_canteiros', 3, 2, 'Canteiros da horta com verduras.', 'peca'),
    ('praca', 'placa_lote', 1, 1, 'Placa "+" de terreno livre no bairro.', 'peca'),
    ('praca', 'cadeado_lote', 1, 1, 'Cadeado de terreno ainda travado.', 'peca'),
    # ---------------------------------------------------------------- festas
    ('festas', 'presepio_estabulo', 3, 2, 'Estábulo do presépio vazio (Advento).', 'peca'),
    ('festas', 'presepio_figuras', 6, 1, 'Figuras do presépio: Maria, José, Menino na manjedoura, pastor, boi, burro.', 'pecas'),
    ('festas', 'reis_magos', 3, 1, 'Os três Reis Magos (6 de janeiro).', 'pecas'),
    ('festas', 'arvore_natal', 2, 3, 'Árvore de Natal com bolas, luzes e estrela.', 'peca'),
    ('festas', 'luzes_natal', 2, 1, 'Fio de luzinhas de Natal (repete na horizontal).', 'peca'),
    ('festas', 'coroa_advento', 1, 1, 'Coroa do Advento (4 velas; o jogo acende 1 a 4).', 'peca'),
    ('festas', 'cirio_pascal', 1, 2, 'Círio Pascal.', 'peca'),
    ('festas', 'veu_roxo', 1, 1, 'Véu roxo sobre a cruz (Quaresma).', 'peca'),
    ('festas', 'flores_maria', 1, 1, 'Flores aos pés de Nossa Senhora (mês de Maria).', 'peca'),
    ('festas', 'bandeirinhas', 2, 1, 'Bandeirinhas de festa junina na rua (repete na horizontal).', 'peca'),
    ('festas', 'barraca_festa', 3, 3, 'Barraca de festa (pipoca / doces).', 'peca'),
    ('festas', 'flor_jardim', 4, 1, 'Flores que nascem a cada fase concluída (4 cores).', 'variacoes'),
    # ---------------------------------------------------------------- prédios da praça
    ('predios', 'igreja_fachada', 11, 9, 'Igreja Matriz vista de fora: telhado de telha, frontão, porta em arco no meio embaixo, torre do sino à direita.', 'peca'),
    ('predios', 'centro_pastoral_fachada', 9, 6, 'Centro de Pastoral visto de fora: porta no meio embaixo, frontãozinho com cruz.', 'peca'),
    ('predios', 'salao_fachada', 12, 7, 'Salão Paroquial visto de fora: janelões com luz quente, porta dupla no meio embaixo.', 'peca'),
    # ---------------------------------------------------------------- bairro
    ('bairro', 'casa_telhado_vermelho', 6, 5, 'Casa de morador (telhado vermelho). O telhado é recolorido pelo jogo para a cor escolhida.', 'peca'),
    ('bairro', 'casa_telhado_azul', 6, 5, 'Casa de morador (telhado azul).', 'peca'),
    ('bairro', 'casa_telhado_preto', 6, 5, 'Casa de morador (telhado preto).', 'peca'),
    ('bairro', 'casa_telhado_branco', 6, 5, 'Casa de morador (telhado branco).', 'peca'),
    ('bairro', 'casa_mascara', 6, 5, 'Máscara da casa para pintar: vermelho = telhado, verde = parede (o jogo usa para trocar as cores).', 'peca'),
    ('bairro', 'padaria', 6, 5, 'Padaria (toldo listrado, placa de pão).', 'peca'),
    ('bairro', 'catequese', 6, 5, 'Sala de Catequese (placa com livro).', 'peca'),
    ('bairro', 'biblioteca', 6, 5, 'Biblioteca.', 'peca'),
    ('bairro', 'acolhida', 6, 5, 'Casa de Acolhida (placa com coração).', 'peca'),
    ('bairro', 'saude', 6, 5, 'Pastoral da Saúde (cruz verde).', 'peca'),
    ('bairro', 'capela', 6, 5, 'Capela de Adoração.', 'peca'),
    ('bairro', 'torre_sino', 6, 5, 'Torre do Sino.', 'peca'),
    ('bairro', 'santuario', 6, 5, 'Santuário (o maior e mais bonito).', 'peca'),
    ('bairro', 'coreto', 6, 5, 'Coreto.', 'peca'),
    ('bairro', 'fonte', 6, 5, 'Fonte de água.', 'peca'),
    ('bairro', 'poco', 6, 5, 'Poço com telhadinho.', 'peca'),
    ('bairro', 'horta_comunitaria', 6, 5, 'Horta Comunitária com espantalho.', 'peca'),
    ('bairro', 'jardim_maria', 6, 5, 'Jardim de Maria (canteiros e imagenzinha).', 'peca'),
    ('bairro', 'campinho', 6, 5, 'Campinho de futebol.', 'peca'),
    ('bairro', 'lago_pesca', 6, 5, 'Lago da Pesca com píer.', 'peca'),
    ('bairro', 'roda_gigante_base', 4, 5, 'Base e estrutura da roda-gigante (o aro gira; desenhar o aro numa peça separada).', 'peca'),
    ('bairro', 'roda_gigante_aro', 4, 4, 'Aro da roda-gigante (o jogo gira) e 1 cabine na célula de baixo à esquerda.', 'peca'),
    ('bairro', 'obra_1', 4, 3, 'Obra começando (fundação, andaime, tijolos).', 'peca'),
    ('bairro', 'obra_2', 4, 3, 'Obra no meio (paredes subindo).', 'peca'),
    ('bairro', 'obra_3', 4, 3, 'Obra quase pronta.', 'peca'),
]


def empacotar():
    """Coloca as peças na folha, grupo por grupo, em fileiras de 16 tiles."""
    pos = {}
    y = 0
    for g, _ in GRUPOS:
        x, linha = 0, 0
        for (grupo, nome, w, h, _, _) in PECAS:
            if grupo != g:
                continue
            if x + w > COLS:
                x = 0
                y += linha
                linha = 0
            pos[nome] = (x, y, w, h)
            x += w
            linha = max(linha, h)
        y += linha + 1  # uma fileira vazia entre grupos
    return pos, y


def fonte(tam):
    for c in ('/usr/share/fonts/google-noto-vf/NotoSans[wght].ttf', '/usr/share/fonts/dejavu-sans-fonts/DejaVuSans.ttf',
              '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
        if os.path.exists(c):
            return ImageFont.truetype(c, tam)
    return ImageFont.load_default()


def gerar():
    os.makedirs(SAIDA, exist_ok=True)
    pos, linhas = empacotar()
    cores = {'chao': (95, 150, 70), 'chao_dentro': (170, 120, 70), 'paredes': (150, 130, 110), 'igreja': (200, 170, 90),
             'salas': (150, 100, 70), 'praca': (80, 140, 90), 'festas': (180, 80, 90), 'predios': (190, 90, 60), 'bairro': (90, 110, 170)}
    # guia em 2x para ler os nomes
    E = 2
    img = Image.new('RGB', (COLS * T * E, linhas * T * E), (24, 18, 14))
    d = ImageDraw.Draw(img)
    f, fp = fonte(11), fonte(9)
    for (grupo, nome, w, h, desc, tipo) in PECAS:
        x, y, _, _ = pos[nome]
        c = cores[grupo]
        x0, y0, x1, y1 = x * T * E, y * T * E, (x + w) * T * E - 1, (y + h) * T * E - 1
        d.rectangle([x0, y0, x1, y1], fill=tuple(v // 3 for v in c), outline=c, width=2)
        for i in range(1, w):
            d.line([(x0 + i * T * E, y0), (x0 + i * T * E, y1)], fill=tuple(v // 2 for v in c))
        for j in range(1, h):
            d.line([(x0, y0 + j * T * E), (x1, y0 + j * T * E)], fill=tuple(v // 2 for v in c))
        if tipo == AUTOTILE:
            for j in range(4):
                for i in range(4):
                    d.text((x0 + i * T * E + 3, y0 + j * T * E + 3), CELULAS_AUTOTILE[j][i].replace(' ', '\n', 1), fill=(220, 210, 190), font=fp)
            d.text((x0 + 3, y1 - 14), nome, fill=(255, 235, 170), font=f)
        else:
            d.text((x0 + 4, y0 + 3), nome, fill=(255, 235, 170), font=f)
            d.text((x0 + 4, y0 + 18), f'{w}x{h}', fill=(200, 190, 170), font=fp)
    img.save(os.path.join(SAIDA, 'guia.png'))

    atlas = {nome: {'x': x * T, 'y': y * T, 'w': w * T, 'h': h * T, 'tipo': tipo, 'grupo': grupo}
             for (grupo, nome, w, h, desc, tipo) in PECAS for (x, y, _, _) in [pos[nome]]}
    with open(os.path.join(SAIDA, 'tileset32.json'), 'w') as fjs:
        json.dump({'tile': T, 'largura': COLS * T, 'altura': linhas * T, 'pecas': atlas}, fjs, ensure_ascii=False, indent=1)

    # documento
    md = [
        '# Tileset 32x32 do Servos: especificação',
        '',
        'Uma folha única de **512 px de largura** (16 tiles de 32x32) e **%d px de altura**, fundo **transparente**, com cada peça no lugar marcado em `guia.png`. '
        'O jogo recorta a folha usando `tileset32.json` (mesmas posições do guia). Se uma peça não ficar pronta, o jogo usa o desenho atual no lugar dela.' % (linhas * T),
        '',
        '![Guia](guia.png)',
        '',
        '## Estilo (igual às artes de referência em `arte/referencia/`)',
        '',
        '- Pixel art de verdade: cada pixel desenhado, **sem antisserrilhado, sem desfoque e sem gradiente suave**; um pixel da arte = um pixel da folha.',
        '- **Vista de cima em 3/4** (como as artes): o chão visto de cima; paredes, móveis, árvores e prédios mostram o topo e a frente.',
        '- Luz quente vinda de **cima à esquerda**; contorno escuro marrom-quente (`#2b1c14`), nunca preto puro.',
        '- Paleta das artes: grama `#43701f #527f27 #64952d #77a938`; calçamento `#98633c #af7a52 #c8936c #d39e77`; '
        'telhas `#7e3424 #b9543a #d77a5c`; pedra clara `#e8dcc0 #d8c7a4 #bba98a`; madeira `#5a3620 #8a5a32 #b67c47 #d29a62`; água `#215f9c #2c74b8 #4b9bd8 #b5e2f7`.',
        '- O personagem do jogo ocupa 1 tile de largura por 1 de altura (cabeça incluída): portas têm 1 a 2 tiles de largura, bancos e cadeiras na escala dele.',
        '- Peças com tamanho maior que 1x1 podem ter partes transparentes; a parte de baixo é onde a peça "pisa" no chão.',
        '',
        '## Autotiles (blocos 4x4)',
        '',
        'Chão e paredes que emendam vêm em blocos de 4x4 tiles, sempre nesta ordem:',
        '',
        '| | col 1 | col 2 | col 3 | col 4 |',
        '|---|---|---|---|---|',
    ]
    for j, linha in enumerate(CELULAS_AUTOTILE):
        md.append(f'| linha {j + 1} | ' + ' | '.join(linha) + ' |')
    md += ['', 'O centro e as 3 variações precisam emendar entre si em qualquer combinação. "Canto interno" é o canto côncavo (quando o caminho faz uma curva para dentro).', '']
    for g, titulo in GRUPOS:
        md += [f'## {titulo}', '', '| Peça | Tamanho (tiles) | Posição no guia (col, linha) | O que é |', '|---|---|---|---|']
        for (grupo, nome, w, h, desc, tipo) in PECAS:
            if grupo == g:
                x, y, _, _ = pos[nome]
                md.append(f'| `{nome}` | {w}x{h} | {x}, {y} | {desc} |')
        md.append('')
    md += [
        '## Como pedir a folha',
        '',
        'Para um artista: envie este documento, o `guia.png` e as imagens de `arte/referencia/`.',
        '',
        'Para uma ferramenta de IA que gera tilesets (as que geram imagem comum costumam errar a grade; prefira ferramentas próprias de pixel art/tileset): '
        'peça cada grupo separado, por exemplo:',
        '',
        '> Pixel art tileset, 32x32 grid, transparent background, top-down 3/4 view, warm cozy farming-game style, warm light from the top-left, dark warm brown outlines, '
        'no anti-aliasing. Catholic parish village theme. Tiles: (lista do grupo, com o tamanho de cada peça em tiles). Match the colors and style of the attached reference images.',
        '',
        'Depois é só juntar as partes na folha nas posições do guia (ou mandar as partes soltas, com o nome de cada peça, que eu encaixo).',
        '',
        '## Fora desta folha',
        '',
        '- Personagens, ministros da missa e acessórios (terço, boné, véu, chapéu, coroa): continuam com o desenho atual.',
        '',
    ]
    with open(os.path.join(SAIDA, 'ESPECIFICACAO.md'), 'w') as fmd:
        fmd.write('\n'.join(md))
    print(f'{len(PECAS)} peças, folha {COLS * T}x{linhas * T}')


if __name__ == '__main__':
    gerar()
