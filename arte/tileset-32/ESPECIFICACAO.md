# Tileset 32x32 do Servos: especificação

Uma folha única de **512 px de largura** (16 tiles de 32x32) e **4256 px de altura**, fundo **transparente**, com cada peça no lugar marcado em `guia.png`. O jogo recorta a folha usando `tileset32.json` (mesmas posições do guia). Se uma peça não ficar pronta, o jogo usa o desenho atual no lugar dela.

![Guia](guia.png)

## Estilo (igual às artes de referência em `arte/referencia/`)

- Pixel art de verdade: cada pixel desenhado, **sem antisserrilhado, sem desfoque e sem gradiente suave**; um pixel da arte = um pixel da folha.
- **Vista de cima em 3/4** (como as artes): o chão visto de cima; paredes, móveis, árvores e prédios mostram o topo e a frente.
- Luz quente vinda de **cima à esquerda**; contorno escuro marrom-quente (`#2b1c14`), nunca preto puro.
- Paleta das artes: grama `#43701f #527f27 #64952d #77a938`; calçamento `#98633c #af7a52 #c8936c #d39e77`; telhas `#7e3424 #b9543a #d77a5c`; pedra clara `#e8dcc0 #d8c7a4 #bba98a`; madeira `#5a3620 #8a5a32 #b67c47 #d29a62`; água `#215f9c #2c74b8 #4b9bd8 #b5e2f7`.
- O personagem do jogo ocupa 1 tile de largura por 1 de altura (cabeça incluída): portas têm 1 a 2 tiles de largura, bancos e cadeiras na escala dele.
- Peças com tamanho maior que 1x1 podem ter partes transparentes; a parte de baixo é onde a peça "pisa" no chão.

## Autotiles (blocos 4x4)

Chão e paredes que emendam vêm em blocos de 4x4 tiles, sempre nesta ordem:

| | col 1 | col 2 | col 3 | col 4 |
|---|---|---|---|---|
| linha 1 | canto sup. esq. | borda de cima | canto sup. dir. | variação 1 |
| linha 2 | borda esquerda | centro | borda direita | variação 2 |
| linha 3 | canto inf. esq. | borda de baixo | canto inf. dir. | variação 3 |
| linha 4 | canto interno sup. esq. | canto interno sup. dir. | canto interno inf. esq. | canto interno inf. dir. |

O centro e as 3 variações precisam emendar entre si em qualquer combinação. "Canto interno" é o canto côncavo (quando o caminho faz uma curva para dentro).

## Chão de fora

| Peça | Tamanho (tiles) | Posição no guia (col, linha) | O que é |
|---|---|---|---|
| `grama` | 4x4 | 0, 0 | Grama lisa da praça: 16 variações que emendam entre si em qualquer ordem (algumas com florzinhas, trevos, pedrinhas). É o chão de quase todo o mapa. |
| `caminho_pedra` | 4x4 | 4, 0 | Calçamento de pedras arredondadas (cor de tijolo claro), com borda de grama em volta. |
| `agua_rio` | 4x4 | 8, 0 | Água do rio com margem de terra e grama, vitórias-régias nas variações. Animação: 2 quadros (pode vir numa segunda folha). |
| `terra_lote` | 4x4 | 12, 0 | Terra arada do lote vazio, com borda de grama. |
| `canteiro_flores` | 4x1 | 0, 4 | Canteiro de flores (4 variações de cor). |
| `ponte_madeira` | 3x1 | 4, 4 | Ponte de tábuas atravessando o rio de cima para baixo: lado esquerdo (corrimão), meio, lado direito (corrimão). |
| `cerca_viva` | 4x1 | 7, 4 | Cerca viva baixa na borda da mata (atrás dos prédios): 4 variações que emendam na horizontal. |

## Pisos de dentro

| Peça | Tamanho (tiles) | Posição no guia (col, linha) | O que é |
|---|---|---|---|
| `piso_pedra_igreja` | 4x1 | 0, 6 | Lajotas claras da nave da igreja (4 variações). |
| `marmore_presbiterio` | 4x1 | 4, 6 | Mármore claro do presbitério (4 variações). |
| `degrau_presbiterio` | 4x1 | 8, 6 | Degrau de pedra entre a nave e o presbitério (esquerda, meio, meio, direita). |
| `madeira_salao` | 4x1 | 12, 6 | Tábuas de madeira do Salão e das casas (4 variações). |
| `madeira_palco` | 4x1 | 0, 7 | Tábuas do palco do Salão (mais escuras) + 1 com a beirada da frente. |
| `tapete_vermelho` | 4x4 | 4, 7 | Tapete vermelho com borda dourada do corredor central da igreja. |
| `carpete_pastoral` | 4x4 | 8, 7 | Carpete azul-esverdeado com desenho de losangos do Centro de Pastoral. |
| `tapete_sala` | 4x4 | 12, 7 | Tapete estampado (vermelho e dourado) das casas e do Centro de Pastoral. |

## Paredes, portas e janelas

| Peça | Tamanho (tiles) | Posição no guia (col, linha) | O que é |
|---|---|---|---|
| `parede_pedra_igreja` | 4x4 | 0, 12 | Parede de pedra clara da igreja, vista de cima (topo da parede + face). |
| `parede_tijolo` | 4x4 | 4, 12 | Parede de tijolinho do Salão e do Centro de Pastoral, vista de cima. |
| `parede_reboco` | 4x4 | 8, 12 | Parede de reboco claro com vigas de madeira das casas, vista de cima. |
| `vitral` | 1x2 | 12, 12 | Vitral em arco (colorido), na parede de cima da igreja. |
| `vitral_lateral` | 1x1 | 13, 12 | Vitral nas paredes laterais da igreja (visto de lado). |
| `janela` | 1x2 | 14, 12 | Janela de madeira com luz quente, nas paredes das casas e do Salão. |
| `porta_igreja` | 3x1 | 0, 16 | Porta de entrada da igreja vista por dentro (3 tiles na parede de baixo). |
| `porta_simples` | 2x1 | 3, 16 | Porta de saída das salas e casas, vista por dentro (2 tiles na parede de baixo). |
| `tapete_saida` | 1x1 | 5, 16 | Capacho vermelho com seta para baixo (pisar nele sai da construção). |
| `quadro_avisos` | 3x1 | 6, 16 | Quadro de cortiça com bilhetes coloridos, na parede (Quadro das Fases). |
| `mural_palavra` | 3x1 | 9, 16 | Mural branco com um coração vermelho, na parede (Mural da Palavra). |
| `lousa` | 3x1 | 12, 16 | Lousa verde com moldura de madeira e um "?" de giz (Quiz), na parede de cima. |
| `lousa_lateral` | 1x2 | 15, 16 | A mesma lousa numa parede lateral (vista de lado). |
| `via_sacra` | 1x1 | 0, 18 | Quadrinho da Via Sacra (cruz) na parede. |
| `crucifixo_parede` | 1x1 | 1, 18 | Crucifixo pequeno na parede das casas. |

## Igreja Matriz (objetos)

| Peça | Tamanho (tiles) | Posição no guia (col, linha) | O que é |
|---|---|---|---|
| `altar` | 5x2 | 0, 20 | Altar com toalha branca e borda dourada, cálice e velas. |
| `crucifixo_grande` | 1x2 | 5, 20 | Crucifixo grande na parede atrás do altar. |
| `sacrario` | 1x1 | 6, 20 | Sacrário dourado (com brilho). |
| `ambao` | 1x1 | 7, 20 | Ambão de madeira com a Bíblia aberta (Lectio Divina). |
| `castical` | 1x1 | 8, 20 | Castiçal dourado com vela acesa. |
| `cadeira_presidencial` | 1x1 | 9, 20 | Cadeira do padre, de veludo vermelho e madeira. |
| `cadeira_acolito` | 1x1 | 10, 20 | Cadeira simples de madeira (acólitos e coroinhas). |
| `banco_igreja` | 3x1 | 11, 20 | Banco comprido da nave: ponta esquerda, meio (repete), ponta direita. |
| `banco_igreja_alto` | 3x2 | 0, 22 | Banco da nave na escala dos personagens, visto de trás (encosto alto na frente de quem senta): ponta esquerda, meio, ponta direita. |
| `pia_batismal` | 1x1 | 3, 22 | Pia batismal de pedra com água. |
| `confessionario` | 1x2 | 4, 22 | Confessionário embutido na parede da direita: arco com cruz em cima, cortina roxa embaixo. |
| `imagem_nossa_senhora` | 1x2 | 5, 22 | Imagem de Nossa Senhora (manto azul) num pedestal. |
| `imagem_santo` | 1x2 | 6, 22 | Imagem de um santo (São José) num pedestal. |
| `vaso_flores_altar` | 1x1 | 7, 22 | Vaso de flores brancas e vermelhas perto do altar. |

## Salão, Centro de Pastoral e casas (móveis)

| Peça | Tamanho (tiles) | Posição no guia (col, linha) | O que é |
|---|---|---|---|
| `cadeira` | 4x1 | 0, 25 | Cadeira de madeira vista de 4 lados (de frente, de costas, esquerda, direita). |
| `cadeira_alta` | 2x2 | 4, 25 | Cadeira de madeira na escala dos personagens, com encosto alto: de frente e de costas (1 tile de largura, 1,5 de altura). |
| `mesa` | 3x3 | 6, 25 | Mesa de madeira que cresce em qualquer tamanho (cantos, bordas e meio). |
| `mesa_toalha` | 2x1 | 9, 25 | Mesa pequena do Salão com toalha e vasinho de flores. |
| `estante_larga` | 3x2 | 11, 25 | Estante larga cheia de livros (encostada na parede de cima). |
| `estante` | 1x2 | 14, 25 | Estante estreita de livros. |
| `planta` | 1x1 | 15, 25 | Planta num vaso de barro (2 versões pode ficar na mesma célula seguinte). |
| `planta_2` | 1x1 | 0, 28 | Outra planta (samambaia ou palmeirinha). |
| `sofa` | 3x1 | 1, 28 | Sofá vermelho: ponta esquerda, meio, ponta direita. |
| `cama` | 2x2 | 4, 28 | Cama de casal com colcha (azul), travesseiros e cabeceira de madeira. |
| `balcao_cozinha` | 3x1 | 6, 28 | Balcão de cozinha com pia: esquerda, meio, direita. |
| `fogao` | 1x2 | 9, 28 | Fogão a lenha de ferro com fogo aceso. |
| `oratorio` | 1x2 | 10, 28 | Oratório de madeira com imagem e vela. |
| `livro_intencoes` | 1x1 | 11, 28 | Livro de Intenções aberto num atril. |
| `palco_cortina` | 2x3 | 12, 28 | Cortina vermelha do palco (lado esquerdo; o direito é o espelho). |
| `caixa_som` | 1x1 | 14, 28 | Caixa de som preta. |
| `bandeirinhas_parede` | 2x1 | 0, 31 | Varal de bandeirinhas coloridas com luzinhas (repete na horizontal). |
| `placa_construcao` | 1x1 | 2, 31 | Plaquinha de madeira com informações (dentro das construções). |

## Praça, parque e rua

| Peça | Tamanho (tiles) | Posição no guia (col, linha) | O que é |
|---|---|---|---|
| `arvore_verde` | 3x3 | 0, 33 | Árvore de copa redonda (o tronco fica no tile do meio embaixo). |
| `arvore_florida` | 3x3 | 3, 33 | Cerejeira de flores cor-de-rosa. |
| `arvore_pequena` | 2x2 | 6, 33 | Árvore pequena / arbusto alto. |
| `moita` | 3x1 | 8, 33 | Moitas e arbustos (3 variações, 1 com flores). |
| `pinheiro` | 2x3 | 11, 33 | Pinheiro em camadas, verde-azulado (o tronco fica embaixo, no meio). |
| `arvore_copa_larga` | 3x3 | 13, 33 | Árvore de copa larga e irregular, verde-claro. |
| `plantas_baixas` | 8x1 | 0, 36 | Plantas baixas na grama: capim alto, samambaia, moitinha, moita com frutinhas, flores amarelas, flores brancas, folhagem larga, pedra com musgo. |
| `copa_mata` | 4x4 | 8, 36 | Copa fechada da mata na borda do mapa, com troncos aparecendo embaixo. |
| `terra_caminho` | 4x1 | 12, 36 | Terra batida das trilhas do bairro, com pedrinhas (4 variações que emendam). |
| `vitoria_regia` | 3x1 | 0, 40 | Vitórias-régias na água (2 folhas e 1 com flor). |
| `pedras_margem` | 3x1 | 3, 40 | Pedras na beira da água, molhadas embaixo. |
| `objetos` | 8x1 | 6, 40 | Objetos de quintal: barril, caixote, sacos de farinha, bancada com mudas, carrinho de mão, placa de madeira, lenha, vasos com regador. |
| `poste` | 1x2 | 14, 40 | Poste de ferro com lampião aceso. |
| `banco_praca` | 2x1 | 0, 42 | Banco de praça de madeira e ferro (2 lugares). |
| `cerca_madeira` | 4x1 | 2, 42 | Cerquinha de madeira: ponta esquerda, meio, ponta direita, poste sozinho. |
| `quadro_avisos_praca` | 2x2 | 6, 42 | Quadro de avisos de madeira com cruz, na praça. |
| `imagem_maria_praca` | 4x3 | 8, 42 | Imagem de Nossa Senhora branca num pedestal, com canteiro de flores em volta. |
| `gruta` | 2x3 | 12, 42 | Gruta de pedra com a imagem de Nossa Senhora e uma cruz no alto. |
| `horta_canteiros` | 3x2 | 0, 45 | Canteiros da horta com verduras. |
| `placa_lote` | 1x1 | 3, 45 | Placa "+" de terreno livre no bairro. |
| `cadeado_lote` | 1x1 | 4, 45 | Cadeado de terreno ainda travado. |

## Tempos litúrgicos e festas

| Peça | Tamanho (tiles) | Posição no guia (col, linha) | O que é |
|---|---|---|---|
| `presepio_estabulo` | 3x2 | 0, 48 | Estábulo do presépio vazio (Advento). |
| `presepio_figuras` | 6x1 | 3, 48 | Figuras do presépio: Maria, José, Menino na manjedoura, pastor, boi, burro. |
| `reis_magos` | 3x1 | 9, 48 | Os três Reis Magos (6 de janeiro). |
| `arvore_natal` | 2x3 | 12, 48 | Árvore de Natal com bolas, luzes e estrela. |
| `luzes_natal` | 2x1 | 14, 48 | Fio de luzinhas de Natal (repete na horizontal). |
| `coroa_advento` | 1x1 | 0, 51 | Coroa do Advento (4 velas; o jogo acende 1 a 4). |
| `cirio_pascal` | 1x2 | 1, 51 | Círio Pascal. |
| `veu_roxo` | 1x1 | 2, 51 | Véu roxo sobre a cruz (Quaresma). |
| `flores_maria` | 1x1 | 3, 51 | Flores aos pés de Nossa Senhora (mês de Maria). |
| `bandeirinhas` | 2x1 | 4, 51 | Bandeirinhas de festa junina na rua (repete na horizontal). |
| `barraca_festa` | 3x3 | 6, 51 | Barraca de festa (pipoca / doces). |
| `flor_jardim` | 4x1 | 9, 51 | Flores que nascem a cada fase concluída (4 cores). |

## Prédios da praça (vistos de fora)

| Peça | Tamanho (tiles) | Posição no guia (col, linha) | O que é |
|---|---|---|---|
| `igreja_fachada` | 11x9 | 0, 55 | Igreja Matriz vista de fora: telhado de telha, frontão, porta em arco no meio embaixo, torre do sino à direita. |
| `centro_pastoral_fachada` | 9x6 | 0, 64 | Centro de Pastoral visto de fora: porta no meio embaixo, frontãozinho com cruz. |
| `salao_fachada` | 12x7 | 0, 70 | Salão Paroquial visto de fora: janelões com luz quente, porta dupla no meio embaixo. |

## Construções do bairro (lote de 4x3 tiles; o desenho tem 5,5 x 5 tiles, na escala da igreja, e ocupa a grama ao lado)

| Peça | Tamanho (tiles) | Posição no guia (col, linha) | O que é |
|---|---|---|---|
| `casa_telhado_vermelho` | 6x5 | 0, 78 | Casa de morador (telhado vermelho). O telhado é recolorido pelo jogo para a cor escolhida. |
| `casa_telhado_azul` | 6x5 | 6, 78 | Casa de morador (telhado azul). |
| `casa_telhado_preto` | 6x5 | 0, 83 | Casa de morador (telhado preto). |
| `casa_telhado_branco` | 6x5 | 6, 83 | Casa de morador (telhado branco). |
| `casa_mascara` | 6x5 | 0, 88 | Máscara da casa para pintar: vermelho = telhado, verde = parede (o jogo usa para trocar as cores). |
| `padaria` | 6x5 | 6, 88 | Padaria (toldo listrado, placa de pão). |
| `catequese` | 6x5 | 0, 93 | Sala de Catequese (placa com livro). |
| `biblioteca` | 6x5 | 6, 93 | Biblioteca. |
| `acolhida` | 6x5 | 0, 98 | Casa de Acolhida (placa com coração). |
| `saude` | 6x5 | 6, 98 | Pastoral da Saúde (cruz verde). |
| `capela` | 6x5 | 0, 103 | Capela de Adoração. |
| `torre_sino` | 6x5 | 6, 103 | Torre do Sino. |
| `santuario` | 6x5 | 0, 108 | Santuário (o maior e mais bonito). |
| `coreto` | 6x5 | 6, 108 | Coreto. |
| `fonte` | 6x5 | 0, 113 | Fonte de água. |
| `poco` | 6x5 | 6, 113 | Poço com telhadinho. |
| `horta_comunitaria` | 6x5 | 0, 118 | Horta Comunitária com espantalho. |
| `jardim_maria` | 6x5 | 6, 118 | Jardim de Maria (canteiros e imagenzinha). |
| `campinho` | 6x5 | 0, 123 | Campinho de futebol. |
| `lago_pesca` | 6x5 | 6, 123 | Lago da Pesca com píer. |
| `roda_gigante_base` | 4x5 | 12, 123 | Base e estrutura da roda-gigante (o aro gira; desenhar o aro numa peça separada). |
| `roda_gigante_aro` | 4x4 | 0, 128 | Aro da roda-gigante (o jogo gira) e 1 cabine na célula de baixo à esquerda. |
| `obra_1` | 4x3 | 4, 128 | Obra começando (fundação, andaime, tijolos). |
| `obra_2` | 4x3 | 8, 128 | Obra no meio (paredes subindo). |
| `obra_3` | 4x3 | 12, 128 | Obra quase pronta. |

## Como pedir a folha

Para um artista: envie este documento, o `guia.png` e as imagens de `arte/referencia/`.

Para uma ferramenta de IA que gera tilesets (as que geram imagem comum costumam errar a grade; prefira ferramentas próprias de pixel art/tileset): peça cada grupo separado, por exemplo:

> Pixel art tileset, 32x32 grid, transparent background, top-down 3/4 view, warm cozy farming-game style, warm light from the top-left, dark warm brown outlines, no anti-aliasing. Catholic parish village theme. Tiles: (lista do grupo, com o tamanho de cada peça em tiles). Match the colors and style of the attached reference images.

Depois é só juntar as partes na folha nas posições do guia (ou mandar as partes soltas, com o nome de cada peça, que eu encaixo).

## Fora desta folha

- Personagens, ministros da missa e acessórios (terço, boné, véu, chapéu, coroa): continuam com o desenho atual.
