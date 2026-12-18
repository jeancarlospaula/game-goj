// Mapa do jogo: compartilhado entre cliente (navegador) e servidor (Node).
// Cada tile é um caractere. A legenda está em TILES abaixo.

export const TILE = 16;
export const W = 60;
export const H = 126;

// Áreas (retângulos externos, incluindo paredes)
export const AREAS = {
  igreja:   { name: 'Igreja Matriz',      x: 17, y: 2,  w: 25, h: 19 },
  salao:    { name: 'Salão Paroquial',    x: 2,  y: 7,  w: 14, h: 14 }, // à esquerda da Igreja, porta para a praça
  pastoral: { name: 'Centro de Pastoral', x: 43, y: 7,  w: 15, h: 14 }, // à direita da Igreja, porta para a praça
  bairro:   { name: 'Bairro da Paróquia', x: 1,  y: 44, w: 58, h: 80 },
};

// Lotes do bairro: área de 4x3 tiles (cercada); a linha de baixo é a calçada.
// Cada fileira é liberada quando o grupo conclui um certo número de fases.
// As 4 primeiras fileiras abrem só com fases; da 5ª em diante, a cidade cresce para o sul quando as fileiras
// de cima estão 75% construídas (e o grupo tem fases suficientes).
const LOT_ROWS = [0, 3, 7, 12, 18, 25, 32, 40, 50, 60].map((unlock, i) => ({ y: 46 + i * 8, unlock }));
export const OCUPACAO_PARA_CRESCER = 0.75;
const LOT_XS = [3, 9, 15, 21, 33, 39, 45, 51];
export const LOTS = LOT_ROWS.flatMap((r, ri) => LOT_XS.map((x, xi) => ({
  id: `L${ri + 1}-${xi + 1}`, x, y: r.y, w: 4, h: 3, unlock: r.unlock, row: ri,
})));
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

export const SPAWN = { x: 29, y: 22 };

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
export const SOLID = new Set('twWGXpALSkCUPTKBMNbsnQdlIVFy'.split(''));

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

  // Caminhos
  rect(2, 23, 56, 2, ',');
  rect(28, 21, 3, 2, ',');
  rect(8, 21, 2, 2, ',');         // saída do Salão
  rect(49, 21, 2, 2, ',');        // saída do Centro de Pastoral

  // ---------- Igreja Matriz ----------
  const ig = AREAS.igreja;
  box(ig, 'w', 'f');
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
  for (const y of [10, 12, 14, 16, 18]) { rect(19, y, 8, 1, 'p'); rect(32, y, 8, 1, 'p'); }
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

  // ---------- Praça ----------
  set(22, 21, 'n'); set(23, 21, 'n'); set(35, 21, 'n'); set(36, 21, 'n');
  rect(25, 21, 2, 1, 'v'); rect(32, 21, 2, 1, 'v');
  rect(18, 21, 3, 1, 'v'); rect(38, 21, 3, 1, 'v');
  for (const [x, y] of [[5, 4], [11, 2], [13, 4], [48, 4], [54, 2], [44, 3], [25, 41], [34, 41]]) set(x, y, 't');

  // ---------- Parque (onde ficavam o Salão e o Centro de Pastoral) ----------
  for (const [x, y] of [[4, 28], [9, 31], [5, 36], [14, 34], [20, 29], [22, 37], [11, 39], [17, 40],
    [37, 28], [41, 33], [46, 29], [52, 31], [56, 36], [48, 38], [39, 39], [54, 27], [26, 37], [33, 35], [2, 33], [57, 33]]) set(x, y, 't');
  rect(6, 32, 3, 1, 'v'); rect(16, 30, 2, 1, 'v'); rect(18, 36, 3, 1, 'v'); rect(32, 31, 2, 1, 'v');
  rect(43, 31, 3, 1, 'v'); rect(50, 35, 3, 1, 'v'); rect(44, 38, 2, 1, 'v');
  rect(4, 33, 25, 1, ','); rect(31, 33, 25, 1, ',');   // trilhas do parque
  set(10, 26, 'n'); set(16, 26, 'n'); set(44, 26, 'n'); set(50, 26, 'n');
  set(12, 32, 'n'); set(13, 32, 'n'); set(46, 32, 'n'); set(47, 32, 'n');

  // ---------- Bairro da Paróquia ----------
  rect(29, 25, 2, H - 27, ',');               // avenida que desce da praça
  for (const r of LOT_ROWS) rect(2, r.y + 4, W - 4, 2, ',');      // ruas
  for (const l of LOTS) rect(l.x, l.y, l.w, l.h, 'd');
  for (const [x, y] of [[27, 46], [32, 54], [27, 62], [32, 70], [27, 70], [32, 46], [57, 47], [2, 55], [57, 63], [2, 71]]) set(x, y, 't');
  LOT_ROWS.slice(4).forEach((r, i) => { set(i % 2 ? 32 : 27, r.y, 't'); set(i % 2 ? 2 : 57, r.y + 1, 't'); });
  // Bancos de 2 lugares pelo bairro (x, y = lugar da esquerda)
  for (const [x, y] of [
    [25, 49], [31, 57], [25, 65], [31, 73],          // junto à avenida
    [39, 52], [21, 60], [51, 68],                    // nas calçadas das ruas
    ...LOT_ROWS.slice(4).map((r, i) => [i % 2 ? 31 : 25, r.y + 3]), // nas fileiras novas
  ]) if (tileAt0(x, y) === '.' && tileAt0(x + 1, y) === '.') { set(x, y, 'n'); set(x + 1, y, 'n'); }

  // ---------- Rio entre a paróquia e o bairro, com pontes ----------
  // corre de um lado ao outro um pouco ondulado (3 tiles de largura); as pontes deixam passar
  for (let x = 1; x < W - 1; x++) {
    const topo = RIO_TOPO(x);
    for (let y = topo; y < topo + 3; y++) set(x, y, 'y');
  }
  for (const [x0, x1] of PONTES) for (let x = x0; x <= x1; x++) for (let y = 40; y <= 45; y++) if (tileAt0(x, y) === 'y') set(x, y, 'j');

  // ---------- Postes de luz (acendem à noite) ----------
  for (const [x, y] of [[6, 22], [22, 22], [36, 22], [52, 22], [24, 26], [34, 26],
    [28, 30], [31, 36], [28, 42],
    [28, 48], [31, 48], [28, 56], [31, 56], [28, 64], [31, 64], [28, 72], [31, 72],
    [14, 52], [45, 52], [14, 60], [45, 60], [14, 68], [45, 68],
    ...LOT_ROWS.slice(4).flatMap(r => [[28, r.y + 2], [31, r.y + 2], [14, r.y + 6], [45, r.y + 6]])]) if (tileAt0(x, y) === '.') set(x, y, 'l');

  // ---------- Presépio (praça, ao lado da igreja) e Via Sacra (parede da igreja)
  set(40, 27, 'Z');               // manjedoura: o presépio é desenhado conforme o tempo litúrgico
  set(17, 13, 'V');               // quadro da Via Sacra na parede esquerda da igreja

  return g.map(r => r.join(''));
}

export const MAP = build();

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
  for (let x = 2; x < W - 2; x++) { order.push([x, 22]); order.push([x, 25]); order.push([x, 26]); }
  // ordem que começa perto da igreja e se espalha
  order.sort((a, b) => Math.abs(a[0] - 29) - Math.abs(b[0] - 29) || a[1] - b[1]);
  for (const [x, y] of order) {
    if (tileAt(x, y) === '.' && (x + y) % 2 === 0) slots.push([x, y]);
  }
  return slots;
})();
