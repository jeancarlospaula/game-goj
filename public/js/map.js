// Mapa do jogo: compartilhado entre cliente (navegador) e servidor (Node).
// Cada tile é um caractere. A legenda está em TILES abaixo.

export const TILE = 16;
export const W = 60;
export const H = 150;

// Áreas (retângulos externos, incluindo paredes)
export const AREAS = {
  igreja:   { name: 'Igreja Matriz',      x: 17, y: 1,  w: 25, h: 20 }, // a parede do fundo tem 2 tiles (cabe a cruz grande do altar)
  salao:    { name: 'Salão Paroquial',    x: 2,  y: 7,  w: 14, h: 14 }, // à esquerda da Igreja, porta para a praça
  pastoral: { name: 'Centro de Pastoral', x: 43, y: 7,  w: 15, h: 14 }, // à direita da Igreja, porta para a praça
  bairro:   { name: 'Bairro da Paróquia', x: 1,  y: 44, w: 58, h: 104 },
};

// Lotes do bairro: área de 4x3 tiles (cercada); a linha de baixo é a calçada.
// Cada fileira é liberada quando o grupo conclui um certo número de fases.
// As 4 primeiras fileiras abrem só com fases; da 5ª em diante, a cidade cresce para o sul quando as fileiras
// de cima estão 75% construídas (e o grupo tem fases suficientes).
// A cada 3 fileiras de lotes vem um lago grande (LAGOS_BAIRRO): cada lago empurra as fileiras de baixo 8 tiles para o sul.
const FILEIRAS_POR_LAGO = 3;
const LOT_ROWS = [0, 3, 7, 12, 18, 25, 32, 40, 50, 60].map((unlock, i) => ({ y: 46 + i * 8 + Math.floor(i / FILEIRAS_POR_LAGO) * 8, unlock }));
// Lagos no meio dos terrenos: 6 linhas de água começando 8 tiles abaixo da fileira de cima; o formato alterna
// (espelhado) e a ilhota muda de lugar. Cada linha: [y, x inicial, x final]; a avenida passa por uma ponte.
const FORMA_LAGO = [[0, 14, 44], [1, 8, 50], [2, 5, 53], [3, 6, 54], [4, 9, 52], [5, 16, 43]];
const ILHAS = [40, 19, 44];                          // coluna do meio da ilhota de cada lago
export const LAGOS_BAIRRO = LOT_ROWS.map((r, i) => i).filter(i => i % FILEIRAS_POR_LAGO === FILEIRAS_POR_LAGO - 1 && i < LOT_ROWS.length - 1)
  .map((i, k) => {
    const topo = LOT_ROWS[i].y + 8, espelho = k % 2 === 1;
    return {
      topo, fundo: topo + 5,
      linhas: FORMA_LAGO.map(([dy, a, b]) => (espelho ? [topo + dy, 59 - b, 59 - a] : [topo + dy, a, b])),
      ilha: ILHAS[k % ILHAS.length], yIlha: topo + 2,
    };
  });
export const OCUPACAO_PARA_CRESCER = 0.75;
const LOT_XS = [3, 9, 15, 21, 33, 39, 45, 51];
// Para o bairro não parecer um tabuleiro: cada rua acompanha uma onda suave (os lotes sobem e descem com ela)
// e os lotes ficam um pouco desencontrados na horizontal. Os dois lotes junto da avenida não avançam sobre ela.
const ONDA = (x, row) => Math.round(Math.sin(x / 6.5 + row * 0.55) * 1.15);
const DESLOCA = [0, 1, 0, -1];
export const LOTS = LOT_ROWS.flatMap((r, ri) => LOT_XS.map((x0, xi) => {
  let dx = DESLOCA[(xi + ri) % 4];
  if (xi === 3) dx = Math.min(0, dx);
  if (xi === 4) dx = Math.max(0, dx);
  const x = x0 + dx;
  const dy = Math.max(ri === 0 ? 0 : -1, ONDA(x + 2, ri));        // a primeira fileira não encosta no rio
  return { id: `L${ri + 1}-${xi + 1}`, x, y: r.y + dy, w: 4, h: 3, unlock: r.unlock, row: ri };
}));
// Rua de cada fileira: passa colada na frente dos lotes (uma linha de grama no meio) e, entre um lote e outro,
// sobe ou desce aos poucos. topo[x] = primeira das duas linhas da rua na coluna x.
export const RUAS = LOT_ROWS.map((r, ri) => {
  const topo = [];
  for (const l of LOTS) if (l.row === ri) for (let x = l.x; x < l.x + l.w; x++) topo[x] = l.y + l.h + 1;
  const fixos = topo.map((v, x) => (v == null ? null : x)).filter(x => x != null);
  for (let x = 2; x <= 57; x++) {
    if (topo[x] != null) continue;
    const e = fixos.filter(c => c < x).pop(), d = fixos.find(c => c > x);
    topo[x] = e == null ? topo[d] : d == null ? topo[e] : Math.round(topo[e] + (topo[d] - topo[e]) * (x - e) / (d - e));
  }
  // as pontas não terminam todas na mesma coluna: cada rua vai um pouco além do último lote, de um jeito diferente
  const meus = LOTS.filter(l => l.row === ri);
  topo.ini = Math.max(2, Math.min(...meus.map(l => l.x)) - 1 - (ri * 2) % 3);
  topo.fim = Math.min(57, Math.max(...meus.map(l => l.x + l.w)) + (ri * 5) % 3);
  return topo;
});
// Avenida que desce da ponte para o bairro, fazendo curvas leves (coluna da esquerda das duas)
const avenida0 = y => (y < 46 ? 29 : 29 + Math.round(Math.sin((y - 46) / 7)));
// reta sobre a ponte de cada lago (2 linhas antes até 2 depois); depois dele, a curva continua de onde parou
export const AVENIDA_X = y => {
  let desconto = 0;
  for (const l of LAGOS_BAIRRO) {
    const a = l.topo - 2, b = l.fundo + 2;
    if (y < a) break;
    if (y <= b) return avenida0(a - desconto);
    desconto += b - a + 1;
  }
  return avenida0(y - desconto);
};
export const lotById = id => LOTS.find(l => l.id === id);
// O lote está liberado? Devolve { ok, motivo }
export function lotLiberado(lot, fases, buildings) {
  if (fases < lot.unlock) return { ok: false, motivo: `Libera quando o grupo completar ${lot.unlock} fases (faltam ${lot.unlock - fases}).` };
  if (lot.row >= 4) {
    const anteriores = LOTS.filter(l => l.row < lot.row);
    const prontas = anteriores.filter(l => buildings?.[l.id]?.done).length;
    const precisa = Math.ceil(anteriores.length * OCUPACAO_PARA_CRESCER);
    if (prontas < precisa) return { ok: false, motivo: `A cidade cresce para cá quando ${precisa} construções estiverem prontas nas ruas de cima (agora: ${prontas}).` };
  }
  return { ok: true };
}

export function lotAt(x, y) {
  return LOTS.find(l => x >= l.x && x < l.x + l.w && y >= l.y && y < l.y + l.h) || null;
}

export const SPAWN = { x: 29, y: 30 };

// Linha onde começa a cidade: acima ficam os interiores (fechados); daqui para baixo, a praça e o bairro
export const ZONA_PRACA_Y = 22;
export const LUGAR_Z = { x: 35, y: 35 };   // manjedoura do presépio na praça
// Prédios vistos de fora (desenhados com o tileset): sprite, canto do desenho em pixels, área sólida em tiles e porta
export const FACHADAS = [
  { id: 'pastoral', nome: 'Centro de Pastoral', sprite: 'centro_pastoral', s32: 'centro_pastoral_fachada', cx: 128, by: 464, px: 56, py: 369, x0: 3, y0: 23, x1: 12, y1: 28, porta: [[7, 28], [8, 28]], entra: { x: 49, y: 19 } },
  { id: 'igreja', nome: 'Igreja Matriz', sprite: 'igreja', s32: 'igreja_fachada', cx: 480, by: 480, px: 396, py: 352, x0: 24, y0: 22, x1: 35, y1: 29, porta: [[29, 29], [30, 29]], entra: { x: 29, y: 19 } },
  { id: 'salao', nome: 'Salão Paroquial', sprite: 'salao_paroquial', s32: 'salao_fachada', cx: 816, by: 464, px: 724, py: 352, x0: 45, y0: 22, x1: 56, y1: 28, porta: [[50, 28], [51, 28]], entra: { x: 8, y: 19 } },
];
// Enfeites grandes da praça (sprite do tileset, canto em pixels, linha de profundidade e parte sólida [x, y, w, h])
export const ENFEITES = [
  { sprite: 'maria_praca', s32: 'imagem_maria_praca', cx: 480, by: 592, px: 441, py: 532, base: 36, solido: [28, 34, 4, 3] },
  { sprite: 'quadro_avisos', s32: 'quadro_avisos_praca', cx: 384, by: 576, px: 360, py: 534, base: 35, solido: [23, 35, 2, 1] },
  { sprite: 'gruta', s32: 'gruta', cx: 112, by: 608, px: 96, py: 528, base: 37, solido: [6, 35, 2, 3] }, // desenho de 2x3 tiles, alinhado
  { sprite: 'horta', s32: 'horta_canteiros', cx: 728, by: 576, px: 704, py: 540, base: 35, solido: [44, 34, 3, 2] }, // a horta ocupa duas fileiras: as duas são sólidas
];
// Portas: pisar leva para o outro lado. De fora para dentro (porta da fachada) e de dentro para fora (porta da sala).
export const SAIDAS = { igreja: [[28, 20], [29, 20], [30, 20]], salao: [[8, 20], [9, 20]], pastoral: [[49, 20], [50, 20]] };
export const PORTAS = (() => {
  const m = {};
  for (const f of FACHADAS) {
    for (const [x, y] of f.porta) m[x + ',' + y] = { ...f.entra, d: 3 };
    for (const [x, y] of SAIDAS[f.id]) m[x + ',' + y] = { x: f.porta[0][0], y: f.porta[0][1] + 1, d: 0 };
  }
  return m;
})();
export const portaEm = (x, y) => PORTAS[x + ',' + y] || null;
// Objetos soltos na praça (sólidos): placa na saída da ponte, barril e caixote ao lado do salão, lenha no centro de pastoral.
// v = variação da peça 'objetos' (0 barril, 1 caixote, 2 sacos, 3 mudas, 4 carrinho, 5 placa, 6 lenha, 7 vasos)
export const OBJETOS_PRACA = [{ x: 26, y: 39, v: 5 }, { x: 43, y: 28, v: 0 }, { x: 44, y: 28, v: 1 }, { x: 13, y: 28, v: 6 }, { x: 14, y: 28, v: 7 }];
// Mata fechada (desenhada como uma copa só, sem árvores soltas): as árvores da borda do mapa e da fileira atrás dos prédios
export const ehMata = (x, y) => y < ZONA_PRACA_Y || x < 0 || x >= W || y >= H || MATA.has(x + ',' + y);

// Rio: linha de cima da água em cada coluna (41 ou 42) e as pontes [x inicial, x final]
export const RIO_TOPO = x => (x <= 6 || (x >= 34 && x <= 42) || x >= 53 ? 41 : 42); // curvas suaves, pontes nos trechos retos
export const PONTES = [[28, 31], [12, 13]];

// Legenda
//  .  grama            ,  caminho de pedra    v  canteiro de flores
//  t  árvore           n  banco da praça
//  w  parede da igreja G  vitral              X  crucifixo (na parede)
//  W  parede de tijolo D  porta
//  f  piso da igreja   m  mármore (presbitério) e  degrau   c  tapete vermelho
//  p  banco da igreja  A  altar  L  ambão  S  sacrário  k  castiçal  C  cadeira presidencial
//  U  pia batismal     P  planta em vaso
//  h  piso de madeira  T  mesa  o  cadeira  K  balcão da cozinha
//  B  quadro das fases M  mural da Palavra
//  q  piso da pastoral N  imagem de Nossa Senhora  b  estante  s  sofá  r  tapete
//  Q  lousa do quiz    d  lote do bairro (cercado)  l  poste de luz  F  confessionário (na parede)  R  palco do salão
//  y  água do rio       j  ponte de madeira (minúsculas: Y e J maiúsculos são a cama e a lousa dos interiores)
//  x  vazio (fora das salas, na faixa dos interiores)   u  chão sob um prédio ou enfeite (sólido)   z  porta de um prédio (leva para dentro)
export const SOLID = new Set('twWGXpALSkCUPTKBMNbsnQdlIVFyux'.split(''));

export const INTERACT = {
  L: { id: 'lectio',   label: 'Fazer a Lectio Divina' },
  N: { id: 'terco',    label: 'Rezar o Terço' },
  B: { id: 'quadro',   label: 'Ver o Quadro das Fases' },
  M: { id: 'mural',    label: 'Ver o Mural da Palavra' },
  S: { id: 'sacrario', label: 'Visitar o Santíssimo' },
  Q: { id: 'quiz',     label: 'Responder o Quiz do dia' },
  I: { id: 'intencoes', label: 'Livro de Intenções' },
  V: { id: 'viasacra', label: 'Rezar a Via Sacra' },
  Z: { id: 'presepio', label: 'Presépio' },
  F: { id: 'confissao', label: 'Confessionário' },
};

function build() {
  const g = Array.from({ length: H }, () => Array(W).fill('.'));
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) g[y][x] = c; };
  const rect = (x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, c); };
  const tileAt0 = (x, y) => g[y]?.[x];
  const box = (a, wall, floor) => { rect(a.x, a.y, a.w, a.h, wall); rect(a.x + 1, a.y + 1, a.w - 2, a.h - 2, floor); };

  // Borda de árvores
  for (let x = 0; x < W; x++) { set(x, 0, 't'); set(x, H - 1, 't'); }
  for (let y = 0; y < H; y++) { set(0, y, 't'); set(W - 1, y, 't'); }

  // ================= FAIXA DOS INTERIORES (linhas 0..21): fechada, nunca aparece de fora =================
  // Os interiores da Igreja (no mesmo lugar de sempre: a missa usa estas coordenadas), do Salão e do
  // Centro de Pastoral ficam aqui. Entra-se pelas portas dos prédios na praça (PORTAS) e sai-se pela porta de dentro.
  rect(0, 0, W, ZONA_PRACA_Y, 'x');

  // ---------- Igreja Matriz ----------
  const ig = { ...AREAS.igreja, y: AREAS.igreja.y + 1, h: AREAS.igreja.h - 1 };   // nave e presbitério (linha 2 em diante)
  box(ig, 'w', 'f');
  rect(ig.x, ig.y - 1, ig.w, 1, 'w');                                               // parede do fundo mais alta
  rect(18, 3, 23, 5, 'm');        // presbitério
  rect(18, 8, 23, 1, 'e');        // degraus
  rect(28, 9, 3, 11, 'c');        // corredor central
  rect(28, 20, 3, 1, 'D');        // porta
  rect(27, 5, 5, 1, 'A');         // altar
  set(29, 3, 'S');                // sacrário
  set(29, 2, 'X');                // crucifixo
  set(25, 5, 'k'); set(33, 5, 'k');
  set(22, 6, 'L');                // ambão
  set(36, 4, 'C');
  set(35, 4, 'o'); set(37, 4, 'o');
  set(20, 4, 'o'); set(21, 4, 'o'); set(38, 4, 'o'); // lugares dos acólitos e coroinhas
  set(18, 3, 'P'); set(40, 3, 'P');
  for (const x of [20, 24, 34, 38]) set(x, 2, 'G');
  for (const y of [11, 15]) { set(17, y, 'G'); set(41, y, 'G'); }
  // bancos: dois de cada lado do corredor central, com uma passagem entre eles
  for (const y of [10, 12, 14, 16, 18]) for (const x of [19, 23, 33, 37]) rect(x, y, 3, 1, 'p');
  set(38, 19, 'U');               // pia batismal
  set(41, 13, 'F'); set(41, 14, 'F'); // confessionário embutido na parede da direita
  set(19, 19, 'k');

  // ---------- Salão Paroquial (x 2..15, y 7..20): palco no fundo, porta embaixo, para a praça ----------
  const sa = AREAS.salao;
  box(sa, 'W', 'h');
  rect(8, 20, 2, 1, 'D');
  rect(3, 7, 3, 1, 'B');          // quadro das fases
  rect(11, 7, 3, 1, 'M');         // mural da Palavra
  set(8, 7, 'X');
  rect(3, 8, 12, 3, 'R');         // palco (com cortinas nas pontas)
  // fileiras de cadeiras viradas para o palco, com corredor no meio
  for (let y = 12; y <= 15; y++) { rect(4, y, 4, 1, 'o'); rect(10, y, 4, 1, 'o'); }
  rect(15, 12, 1, 2, 'Q');        // lousa do quiz (parede lateral direita)
  // duas mesas perto da porta
  for (const tx of [3, 13]) { rect(tx, 18, 2, 1, 'T'); rect(tx, 17, 2, 1, 'o'); rect(tx, 19, 2, 1, 'o'); }
  set(6, 19, 'P'); set(11, 19, 'P');

  // ---------- Centro de Pastoral (x 43..57, y 7..20): porta embaixo, para a praça ----------
  const pa = AREAS.pastoral;
  box(pa, 'W', 'q');
  rect(49, 20, 2, 1, 'D');
  set(46, 7, 'X');
  set(53, 8, 'N');                // Nossa Senhora (Terço)
  set(52, 8, 'k'); set(54, 8, 'k');
  set(51, 8, 'P'); set(55, 8, 'P');
  rect(52, 9, 3, 2, 'r');
  set(45, 8, 'I');                // livro de intenções
  rect(47, 8, 3, 1, 'b');
  rect(48, 13, 4, 2, 'T');
  rect(48, 12, 4, 1, 'o');
  rect(48, 15, 4, 1, 'o');
  rect(44, 15, 1, 3, 'b');
  rect(53, 19, 3, 1, 's');
  set(44, 19, 'P'); set(56, 19, 'P');

  // ================= PRAÇA (linhas 22..40), no tamanho das artes =================
  for (let x = 0; x < W; x++) set(x, ZONA_PRACA_Y, 't');   // borda de mata atrás dos prédios
  rect(1, ZONA_PRACA_Y + 1, W - 2, 41 - ZONA_PRACA_Y - 1, '.');
  // prédios vistos de fora: a área do desenho é sólida, menos a porta (que leva para dentro)
  for (const f of FACHADAS) {
    rect(f.x0, f.y0, f.x1 - f.x0 + 1, f.y1 - f.y0 + 1, 'u');
    for (const [x, y] of f.porta) set(x, y, 'z');
  }
  rect(2, 29, W - 4, 2, ',');                       // rua da frente dos prédios
  for (const f of FACHADAS) for (let x = f.x0; x <= f.x1; x++) if (tileAt0(x, 29) === ',' && x >= f.x0 && f.y1 >= 29) set(x, 29, 'u');
  for (const f of FACHADAS) for (const [x, y] of f.porta) { set(x, y, 'z'); for (let yy = y + 1; yy <= 30; yy++) set(x, yy, ','); }
  rect(22, 31, 16, 7, ',');                         // praça de pedra em volta da imagem de Nossa Senhora
  rect(8, 36, 14, 1, ','); rect(38, 36, 12, 1, ',');  // trilhas para a gruta (até encostar nela) e para a horta
  rect(12, 37, 2, 4, ',');                          // descida para a ponte da esquerda
  for (const [x, y] of [[3, 32], [8, 31], [15, 33], [4, 38], [17, 38], [19, 34], [42, 32], [48, 31], [54, 33], [52, 38], [56, 36], [40, 38],
    [2, 35], [57, 39], [10, 39], [24, 39], [35, 39], [45, 40]]) if (tileAt0(x, y) === '.') set(x, y, 't');
  rect(18, 32, 3, 1, 'v'); rect(39, 32, 3, 1, 'v'); rect(14, 35, 3, 1, 'v'); rect(43, 35, 3, 1, 'v'); rect(26, 38, 2, 1, 'v'); rect(32, 38, 2, 1, 'v');
  for (const [x, y] of [[10, 37], [17, 33], [40, 33], [47, 38]]) { set(x, y, 'n'); set(x + 1, y, 'n'); }
  // laguinho do lado direito da praça, de margem irregular
  for (const [y, x0, x1] of [[32, 50, 53], [33, 49, 54], [34, 49, 54], [35, 50, 53]]) for (let x = x0; x <= x1; x++) set(x, y, 'y');
  set(LUGAR_Z.x, LUGAR_Z.y, 'Z');                   // manjedoura: o presépio é desenhado conforme o tempo litúrgico
  for (const o of OBJETOS_PRACA) if (tileAt0(o.x, o.y) === '.') set(o.x, o.y, 'u');
  // por último: a área de cada enfeite grande fica sólida (nada colocado antes pode deixá-la livre)
  for (const d of ENFEITES) if (d.solido) rect(d.solido[0], d.solido[1], d.solido[2], d.solido[3], 'u');

  // ---------- Bairro da Paróquia ----------
  for (let y = 38; y < H - 2; y++) { const x = AVENIDA_X(y); set(x, y, ','); set(x + 1, y, ','); }   // avenida da ponte ao bairro
  for (const topo of RUAS) for (let x = topo.ini; x <= topo.fim; x++) { set(x, topo[x], ','); set(x, topo[x] + 1, ','); }   // ruas
  for (const l of LOTS) rect(l.x, l.y, l.w, l.h, 'd');
  // lagos grandes: água, a avenida atravessa por uma ponte de madeira, e uma ilhota com árvore
  for (const l of LAGOS_BAIRRO) {
    for (const [y, x0, x1] of l.linhas) for (let x = x0; x <= x1; x++) {
      const ax = AVENIDA_X(y);
      set(x, y, x === ax || x === ax + 1 ? 'j' : 'y');
    }
    for (let j = 0; j < 2; j++) for (let i = -1; i <= 1; i++) set(l.ilha + i, l.yIlha + j, '.');
    set(l.ilha, l.yIlha, 't'); set(l.ilha + 1, l.yIlha + 1, 'v');
  }
  // Bancos de 2 lugares em todas as fileiras (as que já existem e as que forem abrindo): na grama logo acima da
  // rua, entre um lote e outro, olhando para a rua; um na metade esquerda e outro na direita, alternando o lugar
  const naFrenteDeLote = (x, y) => LOTS.some(l => y === l.y + l.h && x >= l.x && x <= l.x + l.w - 1);   // a entrada de cada lote fica livre
  RUAS.forEach((topo, ri) => {
    const vagas = [];
    for (let x = topo.ini + 1; x < topo.fim - 1; x++) {
      const y = topo[x] - 1;
      if (topo[x + 1] - 1 !== y || tileAt0(x, y) !== '.' || tileAt0(x + 1, y) !== '.') continue;
      if (naFrenteDeLote(x, y) || naFrenteDeLote(x + 1, y) || lotAt(x, y) || lotAt(x + 1, y)) continue;
      if (Math.abs(x - AVENIDA_X(y)) < 3) continue;
      vagas.push([x, y]);
    }
    for (const lado of [0, 1]) {
      const minhas = vagas.filter(([x]) => (lado ? x > 32 : x < 26));
      if (!minhas.length) continue;
      const [x, y] = minhas[(ri * 3 + lado * 5) % minhas.length];
      set(x, y, 'n'); set(x + 1, y, 'n');
    }
  });
  // árvores e canteiros soltos na grama entre as fileiras: nunca na frente de um lote (por onde se entra),
  // nem colados do lado dele, nem a menos de um tile da avenida
  const sorteio = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const frente = (x, y) => LOTS.some(l => y >= l.y + l.h && y <= l.y + l.h && x >= l.x - 1 && x <= l.x + l.w);
  const colado = (x, y) => lotAt(x - 1, y) || lotAt(x + 1, y);
  for (let y = 46; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    if (tileAt0(x, y) !== '.' || frente(x, y) || colado(x, y) || Math.abs(x - AVENIDA_X(y) - 0.5) < 2.6) continue;
    if (y < 50 && PONTES.some(([a, b]) => x >= a - 2 && x <= b + 2)) continue;   // saída das pontes livre
    if (['t', 'v'].includes(tileAt0(x - 1, y)) || ['t', 'v'].includes(tileAt0(x, y - 1))) continue;   // nada grudado
    const r = sorteio(x, y);
    if (r < 0.2) set(x, y, 't'); else if (r < 0.26) set(x, y, 'v');
  }

  // ---------- Rio entre a paróquia e o bairro, com pontes ----------
  // corre de um lado ao outro um pouco ondulado (3 tiles de largura); as pontes deixam passar
  for (let x = 1; x < W - 1; x++) {
    const topo = RIO_TOPO(x);
    for (let y = topo; y < topo + 3; y++) set(x, y, 'y');
  }
  for (const [x0, x1] of PONTES) for (let x = x0; x <= x1; x++) for (let y = 40; y <= 45; y++) if (tileAt0(x, y) === 'y') set(x, y, 'j');

  // ---------- Mata fechada em volta da cidade: duas colunas de cada lado e a borda de baixo ----------
  for (let y = ZONA_PRACA_Y; y < H; y++) for (const x of [0, 1, W - 2, W - 1]) if (tileAt0(x, y) === '.') set(x, y, 't');
  for (let x = 0; x < W; x++) for (const y of [H - 2, H - 1]) if (tileAt0(x, y) === '.') set(x, y, 't');
  // a beirada da mata avança e recua (até 3 tiles para dentro), só onde não encosta em caminho, lote ou água
  const seguro = (x, y) => tileAt0(x, y) === '.' && ![[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1]].some(([i, j]) => ',dyjzuvnl'.includes(tileAt0(x + i, y + j)))
    && !LOTS.some(l => x >= l.x - 1 && x <= l.x + l.w && y >= l.y - 1 && y <= l.y + l.h + 1);
  for (let y = ZONA_PRACA_Y + 1; y < H - 2; y++) {
    const fundo = k => Math.round(1.6 + Math.sin(y / 3.1 + k) * 1.1 + Math.sin(y / 7.3 + k * 2) * 0.9);
    for (let i = 2; i < 2 + fundo(0); i++) { if (!seguro(i, y)) break; set(i, y, 't'); }
    for (let i = W - 3; i > W - 3 - fundo(1.7); i--) { if (!seguro(i, y)) break; set(i, y, 't'); }
  }

  // ---------- Postes de luz (acendem à noite) ----------
  for (const [x, y] of [[6, 31], [16, 31], [21, 31], [38, 31], [43, 31], [53, 31], [21, 37], [38, 37], [28, 39], [31, 39],
    [28, 48], [31, 48], [28, 56], [31, 56], [28, 64], [31, 64], [28, 72], [31, 72],
    [14, 52], [45, 52], [14, 60], [45, 60], [14, 68], [45, 68],
    ...LOT_ROWS.slice(4).flatMap(r => [[28, r.y + 2], [31, r.y + 2], [14, r.y + 6], [45, r.y + 6]])]) if (tileAt0(x, y) === '.') set(x, y, 'l');

  // ---------- Via Sacra (parede da igreja)
  set(17, 13, 'V');               // quadro da Via Sacra na parede esquerda da igreja

  return g.map(r => r.join(''));
}

export const MAP = build();
// mata: as árvores ligadas à borda do mapa (por árvores vizinhas), a partir da fileira atrás dos prédios
const MATA = (() => {
  const m = new Set(), fila = [];
  const pega = (x, y) => { const k = x + ',' + y; if (x < 0 || y < ZONA_PRACA_Y || x >= W || y >= H || m.has(k) || MAP[y][x] !== 't') return; m.add(k); fila.push([x, y]); };
  for (let y = ZONA_PRACA_Y; y < H; y++) { pega(0, y); pega(W - 1, y); }
  for (let x = 0; x < W; x++) { pega(x, ZONA_PRACA_Y); pega(x, H - 1); }
  while (fila.length) { const [x, y] = fila.pop(); pega(x + 1, y); pega(x - 1, y); pega(x, y + 1); pega(x, y - 1); }
  return m;
})();

export function tileAt(x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return 't';
  return MAP[y][x];
}

// Lugares onde dá para sentar: bancos da igreja, bancos da praça/bairro, sofá e cadeiras
export const SEATS = new Set(['p', 'n', 's', 'o']);
export const isSeat = (x, y) => SEATS.has(tileAt(x, y));
// Para onde a pessoa olha sentada (0 baixo, 3 cima): na igreja, para o altar; nas cadeiras, para a mesa
export function seatFacing(x, y) {
  const c = tileAt(x, y);
  if (c === 'p') return 3;
  if (c === 'o') {
    if (tileAt(x, y + 1) === 'T') return 0;
    if (tileAt(x, y - 1) === 'T') return 3;
    return areaAt(x, y).id === 'salao' ? 3 : 0; // no Salão, as fileiras olham para o palco (no fundo, em cima)
  }
  return 0;
}

export function isWalkable(x, y) {
  return Number.isInteger(x) && Number.isInteger(y) && !SOLID.has(tileAt(x, y));
}

// Onde dá para andar na cidade, contando as construções do bairro (predios: lote -> construção).
// Construções abertas: só o miolo é sólido (o resto do lote é grama). Casas e construções fechadas: o lote inteiro
// e a faixa de grama ao lado que o desenho ocupa (o desenho é mais largo que o lote). Lote vazio e obra: cercados.
export const MIOLO_ABERTO = { fonte: [1, 1, 2, 2], poco: [1, 1, 2, 2], coreto: [0, 1, 4, 2], jardim: [1, 0, 2, 2], campinho: null };
const ocupaAoLado = b => b?.done && !(b.type in MIOLO_ABERTO) && b.type !== 'horta' && b.type !== 'lago' && b.type !== 'roda';
// Presépio da praça (montado do Advento até Santos Reis): o estábulo ocupa 3x2 tiles em volta da manjedoura (Z);
// o pastor fica à esquerda e os reis magos à direita quando aparecem. Enquanto está montado, não dá para pisar.
export function presepioSolido(x, y, info) {
  if (!info) return false;
  const dx = x - LUGAR_Z.x, dy = y - LUGAR_Z.y;
  if (dx >= -1 && dx <= 1 && (dy === -1 || dy === 0)) return true;          // estábulo
  if (dy === 0 && dx === -2 && (info.pecas || 0) >= 5) return true;         // pastor
  if (dy === 0 && dx >= 2 && dx <= 4 && info.reis) return true;             // reis magos
  return false;
}
export function caminhavelCidade(x, y, predios, presepio = null) {
  if (!Number.isInteger(x) || !Number.isInteger(y)) return false;
  if (presepioSolido(x, y, presepio)) return false;
  const ch = tileAt(x, y);
  if (ch === 'd') {
    const lot = lotAt(x, y), b = lot && predios?.[lot.id];
    if (b?.done && b.type in MIOLO_ABERTO) {
      const n = MIOLO_ABERTO[b.type];
      if (!n) return true;
      const lx = x - lot.x, ly = y - lot.y;
      return !(lx >= n[0] && lx < n[0] + n[2] && ly >= n[1] && ly < n[1] + n[3]);
    }
    return false;
  }
  if (SOLID.has(ch)) return false;
  if (predios) for (const dx of [-1, 1]) {                       // faixa ao lado de uma casa construída
    const lot = lotAt(x + dx, y);
    if (lot && (x === lot.x - 1 || x === lot.x + lot.w) && ocupaAoLado(predios[lot.id])) return false;
  }
  return true;
}

export function areaAt(x, y) {
  for (const [id, a] of Object.entries(AREAS)) {
    if (x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.h) return { id, ...a };
  }
  return { id: 'praca', name: 'Praça da Matriz' };
}

// Lugares onde nascem flores conforme o grupo conclui fases (2 por fase).
export const GARDEN_SLOTS = (() => {
  const slots = [];
  const order = [];
  for (let x = 2; x < W - 2; x++) { order.push([x, 32]); order.push([x, 39]); order.push([x, 40]); }
  // ordem que começa perto da igreja e se espalha
  order.sort((a, b) => Math.abs(a[0] - 29) - Math.abs(b[0] - 29) || a[1] - b[1]);
  for (const [x, y] of order) {
    if (tileAt(x, y) === '.' && (x + y) % 2 === 0) slots.push([x, y]);
  }
  return slots;
})();
