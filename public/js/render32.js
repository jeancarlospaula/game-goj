// Visual Novo em 32x32: desenha a cidade, os interiores, as construções e os enfeites com o tileset 32x32
// (public/img/tileset32/, gerado por scripts/tileset32.py). A lógica do jogo continua em tiles de 16; aqui cada
// tile vira 32 pixels de desenho, e o canvas é desenhado na metade do tamanho (o dobro de detalhe na tela).
import { TILE, W, H, tileAt, areaAt, seatFacing, RUAS, AVENIDA_X, ehMata, ZONA_PRACA_Y, OBJETOS_PRACA } from './map.js';
import { CORES_CASA } from './city.js';

export const R = 32;               // pixels de desenho por tile
let img = null, atlas = null;
export const pronto32 = () => !!(img && atlas);

// progresso(fração 0..1) é chamado enquanto a imagem do tileset baixa (para a barra da tela de carregamento)
async function baixarImagem(url, progresso) {
  const r = await fetch(url);
  const total = Number(r.headers.get('content-length')) || 0;
  let blob;
  if (r.body && total) {
    const leitor = r.body.getReader(), partes = [];
    let recebido = 0;
    for (;;) { const { done, value } = await leitor.read(); if (done) break; partes.push(value); recebido += value.length; progresso?.(Math.min(1, recebido / total)); }
    blob = new Blob(partes, { type: 'image/png' });
  } else blob = await r.blob();
  const url2 = URL.createObjectURL(blob);
  return new Promise((ok, erro) => { const im = new Image(); im.onload = () => ok(im); im.onerror = erro; im.src = url2; });
}
export async function carregarTileset32(progresso) {
  if (pronto32()) return true;
  try {
    const [a, i] = await Promise.all([
      fetch('/img/tileset32/tileset.json').then(r => r.json()),
      baixarImagem('/img/tileset32/tileset.png', progresso),
    ]);
    atlas = a.pecas; img = i;
    return true;
  } catch (e) { console.warn('Tileset 32 não carregou.', e); return false; }
}

const hash = (x, y, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// uma célula (cx, cy em tiles dentro da peça) desenhada em (dx, dy) do canvas de desenho
function cel(ctx, nome, cx, cy, dx, dy, w = 1, h = 1) {
  const p = atlas[nome]; if (!p) return;
  ctx.drawImage(img, p.x + cx * R, p.y + cy * R, w * R, h * R, dx, dy, w * R, h * R);
}
// a peça inteira com o canto em (dx, dy), no tamanho dela ou esticada
export function peca32(ctx, nome, dx, dy, dw, dh) {
  const p = atlas?.[nome]; if (!p) return false;
  ctx.drawImage(img, p.x, p.y, p.w, p.h, Math.round(dx), Math.round(dy), Math.round(dw ?? p.w), Math.round(dh ?? p.h));
  return true;
}
export const tamanho32 = nome => atlas?.[nome] || null;

// bloco 4x4 de autotile: escolhe a célula pelos vizinhos (bordas, cantos de fora e de dentro, variações)
function autotile(ctx, nome, igual, x, y, dx, dy) {
  const c = !igual(0, -1), d = !igual(1, 0), b = !igual(0, 1), e = !igual(-1, 0);
  let cx = 1, cy = 1;
  if (c || b || e || d) {
    cy = c ? 0 : b ? 2 : 1;
    cx = e ? 0 : d ? 2 : 1;
  } else if (!igual(-1, -1)) { cx = 0; cy = 3; }
  else if (!igual(1, -1)) { cx = 1; cy = 3; }
  else if (!igual(-1, 1)) { cx = 2; cy = 3; }
  else if (!igual(1, 1)) { cx = 3; cy = 3; }
  else { const v = hash(x, y, 9); if (v > 0.82) { cx = 3; cy = v > 0.94 ? 2 : v > 0.88 ? 1 : 0; } }
  cel(ctx, nome, cx, cy, dx, dy);
}

function grama(ctx, x, y, dx, dy) {
  const v = hash(x, y, 3);
  const i = v < 0.62 ? 0 : 1 + Math.floor(hash(x, y, 4) * 15);
  cel(ctx, 'grama', i % 4, Math.floor(i / 4), dx, dy);
}

// ------------------------------------------------------------------ chão e paredes de um tile
// t(dx, dy): letra do vizinho; base: piso por baixo de objetos; interior: dentro de uma construção do bairro
function chao(ctx, ch, t, x, y, dx, dy, base, interior) {
  const em = set => (ax, ay) => set.includes(t(ax, ay));
  switch (ch) {
    case '.': case 'Z': case 'u': case 'v': case 'n': case 'l': case 't': grama(ctx, x, y, dx, dy); return;
    case ',': case 'z': autotile(ctx, 'caminho_pedra', em(',zZ'), x, y, dx, dy); return;
    case 'y': autotile(ctx, 'agua_rio', em('yj'), x, y, dx, dy); return;
    case 'j': autotile(ctx, 'agua_rio', em('yj'), x, y, dx, dy); cel(ctx, 'ponte_madeira', t(-1, 0) !== 'j' ? 0 : t(1, 0) !== 'j' ? 2 : 1, 0, dx, dy); return;
    case 'd': autotile(ctx, 'terra_lote', em('d'), x, y, dx, dy); return;
    case '§': autotile(ctx, 'copa_mata', (ax, ay) => ehMata(x + ax, y + ay), x, y, dx, dy); return;   // mata fechada
    case 'x': // vazio; a fileira logo acima da praça vira mata fechada (aparece atrás dos prédios)
      if (t(0, 1) === 't' || t(0, 1) === 'u') {
        for (let i = 0; i < R; i += 2) for (let j = 0; j < R; j += 2) { ctx.fillStyle = hash(x * 16 + i, y * 16 + j, 5) > 0.5 ? '#1f3d18' : '#28501f'; ctx.fillRect(dx + i, dy + j, 2, 2); }
        return;
      }
      ctx.fillStyle = '#120c08'; ctx.fillRect(dx, dy, R, R); return;
    case 'f': cel(ctx, 'piso_pedra_igreja', Math.floor(hash(x, y, 5) * 4), 0, dx, dy); return;
    case 'm': case 'A': cel(ctx, 'marmore_presbiterio', Math.floor(hash(x, y, 6) * 4), 0, dx, dy); return;
    case 'e': cel(ctx, 'degrau_presbiterio', t(-1, 0) !== 'e' ? 0 : t(1, 0) !== 'e' ? 3 : 1 + (x % 2), 0, dx, dy); return;
    case 'c': autotile(ctx, 'tapete_vermelho', em('cD'), x, y, dx, dy); return;
    case 'h': case 'q': cel(ctx, 'madeira_salao', Math.floor(hash(x, y, 7) * 4), 0, dx, dy); return;
    case 'r': chao(ctx, base, t, x, y, dx, dy, base, interior); autotile(ctx, 'tapete_sala', em('r'), x, y, dx, dy); return;
    case 'R': cel(ctx, 'madeira_palco', t(0, 1) !== 'R' ? 3 : Math.floor(hash(x, y, 8) * 3), 0, dx, dy); return;
    case 'w': autotile(ctx, 'parede_pedra_igreja', em('wGXVFD'), x, y, dx, dy); return;
    case 'W': autotile(ctx, interior ? 'parede_reboco' : 'parede_tijolo', em('WGXBMQJDiE'), x, y, dx, dy); return;
  }
  // objetos: primeiro o chão de baixo
  chao(ctx, base, t, x, y, dx, dy, base, interior);
}

// paredes por trás dos objetos de parede
const DE_PAREDE = 'GXBMQJVFD';

// ------------------------------------------------------------------ objetos (desenhados por cima, de cima para baixo)
function objeto(ctx, ch, t, x, y, dx, dy, onde, interior) {
  const area = onde(x, y);
  const primeiro = (ch2 = ch) => t(-1, 0) !== ch2 && t(0, -1) !== ch2;
  const corrida = () => { let n = 0; while (t(n, 0) === ch) n++; return n; };
  const coluna = () => { let n = 0; while (t(0, n) === ch) n++; return n; };
  switch (ch) {
    case 't': // árvore: no chão, só a cerca viva da borda de cima; as árvores vão para a camada com profundidade (altos32)
      if (t(0, -1) === 'x') return cel(ctx, 'cerca_viva', x % 4, 0, dx, dy);
      return;
    case 'v': return cel(ctx, 'canteiro_flores', Math.floor(hash(x, y, 2) * 4), 0, dx, dy);
    case 'n': if (t(1, 0) === 'n' && t(-1, 0) !== 'n') peca32(ctx, 'banco_praca', dx, dy); return;
    case 'l': return; // poste: na camada com profundidade (altos32)
    case 'p': return cel(ctx, 'banco_igreja_alto', t(-1, 0) !== 'p' ? 0 : t(1, 0) !== 'p' ? 2 : 1, 0, dx, dy - R, 1, 2);   // encosto alto passa do tile
    case 'A': if (primeiro()) peca32(ctx, 'altar', dx, dy - R, corrida() * R, 2 * R); return;
    case 'S': return peca32(ctx, 'sacrario', dx, dy);
    case 'L': return peca32(ctx, 'ambao', dx, dy);
    case 'k': return peca32(ctx, 'castical', dx, dy);
    case 'C': return peca32(ctx, 'cadeira_presidencial', dx, dy);
    case 'o': { const f = seatFacing0(x, y, t, area); return cel(ctx, 'cadeira_alta', f === 3 ? 1 : 0, 0, dx, dy - R, 1, 2); }   // encosto alto passa do tile
    case 'U': return peca32(ctx, 'pia_batismal', dx, dy);
    case 'P': {
      if (area === 'igreja') return peca32(ctx, x < 29 ? 'imagem_nossa_senhora' : 'imagem_santo', dx, dy - R);
      return peca32(ctx, hash(x, y, 1) > 0.5 ? 'planta' : 'planta_2', dx, dy);
    }
    case 'N': return peca32(ctx, 'imagem_nossa_senhora', dx, dy - R);
    case 'I': return peca32(ctx, 'livro_intencoes', dx, dy);
    case 'T': { // mesa de qualquer tamanho
      const cx = t(-1, 0) !== 'T' ? 0 : t(1, 0) !== 'T' ? 2 : 1;
      const cy = t(0, -1) !== 'T' ? 0 : t(0, 1) !== 'T' ? 2 : 1;
      return cel(ctx, 'mesa', cx, cy, dx, dy);
    }
    case 'b': if (primeiro()) { const n = corrida(), m = coluna(); if (n >= 3) peca32(ctx, 'estante_larga', dx, dy - R, n * R, 2 * R); else for (let i = 0; i < Math.max(n, 1); i++) peca32(ctx, 'estante', dx + i * R, dy + (m - 2) * R, R, Math.max(m, 2) * R); } return;
    case 's': return cel(ctx, 'sofa', t(-1, 0) !== 's' ? 0 : t(1, 0) !== 's' ? 2 : 1, 0, dx, dy);
    case 'K': return cel(ctx, 'balcao_cozinha', t(-1, 0) !== 'K' ? 0 : t(1, 0) !== 'K' ? 2 : 1, 0, dx, dy);
    case 'O': return peca32(ctx, 'fogao', dx, dy - R);
    case 'Y': if (primeiro()) peca32(ctx, 'cama', dx, dy - R / 2, 2 * R, 2 * R); return;
    case 'R': if (t(-1, 0) !== 'R' && t(0, -1) !== 'R') { // cortinas nas pontas do palco
      const n = corrida(), m = coluna();
      peca32(ctx, 'palco_cortina', dx, dy, 2 * R * 0.8, m * R);
      ctx.save(); ctx.translate(dx + n * R, dy); ctx.scale(-1, 1); peca32(ctx, 'palco_cortina', 0, 0, 2 * R * 0.8, m * R); ctx.restore();
    } return;
    // de parede
    case 'G': { // vitral/janela na parede de cima (sobe 1 tile); nas paredes dos lados, vitral de lado
      const parede = q => 'wW'.includes(q) || DE_PAREDE.includes(q);
      if (parede(t(0, -1)) && parede(t(0, 1))) return peca32(ctx, 'vitral_lateral', dx, dy);
      return peca32(ctx, area === 'igreja' && !interior ? 'vitral' : 'janela', dx, dy - R);
    }
    case 'X': return area === 'igreja' ? peca32(ctx, 'crucifixo_grande', dx, dy - R) : peca32(ctx, 'crucifixo_parede', dx, dy);
    case 'V': return peca32(ctx, 'via_sacra', dx, dy);
    case 'F': if (t(0, -1) !== 'F') peca32(ctx, 'confessionario', dx, dy); return;
    case 'B': if (primeiro()) peca32(ctx, 'quadro_avisos', dx, dy, corrida() * R, R); return;
    case 'M': if (primeiro()) peca32(ctx, 'mural_palavra', dx, dy, corrida() * R, R); return;
    case 'Q': case 'J': if (primeiro()) { const n = corrida(), m = coluna(); if (m > 1) peca32(ctx, 'lousa_lateral', dx, dy, R, m * R); else peca32(ctx, 'lousa', dx, dy, n * R, R); } return;
    case 'D': if (t(-1, 0) !== 'D') { const n = corrida(); peca32(ctx, n >= 3 ? 'porta_igreja' : 'porta_simples', dx, dy, n * R, R); } return;
    case 'E': return peca32(ctx, 'tapete_saida', dx, dy);
    case 'i': return peca32(ctx, 'placa_construcao', dx, dy);
  }
}
// direção da cadeira (0 de frente para baixo, 3 de costas): mesa embaixo/em cima, ou o palco do Salão
function seatFacing0(x, y, t, area) {
  if (t(0, 1) === 'T') return 0;
  if (t(0, -1) === 'T') return 3;
  return area === 'salao' ? 3 : 0;
}

// ------------------------------------------------------------------ mapa e interiores
// Desenha uma grade (cidade ou interior) num canvas de 32 px por tile
function desenharGrade(tile, w, h, { base, interior = false, onde = () => null, chaoDe = ch => ch, depoisDoChao = null }) {
  const cv = document.createElement('canvas');
  cv.width = w * R; cv.height = h * R;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ch = tile(x, y), t = (ax, ay) => tile(x + ax, y + ay);
    const b = DE_PAREDE.includes(ch) ? (interior || areaAtSafe(onde, x, y) !== 'igreja' ? 'W' : 'w') : base(x, y);
    chao(ctx, chaoDe(ch, x, y), t, x, y, x * R, y * R, b, interior);
  }
  if (depoisDoChao) depoisDoChao(ctx);
  // objetos, linha por linha (os de baixo cobrem os de cima)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ch = tile(x, y);
    objeto(ctx, ch, (ax, ay) => tile(x + ax, y + ay), x, y, x * R, y * R, onde, interior);
  }
  return cv;
}
const areaAtSafe = (onde, x, y) => onde(x, y);

export function renderMap32() {
  const baseCidade = (x, y) => {
    const id = areaAt(x, y).id;
    if (id === 'igreja') return y <= 7 ? 'm' : y === 8 ? 'e' : 'f';
    if (id === 'salao') return 'h';
    if (id === 'pastoral') return 'q';
    return '.';
  };
  return desenharGrade(tileAt, W, H, {
    base: baseCidade, onde: (x, y) => { const id = areaAt(x, y).id; return ['igreja', 'salao', 'pastoral'].includes(id) ? id : null; },
    chaoDe: (ch, x, y) => ((ch === ',' && y >= Y_BAIRRO) || ehLago(x, y) ? '.' : (ch === 't' && ehMata(x, y)) || (ch === 'x' && y === ZONA_PRACA_Y - 1) ? '§' : ch),
    depoisDoChao: ctx => { ruasCurvas(ctx); laguinho(ctx); plantasBaixas(ctx); enfeitesAgua(ctx); },
  });
}

// ------------------------------------------------------------------ plantas baixas na grama (dá para pisar)
// capim, samambaia, moitinhas, frutinhas, flores do mato, folhagem e pedras com musgo, sorteados por tile;
// longe dos caminhos (a rua em curva passa um pouco da faixa) e das portas
const PESO_PLANTAS = [0.24, 0.14, 0.12, 0.08, 0.13, 0.12, 0.11, 0.06];
function plantasBaixas(ctx) {
  for (let y = ZONA_PRACA_Y + 1; y < H; y++) for (let x = 0; x < W; x++) {
    if (tileAt(x, y) !== '.' || hash(x, y, 31) > 0.24) continue;
    let perto = false;
    for (let j = -1; j <= 1 && !perto; j++) for (let i = -1; i <= 1; i++) if (',zujy'.includes(tileAt(x + i, y + j))) { perto = true; break; }
    if (perto) continue;
    let v = hash(x, y, 32), k = 0;
    while (k < PESO_PLANTAS.length - 1 && v > PESO_PLANTAS[k]) { v -= PESO_PLANTAS[k]; k++; }
    cel(ctx, 'plantas_baixas', k, 0, x * R, y * R);
  }
}

// ------------------------------------------------------------------ laguinho da praça (água acima do rio), em curva
// água parada (laguinho da praça e lago grande do bairro): tudo menos o rio, que corre nas linhas 40 a 46
const foraDoRio = y => y > ZONA_PRACA_Y && (y < 40 || y > 46);
const ehLago = (x, y) => foraDoRio(y) && (tileAt(x, y) === 'y' || tileAt(x, y) === 'j');
function laguinho(ctx) {
  const cels = [];
  for (let y = ZONA_PRACA_Y + 1; y < H; y++) for (let x = 0; x < W; x++) if (ehLago(x, y)) cels.push([(x + 0.5) * R, (y + 0.5) * R]);
  if (!cels.length) return;
  const p = atlas.agua_rio, t = atlas.terra_caminho;
  const pad = (px, py) => { const c = document.createElement('canvas'); c.width = c.height = R; c.getContext('2d').drawImage(img, px, py, R, R, 0, 0, R, R); return ctx.createPattern(c, 'repeat'); };
  const agua = pad(p.x + R, p.y + R), terra = pad(t.x, t.y);
  const forma = (extra, estilo) => {
    ctx.fillStyle = estilo; ctx.beginPath();
    for (const [x, y] of cels) { const r = R * 0.78 + extra; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); }
    ctx.fill();
  };
  ctx.save();
  forma(8, 'rgba(36,50,18,0.25)');       // sombra na grama
  forma(6, terra);                       // margem de terra batida
  forma(2, '#5a3e22');                   // barranco
  forma(0, agua);
  forma(-12, 'rgba(20,50,110,0.28)');    // fundo mais escuro no meio
  ctx.strokeStyle = 'rgba(200,235,255,0.55)'; ctx.lineWidth = 2;   // reflexo na beira de cima
  for (const [x, y] of cels) if (!cels.some(([a, b]) => a === x && b === y - R)) { ctx.beginPath(); ctx.arc(x, y, R * 0.78 - 3, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
  ctx.restore();
  // ponte de madeira por cima (a avenida do bairro), passando um pouco da margem nas duas pontas
  for (let y = ZONA_PRACA_Y + 1; y < H; y++) for (let x = 0; x < W; x++) {
    if (!foraDoRio(y) || tileAt(x, y) !== 'j') continue;
    const i = tileAt(x - 1, y) !== 'j' ? 0 : tileAt(x + 1, y) !== 'j' ? 2 : 1;
    if (tileAt(x, y - 1) !== 'j') cel(ctx, 'ponte_madeira', i, 0, x * R, y * R - 12);
    if (tileAt(x, y + 1) !== 'j') cel(ctx, 'ponte_madeira', i, 0, x * R, y * R + 12);
    cel(ctx, 'ponte_madeira', i, 0, x * R, y * R);
  }
}

// ------------------------------------------------------------------ água: vitórias-régias e pedras na margem
// o laguinho (acima do rio) tem bem mais folhas; as pedras ficam na beira, por cima do barranco
function enfeitesAgua(ctx) {
  const agua = (x, y) => tileAt(x, y) === 'y';
  for (let y = ZONA_PRACA_Y + 1; y < H; y++) for (let x = 0; x < W; x++) {
    if (!agua(x, y)) continue;
    const lago = foraDoRio(y);
    if (lago && [[-1, 0], [1, 0], [-2, 0], [2, 0]].some(([i, j]) => tileAt(x + i, y + j) === 'j')) continue;   // perto da ponte, nada
    const beiraCima = !agua(x, y - 1) && tileAt(x, y - 1) !== 'j', beiraBaixo = !agua(x, y + 1) && tileAt(x, y + 1) !== 'j';
    if ((lago || !beiraCima) && hash(x, y, 51) < (y < 40 ? 0.4 : lago ? 0.1 : 0.07)) cel(ctx, 'vitoria_regia', Math.floor(hash(x, y, 52) * 3), 0, x * R, y * R);
    if (lago) {                                    // no laguinho: pedras em volta, onde a margem faz curva
      const fora = [[0, -1], [1, 0], [0, 1], [-1, 0]].filter(([i, j]) => !agua(x + i, y + j));
      fora.forEach(([i, j], k) => { if (hash(x, y, 57 + k) < (y < 40 ? 0.4 : 0.22)) cel(ctx, 'pedras_margem', Math.floor(hash(x, y, 60 + k) * 3), 0, x * R + i * 20, y * R + j * 20); });
      continue;
    }
    if (beiraCima && hash(x, y, 53) < 0.24) cel(ctx, 'pedras_margem', Math.floor(hash(x, y, 54) * 3), 0, x * R, y * R - 12);
    if (beiraBaixo && hash(x, y, 55) < 0.2) cel(ctx, 'pedras_margem', Math.floor(hash(x, y, 56) * 3), 0, x * R, y * R + 14);
  }
}

// ------------------------------------------------------------------ ruas do bairro em curva
// Por onde se anda continua sendo a faixa de tiles da rua; o desenho segue uma linha suavizada por ela, então
// os degraus de um lote para o outro viram curvas. Pinta por cima da grama e por baixo dos objetos.
const Y_BAIRRO = 45;
const suaviza = (v, raio, vezes = 2) => {
  let a = v.slice();
  for (let k = 0; k < vezes; k++) a = a.map((_, i) => { let s = 0, n = 0; for (let j = i - raio; j <= i + raio; j++) if (a[j] != null) { s += a[j]; n++; } return s / n; });
  return a;
};
function ruasCurvas(ctx) {
  // trilhas de terra batida: a largura varia ao longo do caminho (borda solta), com pedrinhas na beira
  const p = atlas.terra_caminho;
  const ladrilho = document.createElement('canvas'); ladrilho.width = ladrilho.height = 2 * R;
  const lg = ladrilho.getContext('2d');
  for (let k = 0; k < 4; k++) lg.drawImage(img, p.x + k * R, p.y, R, R, (k % 2) * R, (k >> 1) * R, R, R);
  const padrao = ctx.createPattern(ladrilho, 'repeat');
  const linhas = [];
  for (const topo of RUAS) {
    const xs = [], ys = [];
    for (let x = topo.ini; x <= topo.fim; x++) { xs.push(x + 0.5); ys.push(topo[x] + 1); }
    linhas.push(suaviza(ys, 2).map((y, i) => [xs[i], y]));
  }
  const ys = [], xs = [];
  for (let y = Y_BAIRRO; y <= H - 3; y++) { ys.push(y + 0.5); xs.push(AVENIDA_X(y) + 1); }
  linhas.push(suaviza(xs, 3).map((x, i) => [x, ys[i]]).filter(([, y]) => y > Y_BAIRRO + 0.8));
  // bolinhas ao longo de cada linha: o raio sobe e desce devagar, com umas barriguinhas aqui e ali
  const bolas = [];
  linhas.forEach((l, k) => {
    let s = 0;
    for (let i = 0; i < l.length - 1; i++) {
      const [ax, ay] = l[i], [bx, by] = l[i + 1];
      for (let f = 0; f < 1; f += 0.2) {
        s += 0.2;
        const r = 0.98 + Math.sin(s * 0.8 + k * 1.7) * 0.12 + Math.sin(s * 2.1 + k) * 0.07 + Math.max(0, Math.sin(s * 0.37 + k * 2.3) - 0.75) * 0.9;
        bolas.push([(ax + (bx - ax) * f) * R, (ay + (by - ay) * f) * R, r * R]);
      }
    }
  });
  const camada = (extra, estilo) => {
    ctx.fillStyle = estilo; ctx.beginPath();
    for (const [x, y, r] of bolas) { ctx.moveTo(x + r + extra, y); ctx.arc(x, y, r + extra, 0, Math.PI * 2); }
    ctx.fill();
  };
  ctx.save();
  camada(5, 'rgba(36,50,18,0.22)');      // sombrinha na grama
  camada(2, '#7a5a30');                  // beirada de terra mais escura
  camada(0, padrao);
  // pedrinhas soltas na beira da trilha
  bolas.forEach(([x, y, r], i) => {
    if (hash(i, 7, 41) > 0.06) return;
    const a = hash(i, 8, 42) * Math.PI * 2, px = Math.round(x + Math.cos(a) * (r - 3)), py = Math.round(y + Math.sin(a) * (r - 3));
    ctx.fillStyle = '#5c5448'; ctx.fillRect(px - 1, py - 1, 5, 4);
    ctx.fillStyle = '#a8a090'; ctx.fillRect(px, py - 1, 3, 2);
    ctx.fillStyle = '#d0c8b6'; ctx.fillRect(px, py - 1, 1, 1);
  });
  ctx.restore();
}

export function renderInterior32(pl) {
  const paredePedra = pl.grid[0].includes('w');
  const base = (x, y) => (pl.tile(x, y - 1) === 'A' || pl.tile(x, y + 1) === 'A' || (y <= 2 && paredePedra) ? 'm' : pl.piso);
  return desenharGrade(pl.tile, pl.w, pl.h, { base, interior: !paredePedra, onde: () => (paredePedra ? 'igreja' : null) });
}

// ------------------------------------------------------------------ construções do bairro (192x160 de desenho = 96x80 do mundo, centradas no lote)
const PECA_PREDIO = {
  padaria: 'padaria', catequese: 'catequese', biblioteca: 'biblioteca', acolhida: 'acolhida', saude: 'saude', capela: 'capela',
  torre: 'torre_sino', santuario: 'santuario', coreto: 'coreto', fonte: 'fonte', poco: 'poco', horta: 'horta_comunitaria',
  jardim: 'jardim_maria', campinho: 'campinho',
};
const cachePredio = new Map();
// casa pintada pelo dono: parte do desenho de telhado vermelho e troca a cor do telhado e da parede (máscara),
// mantendo a luz e a sombra de cada pixel
const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
function rgbHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hslRgb(h, s, l) {
  if (!s) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}
export function casaPintada(cor) {
  const telhado = CORES_CASA.telhados[cor?.telhado]?.[1], parede = CORES_CASA.paredes[cor?.parede]?.[1];
  if (!pronto32() || !telhado || !parede || !atlas.casa_mascara) return null;
  const chave = 'pintada:' + cor.telhado + ':' + cor.parede;
  if (cachePredio.has(chave)) return cachePredio.get(chave);
  const p = atlas.casa_telhado_vermelho;
  const cv = document.createElement('canvas'); cv.width = p.w; cv.height = p.h;
  const g = cv.getContext('2d');
  peca32(g, 'casa_mascara', 0, 0);
  const mascara = g.getImageData(0, 0, p.w, p.h).data;
  g.clearRect(0, 0, p.w, p.h);
  peca32(g, 'casa_telhado_vermelho', 0, 0);
  const img = g.getImageData(0, 0, p.w, p.h), d = img.data;
  const parte = i => { const r = mascara[i], gg = mascara[i + 1], b = mascara[i + 2]; return !mascara[i + 3] ? 0 : r > gg + 50 && r > b + 50 ? 1 : gg > r + 40 && gg > b + 40 ? 2 : 0; };
  const media = [0, 0, 0], conta = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) { const k = parte(i); if (k) { media[k] += rgbHsl(d[i], d[i + 1], d[i + 2])[2]; conta[k]++; } }
  const alvo = [null, rgbHsl(...hexRgb(telhado)), rgbHsl(...hexRgb(parede))];
  for (let i = 0; i < d.length; i += 4) {
    const k = parte(i); if (!k) continue;
    const l = rgbHsl(d[i], d[i + 1], d[i + 2])[2], [h, sat, la] = alvo[k];
    const novo = hslRgb(h, sat, Math.max(0.04, Math.min(0.97, la + (l - media[k] / conta[k]) * (k === 1 ? 1.1 : 0.9))));
    d[i] = novo[0]; d[i + 1] = novo[1]; d[i + 2] = novo[2];
  }
  g.putImageData(img, 0, 0);
  cachePredio.set(chave, cv);
  return cv;
}
export function predio32(type, corTelhado, cor = null) {
  if (!pronto32()) return null;
  if (type === 'casa' && cor) { const pintada = casaPintada(cor); if (pintada) return pintada; }
  let nome = PECA_PREDIO[type];
  if (type === 'casa') {
    const n = parseInt((corTelhado || '#b5523b').slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    nome = Math.max(r, g, b) < 80 ? 'casa_telhado_preto' : Math.min(r, g, b) > 200 ? 'casa_telhado_branco' : b > r + 30 && b > g ? 'casa_telhado_azul' : 'casa_telhado_vermelho';
  }
  if (!nome || !atlas[nome]) return null;
  const chave = nome;
  if (cachePredio.has(chave)) return cachePredio.get(chave);
  const p = atlas[nome];
  const cv = document.createElement('canvas'); cv.width = p.w; cv.height = p.h;   // 192x160: 6x5 tiles de desenho
  peca32(cv.getContext('2d'), nome, 0, 0);
  cachePredio.set(chave, cv);
  return cv;
}
// lote vazio, travado ou em obra (x, y: canto do lote no mundo; ctx já na escala do mundo)
export function lote32(ctx, x, y, estado, prog) {
  if (!pronto32()) return false;
  if (estado === 'obra') { peca32(ctx, `obra_${prog < 0.34 ? 1 : prog < 0.67 ? 2 : 3}`, x, y, 64, 48); return true; }
  if (estado === 'travado') { ctx.fillStyle = 'rgba(30,18,10,0.3)'; ctx.fillRect(x, y, 64, 48); peca32(ctx, 'cadeado_lote', x + 24, y + 14, 16, 16); return true; }
  peca32(ctx, 'placa_lote', x + 24, y + 12, 16, 16);
  return true;
}

// ------------------------------------------------------------------ prédios e enfeites da praça (no mundo: metade do tamanho)
export function desenharNaPraca(ctx, s32, cx, by) {
  const p = atlas?.[s32]; if (!p) return false;
  const w = p.w / 2, h = p.h / 2;
  ctx.drawImage(img, p.x, p.y, p.w, p.h, Math.round(cx - w / 2), Math.round(by - h), w, h);
  return true;
}

// ------------------------------------------------------------------ enfeites das festas (no mundo: metade do tamanho)
const meia = (ctx, nome, x, y, cx = 0, cy = 0, w, h) => { // célula/peça desenhada na metade do tamanho
  const p = atlas?.[nome]; if (!p) return;
  const sw = (w ?? p.w / R) * R, sh = (h ?? p.h / R) * R;
  ctx.drawImage(img, p.x + cx * R, p.y + cy * R, sw, sh, Math.round(x), Math.round(y), sw / 2, sh / 2);
};
// Presépio: o estábulo desde o Advento; as figuras chegam com a novena (info.pecas), o Menino no Natal, os Reis no dia 6
// O altar redesenhado por cima de quem está atrás dele (o padre celebra atrás da mesa): na ordem de profundidade,
// entra logo depois da linha de trás, então a mesa cobre quem está ali e quem está na frente aparece por cima.
const ALTAR = (() => { for (let y = 0; y < H; y++) { const x = [...Array(W).keys()].find(x => tileAt(x, y) === 'A'); if (x != null) { let w = 0; while (tileAt(x + w, y) === 'A') w++; return { x, y, w }; } } return null; })();
export function altarNaFrente(ctx) {
  if (!pronto32() || !ALTAR) return null;
  return { ord: ALTAR.y - 0.4, f: () => peca32(ctx, 'altar', ALTAR.x * TILE, (ALTAR.y - 1) * TILE, ALTAR.w * TILE, 2 * TILE) };
}
// encosto da cadeira ou do banco da igreja por cima de quem senta de costas para a tela (virado para o altar,
// o palco ou a mesa). tile: 'o' cadeira, 'p' banco; t(dx): letra do vizinho na mesma linha (pontas do banco)
export function encostoCadeira32(ctx, tx, ty, tile = 'o', t = () => null) {
  const p = atlas?.[tile === 'p' ? 'banco_igreja_alto' : 'cadeira_alta']; if (!p) return;
  const col = tile === 'p' ? (t(-1) !== 'p' ? 0 : t(1) !== 'p' ? 2 : 1) : 1;
  ctx.drawImage(img, p.x + col * R, p.y, R, 2 * R, tx * TILE, (ty - 1) * TILE, TILE, 2 * TILE);
}
export function presepio32(ctx, tx, ty, info, now) {
  if (!pronto32() || !info) return false;
  const x = tx * TILE - 16, y = ty * TILE - 16, n = info.pecas || 0;
  meia(ctx, 'presepio_estabulo', x, y);
  if (n >= 1) { const g = 0.5 + Math.sin(now / 400) * 0.15; ctx.fillStyle = `rgba(255,214,120,${g * 0.45})`; ctx.beginPath(); ctx.arc(x + 42, y + 14, 6, 0, Math.PI * 2); ctx.fill(); }
  const fig = (i, fx, fy) => meia(ctx, 'presepio_figuras', x + fx, y + fy, i, 0, 1, 1);
  if (n >= 2) fig(4, 3, 15);              // boi
  if (n >= 3) fig(5, 29, 15);             // burro
  if (n >= 5) fig(3, -14, 16);            // pastor
  if (n >= 7) fig(1, 9, 13);              // José
  if (n >= 8) fig(0, 23, 13);             // Maria
  if (info.menino) { fig(2, 16, 17); ctx.fillStyle = 'rgba(255,240,170,0.3)'; ctx.beginPath(); ctx.arc(x + 24, y + 25, 8, 0, Math.PI * 2); ctx.fill(); }
  if (n >= 9) { const g = 0.6 + Math.sin(now / 300) * 0.4; ctx.fillStyle = `rgba(255,240,170,${g})`; ctx.beginPath(); ctx.arc(x + 24, y - 8, 4, 0, Math.PI * 2); ctx.fill(); }
  if (info.reis) for (let i = 0; i < 3; i++) meia(ctx, 'reis_magos', x + 48 + i * 11, y + 16 + (i % 2), i, 0, 1, 1);
  return true;
}
export function arvoreNatal32(ctx, tx, ty, now) {
  if (!pronto32()) return false;
  meia(ctx, 'arvore_natal', tx * TILE - 8, ty * TILE + 16 - 48);
  const g = (Math.sin(now / 350) + 1) / 2; // estrela piscando
  ctx.fillStyle = `rgba(255,240,170,${0.25 + g * 0.35})`; ctx.beginPath(); ctx.arc(tx * TILE + 8, ty * TILE - 29, 5, 0, Math.PI * 2); ctx.fill();
  return true;
}
// Luzinhas de Natal penduradas num prédio (x0, x1 em tiles; y em pixels do mundo): o fio faz curvinhas e as
// lâmpadas, maiores e coloridas, piscam em grupos. Para ser visto de longe, não um pontilhado.
const CORES_LUZ = ['#ff4a4a', '#ffd84a', '#4ad16a', '#4aa8ff', '#ff8ad8'];
export function luzesFachada32(ctx, x0, x1, y, now = 0, brilho = false) {
  const a = x0 * TILE, b = x1 * TILE, vao = 22, queda = 5;
  ctx.save();
  ctx.strokeStyle = 'rgba(30,22,16,0.85)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = a; x < b; x += vao) { const fim = Math.min(b, x + vao); ctx.moveTo(x, y); ctx.quadraticCurveTo((x + fim) / 2, y + queda * 2, fim, y); }
  ctx.stroke();
  let i = 0;
  for (let x = a; x < b; x += vao) {
    const fim = Math.min(b, x + vao);
    for (let k = 1; k <= 4; k++, i++) {
      const t = k / 5, px = x + (fim - x) * t, py = y + queda * 2 * 2 * t * (1 - t) + 1.5;
      const acesa = (Math.floor(now / 500) + i) % 3 !== 0;
      lampada(ctx, px, py, CORES_LUZ[i % CORES_LUZ.length], acesa, brilho);
    }
  }
  ctx.restore();
}
// uma lampadinha (de dia, só a cor; à noite, com um halo colorido em volta, somando luz)
function lampada(ctx, px, py, cor, acesa, brilho) {
  const x = Math.round(px), y = Math.round(py);
  if (brilho && acesa) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x + 0.5, y + 1.5, 0, x + 0.5, y + 1.5, 7);
    g.addColorStop(0, cor + 'aa'); g.addColorStop(1, cor + '00');
    ctx.fillStyle = g; ctx.fillRect(x - 7, y - 6, 15, 15);
    ctx.restore();
  }
  ctx.fillStyle = cor; ctx.globalAlpha = acesa ? 1 : 0.45; ctx.fillRect(x - 1, y, 3, 3);
  if (acesa) { ctx.globalAlpha = brilho ? 1 : 0.35; ctx.fillStyle = brilho ? '#ffffff' : cor; ctx.fillRect(x, y + 1, 1, 1); if (!brilho) ctx.fillRect(x - 2, y - 1, 5, 5); }
  ctx.globalAlpha = 1;
}
// Pontes (de madeira, sobre o rio e os lagos): [{ x0, x1, y0, y1 }] em tiles, achadas no mapa
export const PONTES32 = (() => {
  const vistos = new Set(), lista = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (tileAt(x, y) !== 'j' || vistos.has(x + ',' + y)) continue;
    let x1 = x; while (tileAt(x1 + 1, y) === 'j') x1++;
    let y1 = y; while (tileAt(x, y1 + 1) === 'j') y1++;
    for (let j = y; j <= y1; j++) for (let i = x; i <= x1; i++) vistos.add(i + ',' + j);
    lista.push({ x0: x, x1, y0: y, y1 });
  }
  return lista;
})();
// Luzinhas de Natal nas duas grades de uma ponte (fio ondulando de leve ao longo da grade)
export function luzesPonte32(ctx, p, now = 0, brilho = false) {
  const ya = p.y0 * TILE - 6, yb = (p.y1 + 1) * TILE + 6;
  [p.x0 * TILE + 1, (p.x1 + 1) * TILE - 2].forEach((gx, lado) => {
    ctx.save(); ctx.strokeStyle = 'rgba(30,22,16,0.8)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let y = ya; y <= yb; y += 2) { const x = gx + Math.sin(y / 6) * 1.2; y === ya ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.stroke(); ctx.restore();
    let i = lado * 2;
    for (let y = ya + 2; y < yb; y += 6, i++) lampada(ctx, gx + Math.sin(y / 6) * 1.2, y - 1, CORES_LUZ[i % CORES_LUZ.length], (Math.floor(now / 500) + i) % 3 !== 0, brilho);
  });
}
// Coroa do Advento num suporte de madeira, na escala dos personagens (tx, ty: tile onde fica o pé do suporte).
// As velas acendem uma por semana: 1ª, 2ª, a rosa na 3ª (Gaudete) e a 4ª. A chama tremula e brilha.
export function coroaAdvento32(ctx, tx, ty, velas, now = 0) {
  const p = atlas?.coroa_advento; if (!p) return false;
  const cx = tx * TILE + 8, chao = (ty + 1) * TILE - 2, tam = 26, x0 = cx - tam / 2, y0 = chao - 13 - tam * 0.75;
  ctx.save();
  ctx.fillStyle = 'rgba(20,12,6,0.35)'; ctx.fillRect(cx - 7, chao - 1, 14, 3);                       // sombra
  ctx.fillStyle = '#4a2c18'; ctx.fillRect(cx - 6, chao - 14, 2, 14); ctx.fillRect(cx + 4, chao - 14, 2, 14); ctx.fillRect(cx - 1, chao - 14, 2, 13);   // pés
  ctx.fillStyle = '#8a5a32'; ctx.fillRect(cx - 8, chao - 15, 16, 3); ctx.fillStyle = '#a8743f'; ctx.fillRect(cx - 8, chao - 15, 16, 1);   // tampo
  ctx.drawImage(img, p.x, p.y, p.w, p.h, Math.round(x0), Math.round(y0), tam, tam);
  for (let i = 0; i < Math.min(4, velas || 0); i++) {                                                // chamas das velas acesas
    const vx = x0 + ([7, 13, 19, 25][i] / 32) * tam + 0.5, vy = y0 + ((8 + (i % 2) * 2) / 32) * tam;
    const t = Math.sin(now / 120 + i * 1.7) * 0.5 + 0.5;
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(vx, vy - 3, 0, vx, vy - 3, 8 + t * 2);
    g.addColorStop(0, 'rgba(255,190,90,0.7)'); g.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = g; ctx.fillRect(vx - 9, vy - 11, 18, 18);
    ctx.globalCompositeOperation = 'source-over';
    const fx = Math.round(vx), fy = Math.round(vy) - Math.round(t);          // chama: gota laranja com miolo claro
    ctx.fillStyle = '#ff8a20'; ctx.fillRect(fx - 1, fy - 4, 3, 4); ctx.fillRect(fx, fy - 6, 1, 2);
    ctx.fillStyle = '#ffd860'; ctx.fillRect(fx, fy - 4, 1, 3);
    ctx.fillStyle = '#fffbe0'; ctx.fillRect(fx, fy - 2, 1, 1);
  }
  ctx.restore();
  return true;
}
// Guirlanda de Natal com laço vermelho (x, y: centro, em pixels do mundo)
export function guirlanda32(ctx, x, y, r = 7) {
  ctx.save();
  for (let k = 0; k < 28; k++) {
    const ang = (k / 28) * Math.PI * 2, px = x + Math.cos(ang) * r, py = y + Math.sin(ang) * r;
    ctx.fillStyle = k % 3 ? '#2f7a3a' : '#4a9a4a'; ctx.fillRect(Math.round(px) - 2, Math.round(py) - 2, 4, 4);
  }
  for (const [dx, dy] of [[-4, -5], [5, -3], [-6, 3], [3, 5], [6, 1]]) { ctx.fillStyle = '#e03030'; ctx.fillRect(x + dx, y + dy, 2, 2); }   // frutinhas
  ctx.fillStyle = '#c81e2e'; ctx.fillRect(x - 4, y + r - 2, 3, 3); ctx.fillRect(x + 1, y + r - 2, 3, 3); ctx.fillRect(x - 1, y + r - 1, 2, 2);   // laço
  ctx.fillRect(x - 3, y + r + 1, 2, 4); ctx.fillRect(x + 1, y + r + 1, 2, 4);
  ctx.restore();
}
export function luzesNatal32(ctx, x0, x1, ty) {
  if (!pronto32()) return false;
  for (let x = x0; x < x1; x += 2) meia(ctx, 'luzes_natal', x * TILE, ty * TILE - 6, 0, 0, Math.min(2, x1 - x), 1);
  return true;
}
export function bandeirinhas32(ctx, x0, x1, ty) {
  if (!pronto32()) return false;
  for (let x = x0; x < x1; x += 2) meia(ctx, 'bandeirinhas', x * TILE, ty * TILE - 6, 0, 0, Math.min(2, x1 - x), 1);
  return true;
}
export function barraca32(ctx, tx, ty) {
  if (!pronto32()) return false;
  meia(ctx, 'barraca_festa', tx * TILE - 16, ty * TILE - 32);
  return true;
}

// ------------------------------------------------------------------ árvores e postes com profundidade
// Desenhados junto com os personagens, na ordem da linha do chão: quem passa atrás da copa fica escondido.
let cacheAltos = null;
export function altos32() {
  if (!pronto32()) return [];
  if (cacheAltos) return cacheAltos;
  const lista = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = tileAt(x, y), t = (ax, ay) => tileAt(x + ax, y + ay);
    if (ch === 't') {
      if (t(0, -1) === 'x') continue;                                              // cerca viva (está no chão)
      let nome;
      if (ehMata(x, y)) {
        // a mata é uma copa só; na beirada de dentro, alguns pinheiros e árvores na frente dela dão profundidade
        const beira = !ehMata(x + 1, y) || !ehMata(x - 1, y) || !ehMata(x, y + 1);
        if (!beira || hash(x, y, 78) > 0.45) continue;
        nome = hash(x, y, 79) > 0.4 ? 'pinheiro' : 'arvore_copa_larga';
      } else {
        if ((t(-1, 0) === 't' && t(1, 0) === 't' && x % 3) || (t(0, -1) === 't' && t(0, 1) === 't' && y % 3)) continue;
        const v = hash(x, y, 77);
        nome = v > 0.8 ? 'arvore_florida' : v > 0.66 ? 'pinheiro' : v > 0.5 ? 'arvore_copa_larga' : v > 0.4 ? 'arvore_pequena' : 'arvore_verde';
      }
      const p = atlas[nome];
      lista.push({ ord: y + 0.55, nome, x: x * TILE + TILE / 2 - p.w / 4, y: y * TILE + TILE - p.h / 2 + 2, w: p.w / 2, h: p.h / 2 });
    } else if (ch === 'l') {
      lista.push({ ord: y + 0.5, nome: 'poste', x: x * TILE, y: y * TILE - TILE, w: TILE, h: 2 * TILE });
    }
  }
  for (const o of OBJETOS_PRACA) lista.push({ ord: o.y + 0.5, nome: 'objetos', cel: o.v, x: o.x * TILE, y: o.y * TILE, w: TILE, h: TILE });
  return (cacheAltos = lista);
}
export function desenharAlto(ctx, a) {
  const p = atlas[a.nome];
  if (a.cel != null) return ctx.drawImage(img, p.x + a.cel * R, p.y, R, R, Math.round(a.x), Math.round(a.y), a.w, a.h);
  ctx.drawImage(img, p.x, p.y, p.w, p.h, Math.round(a.x), Math.round(a.y), a.w, a.h);
}

// Objetos de quintal encostados nos cantos da frente de cada construção (na faixa ao lado, por onde não se passa)
const OBJETOS_DO_TIPO = {
  padaria: [2, 0], horta: [4, 3], catequese: [5, null], biblioteca: [null, 1], acolhida: [7, 6], saude: [null, 7],
  capela: [7, 7], santuario: [7, 7], torre: [6, null],
};
export function objetosLote32(ctx, lot, type) {
  if (!pronto32()) return;
  let par = OBJETOS_DO_TIPO[type];
  if (!par && type === 'casa') {
    const v = hash(lot.x, lot.y, 141);
    if (v > 0.6) return;
    const obj = [6, 1, 7, 0][Math.floor(hash(lot.x, lot.y, 142) * 4)];
    par = v < 0.3 ? [obj, null] : [null, obj];
  }
  if (!par) return;
  const p = atlas.objetos, y = (lot.y + 2) * TILE;
  par.forEach((v, i) => { if (v != null) ctx.drawImage(img, p.x + v * R, p.y, R, R, (i ? lot.x + lot.w : lot.x - 1) * TILE, y, TILE, TILE); });
}

// grama da cidade por cima da terra de um lote construído (4x3 tiles; x, y: canto do lote no mundo)
export function gramaLote32(ctx, x, y) {
  if (!pronto32()) return false;
  const tx = Math.round(x / TILE), ty = Math.round(y / TILE);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
    const v = hash(tx + i, ty + j, 3), n = v < 0.62 ? 0 : 1 + Math.floor(hash(tx + i, ty + j, 4) * 15);
    const p = atlas.grama;
    ctx.drawImage(img, p.x + (n % 4) * R, p.y + Math.floor(n / 4) * R, R, R, x + i * TILE, y + j * TILE, TILE, TILE);
  }
  return true;
}
