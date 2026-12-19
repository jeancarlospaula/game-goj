// Visual "Novo": uma segunda pele para a pixel art, mais rica (luz quente, texturas, telhados de telha).
// Não muda o mapa nem as regras: só como cada tile é desenhado. O visual clássico continua em art.js.
// Padrão para todos; quem preferir escolhe o Clássico em Ajustes (localStorage 'visual' = 'classico').

import { tilesetPronto, desenharTextura, desenharPeca, encaixarPeca, peca } from './tileset.js';

export const VISUAL_NOVO = typeof localStorage !== 'undefined' && localStorage.getItem('visual') !== 'classico';   // o Novo é o padrão; o Clássico fica em Ajustes

// ------------------------------------------------------------------ ruído e cores
const hash = (x, y, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// ruído suave em coordenadas do mundo (contínuo entre tiles)
function ruido(X, Y, escala, s = 0) {
  const gx = X / escala, gy = Y / escala, x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0, s), b = hash(x0 + 1, y0, s), c = hash(x0, y0 + 1, s), d = hash(x0 + 1, y0 + 1, s);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const rgbCache = new Map();
const rgb = hex => {
  let v = rgbCache.get(hex);
  if (!v) { const n = parseInt(hex.slice(1), 16); v = [n >> 16, (n >> 8) & 255, n & 255]; rgbCache.set(hex, v); }
  return v;
};
let buf = null;
// pinta o tile inteiro pixel a pixel (rápido: ImageData), fn(X, Y, x, y) -> cor
function pintar(h, fn) {
  buf ||= h.ctx.createImageData(16, 16);
  const d = buf.data;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const [r, g, b] = rgb(fn(h.tx * 16 + x, h.ty * 16 + y, x, y));
    const i = (y * 16 + x) * 4;
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
  }
  h.ctx.putImageData(buf, h.ox, h.oy);
}
const escolhe = (lista, v) => lista[Math.max(0, Math.min(lista.length - 1, Math.floor(v * lista.length)))];

// ------------------------------------------------------------------ paletas
const GRAMA = ['#43701f', '#527f27', '#64952d', '#77a938']; // tons quentes da arte de referência
const TERRA = ['#8a6440', '#9c7349', '#ad8254'];
const AGUA = { fundo: '#2c74b8', meio: '#3586c9', claro: '#4b9bd8', brilho: '#b5e2f7', sombra: '#215f9c' };
const MADEIRA = ['#9a6538', '#a8703f', '#b67c47', '#c48a52'];
const OUTL = '#2b1c14';

// ------------------------------------------------------------------ chão
function grama(h) {
  pintar(h, (X, Y) => {
    const n = ruido(X, Y, 18) * 0.7 + ruido(X, Y, 6, 3) * 0.3;
    return escolhe(GRAMA, n + (BAYER[Y & 3][X & 3] / 16 - 0.5) * 0.22);
  });
  const { p, r } = h;
  // tufos de capim
  for (let i = 0; i < 4; i++) {
    if (r(i + 60) < 0.4) continue;
    const x = 1 + Math.floor(r(i) * 13), y = 2 + Math.floor(r(i + 20) * 12);
    p(x, y + 1, 1, 1, '#33692a'); p(x - 1, y, 1, 1, '#33692a'); p(x + 1, y, 1, 1, '#33692a');
    p(x, y, 1, 1, '#7cc254'); p(x - 1, y - 1, 1, 1, '#8fd062'); p(x + 1, y - 1, 1, 1, '#8fd062');
  }
  // florzinhas soltas
  if (r(90) > 0.88) {
    const cor = escolhe(['#ffffff', '#f7d84a', '#f49ac1', '#b9a0f5'], r(91));
    for (let i = 0; i < 2 + Math.floor(r(92) * 3); i++) {
      const x = 2 + Math.floor(r(i + 93) * 12), y = 2 + Math.floor(r(i + 99) * 12);
      p(x - 1, y, 3, 1, cor); p(x, y - 1, 1, 3, cor); p(x, y, 1, 1, '#f3b33d');
    }
  }
}

function caminho(h) {
  // pedras arredondadas em fileiras desencontradas (contínuas no mundo)
  pintar(h, (X, Y) => {
    const fila = Math.floor(Y / 5), off = (fila % 2) * 3;
    const col = Math.floor((X + off) / 6), lx = (X + off) % 6, ly = Y % 5;
    if (lx === 5 || ly === 4) return '#8a5734';
    if ((lx === 0 || lx === 4) && (ly === 0 || ly === 3)) return '#98633c';
    const base = escolhe(['#af7a52', '#ba855e', '#c8936c', '#c18c65'], hash(col, fila, 7)); // calçamento da arte
    if (ly === 0 || (lx === 0 && ly < 3)) return '#d39e77';
    if (ly === 3) return '#a06c45';
    return base;
  });
}

function rio(h) {
  const { tile } = h;
  const agua = (dx, dy) => { const t = tile(dx, dy); return t === 'y' || t === 'j'; };
  const cimaTerra = !agua(0, -1), baixoTerra = !agua(0, 1);
  const esqTerra = !agua(-1, 0) && tile(-1, 0) !== 't', dirTerra = !agua(1, 0) && tile(1, 0) !== 't';
  pintar(h, (X, Y, x, y) => {
    if (cimaTerra && y < 3) return y < 2 ? escolhe(GRAMA, 0.6 + (BAYER[Y & 3][X & 3] / 16 - 0.5) * 0.3) : '#2f6a27';
    if (baixoTerra && y > 12) return y > 13 ? escolhe(GRAMA, 0.5) : '#6e5236';
    if (esqTerra && x < 2) return '#6e5236';
    if (dirTerra && x > 13) return '#6e5236';
    if (cimaTerra && y < 5) return AGUA.sombra;
    const n = ruido(X, Y * 2.2, 10, 5);
    if (n > 0.78 && ((X + Y) & 1)) return AGUA.claro;
    return n > 0.45 ? AGUA.meio : AGUA.fundo;
  });
  const { p, r } = h;
  for (let i = 0; i < 2; i++) { const x = 1 + Math.floor(r(i) * 11); const y = 6 + Math.floor(r(i + 5) * 5); p(x, y, 3, 1, AGUA.brilho); p(x + 1, y - 1, 1, 1, '#e4f5fd'); }
  if (r(30) > 0.84) { // vitória-régia com flor
    p(3, 7, 5, 3, '#3f8f3a'); p(4, 6, 3, 1, '#3f8f3a'); p(5, 8, 1, 1, '#2c6e2a'); p(4, 7, 2, 1, '#5cb24e');
    if (r(31) > 0.5) { p(6, 6, 2, 2, '#f7b6d2'); p(6, 6, 1, 1, '#ffffff'); }
  }
}

function ponte(h) {
  const { p, r, tile } = h;
  p(0, 0, 16, 16, AGUA.sombra);
  for (let y = 0; y < 16; y += 4) {
    const c = escolhe(MADEIRA, hash(h.tx, h.ty * 4 + y, 3));
    p(0, y, 16, 3, c); p(0, y, 16, 1, '#d29a62'); p(0, y + 3, 16, 1, '#5a3822');
    p(2 + Math.floor(r(y) * 10), y + 1, 3, 1, '#8a5a32');
    p(1, y + 1, 1, 1, '#4a3020'); p(14, y + 1, 1, 1, '#4a3020'); // pregos
  }
  const ehPonte = dx => tile(dx, 0) === 'j';
  for (const [lado, x0] of [[-1, 0], [1, 12]]) {
    if (ehPonte(lado)) continue;
    p(x0, 0, 4, 16, '#7a4d2c'); p(x0 + (lado < 0 ? 0 : 3), 0, 1, 16, '#4a2d18'); p(x0 + 1, 0, 2, 16, '#9a6538'); p(x0 + 1, 0, 1, 16, '#b67c47');
    if (h.ty % 2 === 0) { p(x0, 1, 4, 4, '#5a3822'); p(x0 + 1, 1, 2, 1, '#8a5a32'); }
  }
}

// ------------------------------------------------------------------ natureza e enfeites
function arvore(h) {
  const { ctx, ox, oy, tx, ty } = h;
  grama(h);
  const florida = hash(tx, ty, 77) > 0.8;
  const pal = florida
    ? ['#7d3657', '#b85283', '#de7fac', '#f4a9cb', '#fcd6e8']
    : ['#1e4a22', '#2c6a2c', '#3d8634', '#55a443', '#7cc25a'];
  // sombra no chão
  ctx.fillStyle = 'rgba(20,40,10,0.35)';
  for (let x = 2; x < 14; x++) ctx.fillRect(ox + x, oy + 14 - (x > 3 && x < 12 ? 1 : 0), 1, 2);
  // tronco
  const P = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(ox + x, oy + y, 1, 1); };
  for (let y = 7; y < 15; y++) for (let x = 6; x < 10; x++) P(x, y, x === 6 ? '#4a2c18' : x === 9 ? '#5a3620' : '#7a4c2c');
  P(5, 14, '#5a3620'); P(10, 14, '#5a3620');
  // copa: vários "cachos" redondos, luz de cima à esquerda
  const cachos = [[8, 1, 7.2], [4, 4, 4.6], [12, 4, 4.6], [8, -4, 5.2], [5, -2, 4], [11, -2, 4]];
  for (let y = -10; y < 10; y++) for (let x = -2; x < 18; x++) {
    let dentro = false, borda = false, luz = -9;
    for (const [cx, cy, rr] of cachos) {
      const d = Math.hypot(x - cx, (y - cy) * 1.08);
      if (d < rr) { dentro = true; if (d > rr - 1) borda = true; luz = Math.max(luz, (rr - Math.hypot(x - cx + rr * 0.35, y - cy + rr * 0.45)) / rr); }
    }
    if (!dentro) continue;
    let i = luz > 0.62 ? 4 : luz > 0.35 ? 3 : luz > 0.05 ? 2 : 1;
    if (hash(tx * 16 + x, ty * 16 + y, 5) > 0.86 && i > 1) i--; // folhagem
    P(x, y, borda && i < 3 ? pal[0] : pal[i]);
  }
}

function canteiro(h) {
  grama(h);
  const { p, r } = h;
  const cores = [['#e8476a', '#ff8aa6'], ['#f4c430', '#ffe27a'], ['#ffffff', '#fff7e0'], ['#a06ad6', '#c9a3f2'], ['#ff8a3d', '#ffb57a']];
  for (let i = 0; i < 5; i++) { // moitas
    const x = 1 + Math.floor(r(i) * 12), y = 2 + Math.floor(r(i + 7) * 11);
    p(x, y, 4, 3, '#2f6e2b'); p(x + 1, y - 1, 2, 1, '#2f6e2b'); p(x + 1, y, 2, 1, '#4d9a3e');
    const [c, cl] = cores[Math.floor(r(i + 30) * cores.length)];
    p(x, y - 1, 1, 1, c); p(x + 3, y, 1, 1, c); p(x + 2, y - 2, 1, 1, cl); p(x + 1, y + 1, 1, 1, c);
  }
}

function poste(h) {
  const { ctx, ox, oy, p } = h;
  h.draw(h.base);
  // brilho quente da lanterna
  for (let rr = 9; rr > 2; rr -= 2) { ctx.fillStyle = `rgba(255,214,120,${0.05 + (9 - rr) * 0.012})`; ctx.beginPath(); ctx.arc(ox + 8, oy + 1, rr, 0, Math.PI * 2); ctx.fill(); }
  p(5, 14, 6, 2, '#1e1e26'); p(6, 13, 4, 1, '#34343f');
  p(7, 3, 2, 11, '#2a2a33'); p(7, 3, 1, 11, '#4a4a5a');
  p(4, -3, 8, 1, '#1e1e26'); p(5, -4, 6, 1, '#2a2a33'); p(7, -5, 2, 1, '#2a2a33');
  p(5, -2, 6, 5, '#2a2a33'); p(6, -2, 4, 4, '#ffe9a8'); p(6, -2, 2, 2, '#fff8dc'); p(4, 3, 8, 1, '#1e1e26');
}

function banco(h) {
  grama(h);
  const { p, same } = h;
  p(0, 4, 16, 3, '#7a4d2c'); p(0, 4, 16, 1, '#b67c47'); p(0, 7, 16, 1, '#4a2d18');
  p(0, 9, 16, 3, '#9a6538'); p(0, 9, 16, 1, '#c48a52'); p(0, 12, 16, 1, '#4a2d18');
  if (!same(-1, 0)) { p(1, 4, 2, 12, '#2a2a33'); p(1, 4, 1, 12, '#4a4a5a'); }
  if (!same(1, 0)) { p(13, 4, 2, 12, '#2a2a33'); p(13, 4, 1, 12, '#4a4a5a'); }
  p(0, 14, 16, 2, 'rgba(0,0,0,0.18)');
}

function lote(h) {
  const { p, same } = h;
  pintar(h, (X, Y, x, y) => {
    const sulco = (Y % 4) === 3;
    return sulco ? '#7a5434' : escolhe(TERRA, ruido(X, Y, 4, 9) + (BAYER[Y & 3][X & 3] / 16 - 0.5) * 0.3);
  });
  // cerquinha de madeira clara
  const t = '#f1e4c6', ts = '#b59f78', post = '#d9c7a1';
  if (!same(0, -1)) { p(0, 1, 16, 1, t); p(0, 3, 16, 1, t); p(0, 4, 16, 1, ts); for (let x = 1; x < 16; x += 5) { p(x, 0, 2, 5, post); p(x, 0, 2, 1, '#fff6e0'); } }
  if (!same(0, 1)) { p(0, 12, 16, 1, t); p(0, 14, 16, 1, t); p(0, 15, 16, 1, ts); for (let x = 1; x < 16; x += 5) { p(x, 11, 2, 5, post); p(x, 11, 2, 1, '#fff6e0'); } }
  if (!same(-1, 0)) { p(0, 0, 2, 16, t); p(2, 0, 1, 16, ts); }
  if (!same(1, 0)) { p(14, 0, 2, 16, t); p(13, 0, 1, 16, ts); }
}

// ------------------------------------------------------------------ paredes, pisos e móveis
// parede de dentro das casas e construções do bairro: reboco claro com vigas de madeira, como nas artes
function reboco(h) {
  const { tile } = h;
  const rodape = tile(0, 1) !== 'W' && !'GXDBMQJVEi'.includes(tile(0, 1));
  pintar(h, (X, Y, x, y) => {
    if (X % 48 < 3) return X % 48 === 0 ? '#4a2c18' : '#7a4c2c';          // viga
    if (rodape && y > 10) return y === 11 ? '#4a2c18' : y === 15 ? '#5a3620' : '#8a5a32';
    if (Y % 16 === 0) return '#7a4c2c';                                   // travessa
    return hash(X >> 1, Y >> 1, 4) > 0.9 ? '#e6cfa2' : '#f0dcb2';
  });
}
function tijolo(h) {
  if (h.interior) return reboco(h);
  pintar(h, (X, Y) => {
    const fila = Math.floor(Y / 4), off = (fila % 2) * 4, col = Math.floor((X + off) / 8), lx = (X + off) % 8, ly = Y % 4;
    if (ly === 3 || lx === 7) return '#6e3a26';
    const base = escolhe(['#a9583a', '#b5603f', '#c06a46', '#9c5136'], hash(col, fila, 11));
    return ly === 0 ? '#d08058' : base;
  });
}

function pedra(h) {
  const { tile } = h;
  const sombra = tile(0, 1) !== 'w' && !'GXDV'.includes(tile(0, 1));
  pintar(h, (X, Y, x, y) => {
    if (sombra && y > 12) return y > 14 ? '#8f7f62' : '#a8977a';
    const fila = Math.floor(Y / 5), off = (fila % 2) * 5, col = Math.floor((X + off) / 10), lx = (X + off) % 10, ly = Y % 5;
    if (ly === 4 || lx === 9) return '#bba98a';
    const base = escolhe(['#e8dcc0', '#efe4ca', '#e2d5b6', '#f3e9d2'], hash(col, fila, 13));
    return ly === 0 ? '#faf3e2' : base;
  });
}

function madeiraPiso(h) {
  // tábuas compridas com emendas desencontradas
  pintar(h, (X, Y) => {
    const tab = Math.floor(Y / 4), ly = Y % 4, emenda = Math.floor((X + hash(tab, 0, 3) * 40) / 26);
    const lx = (X + Math.floor(hash(tab, 0, 3) * 40)) % 26;
    if (ly === 3) return '#8f5f37';
    if (lx === 0) return '#9a683e';
    const base = escolhe(['#c08b55', '#c6915b', '#cb9760', '#bb8650'], hash(tab, emenda, 5));
    if (ly === 0) return '#d4a46e';
    return base;
  });
}

function carpete(h) { // piso do Centro de Pastoral: carpete azul-esverdeado com losangos
  pintar(h, (X, Y) => {
    const a = (X + Y) & 7, b = (X - Y) & 7;
    if (a === 0 || b === 0) return '#4f7f86';
    if ((a === 4 && b === 4)) return '#86b5b8';
    return ((X >> 3) + (Y >> 3)) & 1 ? '#5e9198' : '#6599a0';
  });
}

function pisoIgreja(h) { // lajotas claras com rejunte
  pintar(h, (X, Y) => {
    const lx = X % 8, ly = Y % 8;
    if (lx === 7 || ly === 7) return '#a8977a';
    const base = escolhe(['#dccfb3', '#e3d7bd', '#d5c7aa'], hash(X >> 3, Y >> 3, 17));
    if (lx === 0 || ly === 0) return '#ece2cc';
    return base;
  });
}

function marmore(h) {
  pintar(h, (X, Y) => {
    const v = ruido(X + Y * 0.6, Y, 7, 21);
    if (v > 0.47 && v < 0.5) return '#cfc5b1';
    const lx = X % 16, ly = Y % 16;
    if (lx === 15 || ly === 15) return '#d8cfbd';
    return v > 0.7 ? '#fbf8f1' : '#f2ede3';
  });
}

function tapeteVermelho(h) {
  const { p, same } = h;
  pintar(h, (X, Y) => ((X + Y) % 6 === 0 || (X - Y + 600) % 6 === 0 ? '#8c1c26' : '#a8252f'));
  if (!same(-1, 0)) { p(0, 0, 2, 16, '#e0b548'); p(2, 0, 1, 16, '#8c6a1e'); }
  if (!same(1, 0)) { p(14, 0, 2, 16, '#e0b548'); p(13, 0, 1, 16, '#8c6a1e'); }
}

function vitral(h) {
  const { ctx, ox, oy, p } = h;
  h.draw(h.wall);
  p(2, 0, 12, 16, '#5a3a22'); p(3, 1, 10, 14, '#2b2436');
  const panes = ['#3f72d6', '#d9474a', '#f3c84a', '#46b06a', '#9b5bd3', '#58c2d9'];
  for (let y = 2; y < 14; y++) for (let x = 4; x < 12; x++) {
    if (y < 5 && (x < 4 + (5 - y) * 0.8 || x > 11 - (5 - y) * 0.8)) continue; // arco
    if (x === 7 || x === 8 || y === 8) { ctx.fillStyle = '#2b2436'; ctx.fillRect(ox + x, oy + y, 1, 1); continue; }
    ctx.fillStyle = panes[(Math.floor(x / 2) * 3 + Math.floor(y / 3) + h.tx) % panes.length];
    ctx.fillRect(ox + x, oy + y, 1, 1);
  }
  p(4, 3, 1, 4, 'rgba(255,255,255,0.45)');
  p(2, 14, 12, 2, '#d9c7a1'); p(2, 14, 12, 1, '#f1e4c6');
}

function bancoIgreja(h) {
  const { p, same } = h;
  h.draw('f');
  p(0, 1, 16, 4, '#5a3620'); p(0, 1, 16, 1, '#8a5a32');
  p(0, 6, 16, 6, '#8e5a30'); p(0, 6, 16, 1, '#c08550'); p(0, 7, 16, 1, '#a56d3c');
  p(0, 12, 16, 2, '#4a2c18'); p(0, 14, 16, 1, 'rgba(0,0,0,0.25)');
  if (!same(-1, 0)) { p(0, 0, 2, 15, '#3d2414'); p(1, 0, 1, 15, '#6e4626'); }
  if (!same(1, 0)) { p(14, 0, 2, 15, '#3d2414'); p(14, 0, 1, 15, '#6e4626'); }
}

function planta(h) {
  const { p } = h;
  h.draw(h.base);
  p(3, 15, 10, 1, 'rgba(0,0,0,0.22)');
  p(4, 10, 8, 5, '#b55d36'); p(3, 9, 10, 2, '#d0774a'); p(3, 9, 10, 1, '#e39a6c'); p(4, 14, 8, 1, '#8c4426');
  const folhas = [[7, 0, 2, 6], [3, 3, 4, 3], [9, 3, 4, 3], [1, 5, 4, 2], [11, 5, 4, 2], [5, 1, 2, 4], [9, 1, 2, 4]];
  for (const [x, y, w, hh] of folhas) { p(x, y, w, hh, '#2f7a32'); p(x, y, Math.max(1, w - 1), 1, '#5cb34c'); }
  p(7, 0, 1, 2, '#8fd36a');
}

function estante(h) {
  const { p } = h;
  h.draw(h.base);
  p(0, 0, 16, 16, '#5a3620'); p(0, 0, 16, 1, '#8a5a32'); p(0, 0, 1, 16, '#6e4626'); p(15, 0, 1, 16, '#3d2414');
  const livros = ['#b8323c', '#2f6fb5', '#2f8f4e', '#e0a830', '#7d4bb5', '#d26a2a', '#efe6d0', '#3a8f8f'];
  for (let s = 0; s < 3; s++) {
    const y0 = 1 + s * 5;
    p(1, y0, 14, 4, '#2b1a10');
    let x = 1;
    while (x < 15) {
      const w = 1 + Math.floor(hash(h.tx * 7 + x, h.ty * 3 + s, 2) * 2), hh = 3 + Math.floor(hash(x, s + h.tx, 4) * 2);
      const c = livros[Math.floor(hash(x + s, h.tx + h.ty, 6) * livros.length)];
      p(x, y0 + 4 - hh, Math.min(w, 15 - x), hh, c); p(x, y0 + 4 - hh, 1, 1, '#ffffff33');
      x += w + (hash(x, h.ty, 9) > 0.85 ? 1 : 0);
    }
    p(0, y0 + 4, 16, 1, '#7a4c2c');
  }
}

function mesa(h) {
  const { p, same } = h;
  h.draw(h.base);
  const L = !same(-1, 0), R = !same(1, 0), U = !same(0, -1), D = !same(0, 1);
  const x0 = L ? 1 : 0, w = 16 - x0 - (R ? 1 : 0), y0 = U ? 2 : 0;
  if (D) p(x0, 15, w, 1, 'rgba(0,0,0,0.22)');
  p(x0, y0, w, (D ? 11 : 16) - y0, '#7a4626');
  for (let y = y0 + 3; y < (D ? 11 : 16); y += 4) p(x0, y, w, 1, '#6a3c20');
  if (U) { p(x0, y0, w, 1, OUTL); p(x0, y0 + 1, w, 1, '#a0643a'); }
  if (D) { p(x0, 11, w, 3, '#4e2c18'); p(x0, 11, w, 1, '#6a3c20'); p(x0, 14, w, 1, OUTL); if (L) p(1, 14, 2, 2, OUTL); if (R) p(13, 14, 2, 2, OUTL); }
  if (L) p(x0, y0, 1, D ? 15 : 16, OUTL);
  if (R) p(x0 + w - 1, y0, 1, D ? 15 : 16, OUTL);
}

function cadeira(h) {
  const { p } = h;
  h.draw(h.base);
  p(3, 14, 10, 2, 'rgba(0,0,0,0.25)');
  p(3, 1, 10, 6, OUTL); p(4, 2, 8, 4, '#5a3420'); p(4, 2, 8, 1, '#8a5432'); p(5, 4, 6, 1, '#4a2a18');
  p(3, 6, 10, 7, OUTL); p(4, 7, 8, 5, '#6e4024'); p(4, 7, 8, 1, '#9a6440'); p(4, 11, 8, 1, '#4a2a18');
  p(4, 12, 2, 3, OUTL); p(10, 12, 2, 3, OUTL);
}

function cama(h) {
  const { p, same } = h;
  h.draw(h.base);
  const L = !same(-1, 0), R = !same(1, 0);
  const x0 = L ? 1 : 0, w = 16 - x0 - (R ? 1 : 0);
  p(x0, 15, w, 1, 'rgba(0,0,0,0.22)');
  p(x0, 1, w, 14, '#6e4626'); p(x0, 1, w, 1, '#a8703f');
  if (L) { p(1, 1, 3, 14, '#5a3620'); p(1, 1, 3, 1, '#8a5a32'); } // cabeceira
  const ix = L ? 4 : 0, iw = 16 - ix - (R ? 2 : 0);
  p(ix, 2, iw, 12, '#f4efe4');
  if (L) { p(5, 3, 8, 5, '#ffffff'); p(5, 7, 8, 1, '#d9d0bd'); p(6, 4, 5, 1, '#efe8da'); } // travesseiro
  // colcha xadrez azul
  const cx0 = L ? 4 : 0, cw = iw;
  for (let y = 8; y < 14; y++) for (let x = cx0; x < cx0 + cw; x++) {
    const q = ((x >> 1) + (y >> 1)) & 1;
    h.ctx.fillStyle = y === 8 ? '#6aa0e6' : q ? '#3f74c4' : '#4f86d6';
    h.ctx.fillRect(h.ox + x, h.oy + y, 1, 1);
  }
  p(cx0, 13, cw, 1, '#2f5a9c');
}

function tapete(h) {
  const { p, same } = h;
  h.draw(h.base);
  p(0, 0, 16, 16, '#9a3444');
  for (let y = 2; y < 16; y += 4) for (let x = 2; x < 16; x += 4) { p(x, y, 2, 2, '#c96270'); p(x + 1, y + 1, 1, 1, '#f0c27a'); }
  const ouro = '#dcae4a';
  if (!same(-1, 0)) { p(0, 0, 2, 16, ouro); p(2, 0, 1, 16, '#6e1f2b'); }
  if (!same(1, 0)) { p(14, 0, 2, 16, ouro); p(13, 0, 1, 16, '#6e1f2b'); }
  if (!same(0, -1)) { p(0, 0, 16, 2, ouro); p(0, 2, 16, 1, '#6e1f2b'); }
  if (!same(0, 1)) { p(0, 14, 16, 2, ouro); p(0, 13, 16, 1, '#6e1f2b'); }
}

function porta(h) {
  const { p } = h;
  p(0, 0, 16, 16, '#6e4626');
  for (let x = 0; x < 16; x += 4) { p(x, 0, 4, 16, escolhe(MADEIRA, hash(h.tx, x, 4))); p(x, 0, 1, 16, '#4a2d18'); }
  p(0, 0, 16, 2, '#3d2414'); p(0, 7, 16, 1, '#4a2d18');
}

// ------------------------------------------------------------------ objetos dos interiores no estilo da arte
// (contorno escuro quente, luz de cima à esquerda, madeira e dourado)
const OURO = ['#8c6516', '#c8962e', '#e8c14d', '#fff0a8'];
function degrau(h) {
  const { p } = h;
  pintar(h, (X, Y, x, y) => (y === 0 ? '#faf3e2' : y < 7 ? '#e2d5b6' : y === 7 ? '#a8977a' : y === 8 ? '#f3e9d2' : y < 15 ? '#d8c9a8' : '#9a8a6c'));
  p(0, 6, 16, 1, '#c7b48e');
}
function castical(h) {
  const { p } = h; h.draw(h.base);
  p(3, 14, 10, 2, 'rgba(0,0,0,0.25)');
  p(4, 12, 8, 3, OUTL); p(5, 12, 6, 2, OURO[1]); p(5, 12, 3, 1, OURO[3]);
  p(7, 6, 3, 7, OUTL); p(7, 6, 2, 6, OURO[2]);
  p(4, 5, 9, 2, OUTL); p(5, 5, 7, 1, OURO[2]);
  p(6, 1, 5, 5, OUTL); p(7, 1, 3, 4, '#fbf6e6'); p(7, 1, 1, 4, '#ffffff');
}
function cadeiraPadre(h) {
  const { p } = h; h.draw(h.base);
  p(2, 14, 12, 2, 'rgba(0,0,0,0.25)');
  p(2, 0, 12, 10, OUTL); p(3, 1, 10, 8, '#7a4626'); p(4, 2, 8, 6, '#a8252f'); p(4, 2, 8, 1, '#c84a54'); p(7, 0, 2, 2, OURO[2]);
  p(1, 8, 14, 6, OUTL); p(2, 9, 12, 4, '#b8323c'); p(2, 9, 12, 1, '#d8606a');
  p(2, 13, 2, 3, OUTL); p(12, 13, 2, 3, OUTL); p(1, 8, 1, 5, OURO[1]); p(14, 8, 1, 5, OURO[1]);
}
function pia(h) {
  const { p } = h; h.draw(h.base);
  p(3, 14, 10, 2, 'rgba(0,0,0,0.25)');
  p(6, 9, 4, 6, OUTL); p(7, 9, 2, 5, '#d8c7a4');
  p(1, 3, 14, 7, OUTL); p(2, 3, 12, 6, '#e8dcc0'); p(2, 3, 12, 1, '#faf3e2');
  p(3, 4, 10, 3, '#2c74b8'); p(4, 4, 4, 1, '#b5e2f7');
  p(5, 12, 6, 3, OUTL); p(6, 12, 4, 2, '#cdbb96');
}
function ambao(h) {
  const { p } = h; h.draw(h.base);
  p(3, 14, 10, 2, 'rgba(0,0,0,0.25)');
  p(4, 7, 8, 8, OUTL); p(5, 7, 6, 7, '#7a4626'); p(5, 7, 2, 7, '#9a6538');
  p(7, 9, 2, 4, OURO[2]); p(6, 10, 4, 1, OURO[2]);
  p(1, 2, 14, 6, OUTL); p(2, 3, 12, 4, '#9a6538'); p(2, 3, 12, 1, '#c48a52');
  p(3, 0, 10, 5, OUTL); p(4, 1, 8, 3, '#fbf6e6'); p(7, 1, 2, 3, '#d9d0bd'); p(9, 3, 1, 3, '#b8323c');
}
function sacrario(h) {
  const { p, ctx, ox, oy } = h; h.draw(h.base);
  ctx.fillStyle = 'rgba(255,214,120,0.25)'; ctx.beginPath(); ctx.arc(ox + 8, oy + 7, 10, 0, Math.PI * 2); ctx.fill();
  p(3, 1, 10, 14, OUTL); p(4, 2, 8, 12, OURO[1]); p(4, 2, 2, 12, OURO[2]); p(11, 2, 1, 12, OURO[0]);
  p(5, 0, 6, 2, OUTL); p(6, 0, 4, 1, OURO[3]);
  p(6, 4, 4, 8, OURO[3]); p(7, 5, 2, 6, OURO[1]); p(6, 7, 4, 1, OURO[1]);
  p(2, 14, 12, 2, OUTL); p(3, 14, 10, 1, OURO[1]);
}
function balcao(h) {
  const { p, tx } = h; h.draw('h');
  p(0, 0, 16, 6, OUTL); p(0, 1, 16, 4, '#c9c4bc'); p(0, 1, 16, 1, '#e8e4dc');
  p(0, 6, 16, 10, OUTL); p(0, 6, 16, 9, '#8a5a32'); p(1, 7, 6, 7, '#7a4a28'); p(9, 7, 6, 7, '#7a4a28'); p(1, 7, 6, 1, '#a8703f'); p(9, 7, 6, 1, '#a8703f');
  p(6, 10, 1, 2, OURO[2]); p(9, 10, 1, 2, OURO[2]);
  if (tx % 3 === 0) { p(4, 1, 7, 3, '#7f8890'); p(5, 2, 5, 1, '#5c666e'); } // pia
}
function sofa(h) {
  const { p, same } = h; h.draw(h.base);
  const L = !same(-1, 0), R = !same(1, 0);
  p(0, 15, 16, 1, 'rgba(0,0,0,0.25)');
  p(0, 1, 16, 7, OUTL); p(0, 2, 16, 5, '#8c3a2c'); p(0, 2, 16, 1, '#b85a44');
  p(0, 7, 16, 8, OUTL); p(0, 8, 16, 6, '#b85a44'); p(0, 8, 16, 1, '#d87a62');
  for (let x = 5; x < 16; x += 6) p(x, 8, 1, 6, '#8c3a2c');
  if (L) { p(0, 2, 3, 13, OUTL); p(1, 3, 2, 11, '#9c4632'); }
  if (R) { p(13, 2, 3, 13, OUTL); p(13, 3, 2, 11, '#9c4632'); }
}
function livroIntencoes(h) {
  const { p } = h; h.draw(h.base);
  p(3, 14, 10, 2, 'rgba(0,0,0,0.25)');
  p(6, 8, 4, 7, OUTL); p(7, 8, 2, 6, '#7a4626');
  p(1, 3, 14, 6, OUTL); p(2, 4, 12, 4, '#9a6538');
  p(2, 1, 12, 6, OUTL); p(3, 2, 10, 4, '#fbf6e6'); p(7, 2, 2, 4, '#d9d0bd');
  p(4, 3, 2, 1, '#9a8f7a'); p(10, 3, 2, 1, '#9a8f7a'); p(9, 5, 1, 4, '#b8323c');
}
function viaSacra(h) {
  const { p } = h; h.draw(h.wall);
  p(3, 2, 10, 12, OUTL); p(4, 3, 8, 10, '#9a6538'); p(5, 4, 6, 8, '#f1e4c6');
  p(7, 5, 2, 6, '#7a4626'); p(6, 7, 4, 1, '#7a4626'); p(5, 12, 6, 1, '#c9b48f');
}
function palco(h) {
  const { p, same } = h;
  pintar(h, (X, Y, x, y) => { const tab = Math.floor(Y / 4); return Y % 4 === 3 ? '#5a3620' : escolhe(['#8a5530', '#94603a', '#9c6640'], hash(tab, Math.floor((X + tab * 7) / 24), 3)); });
  if (!same(0, 1)) { p(0, 12, 16, 4, OUTL); p(0, 12, 16, 2, '#c48a52'); }
}
function confessionario(h) {
  const { p, tile } = h;
  const cima = tile(0, -1) !== 'F';
  h.draw(h.wall);
  p(1, 0, 14, 16, OUTL); p(2, cima ? 3 : 0, 12, cima ? 13 : 16, '#7a4626');
  if (cima) { for (let x = 2; x < 14; x++) { const k = Math.abs(x - 7.5); if (k < 6) p(x, 3 - Math.max(0, 2 - Math.floor((6 - k) / 2)), 1, 1, '#7a4626'); } p(7, 4, 2, 6, OURO[2]); p(5, 6, 6, 1, OURO[2]); }
  else { p(3, 0, 10, 15, '#6a3a8a'); for (let x = 4; x < 13; x += 2) p(x, 0, 1, 15, '#4e2a6a'); p(3, 0, 10, 1, '#8a5aaa'); }
}
function lousa(h) {
  const { p, same } = h;
  h.draw(h.wall);
  const vert = same(0, -1) || same(0, 1);
  if (vert) {
    const T = !same(0, -1), B = !same(0, 1);
    p(2, T ? 1 : 0, 12, 16 - (T ? 1 : 0) - (B ? 1 : 0), OUTL); p(3, T ? 2 : 0, 10, 16 - (T ? 2 : 0) - (B ? 2 : 0), '#2f5a3a');
    if (T) { p(6, 5, 4, 1, '#f2f2e8'); p(9, 6, 1, 2, '#f2f2e8'); p(7, 8, 2, 1, '#f2f2e8'); p(7, 9, 1, 2, '#f2f2e8'); p(7, 12, 1, 1, '#f2f2e8'); }
    else { p(5, 2, 6, 1, '#d8e0d8'); p(5, 5, 5, 1, '#d8e0d8'); p(4, 13, 8, 1, '#9a6538'); }
    return;
  }
  const L = !same(-1, 0), R = !same(1, 0);
  p(L ? 1 : 0, 1, 16 - (L ? 1 : 0) - (R ? 1 : 0), 13, OUTL); p(L ? 2 : 0, 2, 16 - (L ? 2 : 0) - (R ? 2 : 0), 10, '#2f5a3a');
  p(L ? 2 : 0, 12, 16 - (L ? 2 : 0) - (R ? 2 : 0), 1, '#9a6538');
  p(4, 5, 6, 1, '#d8e0d8'); p(4, 8, 8, 1, '#d8e0d8');
}
function placaInfo(h) {
  const { p } = h; h.draw(h.base);
  p(7, 8, 2, 8, OUTL); p(2, 2, 12, 8, OUTL); p(3, 3, 10, 6, '#a8703f'); p(3, 3, 10, 1, '#d29a62');
  p(7, 4, 2, 4, '#3f6fb5'); p(6, 5, 4, 1, '#3f6fb5');
}
function saida(h) {
  const { p } = h; h.draw(h.base);
  p(1, 4, 14, 11, OUTL); p(2, 5, 12, 9, '#a8252f'); for (let x = 3; x < 13; x += 2) p(x, 6, 1, 7, '#8c1c26');
  p(6, 7, 4, 1, '#f0c850'); p(5, 8, 6, 1, '#f0c850'); p(7, 9, 2, 3, '#f0c850');
}

// ------------------------------------------------------------------ despacho
const NOVOS = {
  '.': grama, u: grama, ',': caminho, z: caminho, y: rio, j: ponte, t: arvore, v: canteiro, l: poste, n: banco, d: lote, Z: grama,
  W: tijolo, w: pedra, h: madeiraPiso, q: carpete, f: pisoIgreja, m: marmore, c: tapeteVermelho, G: vitral,
  p: bancoIgreja, P: planta, b: estante, T: mesa, o: cadeira, Y: cama, r: tapete, D: porta,
  e: degrau, k: castical, C: cadeiraPadre, U: pia, L: ambao, S: sacrario, K: balcao, s: sofa, I: livroIntencoes,
  V: viaSacra, R: palco, F: confessionario, Q: lousa, J: lousa, i: placaInfo, E: saida,
  // só o fundo: a peça da arte é encaixada por cima em decorarComTileset
  N: h => h.draw('q'), X: h => h.draw(h.wall), B: h => h.draw('W'), M: h => h.draw('W'),
};

// ------------------------------------------------------------------ com o tileset (peças recortadas da arte)
const TEXTURA = { h: 'piso_madeira', q: 'piso_madeira', f: 'piso_pedra_igreja', c: 'tapete_vermelho' }; // grama e pedras: desenho emendável com as cores da arte
function comTileset(ch, h) {
  if (!tilesetPronto()) return false;
  const { ctx, ox, oy, tx, ty, p, tile } = h;
  if (ch === 'x') { p(0, 0, 16, 16, '#120c08'); return true; }
  const t = TEXTURA[ch];
  if (t) {
    desenharTextura(ctx, t, tx, ty, ox, oy);
    if (ch === 'c') { if (tile(-1, 0) !== 'c') { p(0, 0, 2, 16, '#e0b548'); p(2, 0, 1, 16, '#8c6a1e'); } if (tile(1, 0) !== 'c') { p(14, 0, 2, 16, '#e0b548'); p(13, 0, 1, 16, '#8c6a1e'); } }
    return true;
  }
  if (ch === 'y') { // água com margem onde encosta na terra
    desenharTextura(ctx, 'agua', tx, ty, ox, oy);
    const agua = (dx, dy) => { const c = tile(dx, dy); return c === 'y' || c === 'j'; };
    if (!agua(0, -1)) { p(0, 0, 16, 3, '#6e5236'); p(0, 0, 16, 1, '#4a8c34'); p(0, 3, 16, 2, 'rgba(0,0,0,0.25)'); }
    if (!agua(0, 1)) { p(0, 13, 16, 3, '#6e5236'); p(0, 15, 16, 1, '#4a8c34'); }
    return true;
  }
  if (ch === 't') { // árvore da arte; nas fileiras de borda, uma a cada três (senão vira um muro de copas)
    grama(h);
    if (tile(0, -1) === 'x') { // borda de cima da praça: cerca viva baixa (copas altas apareceriam dentro das salas)
      p(0, 3, 16, 13, '#2c5a1f'); p(0, 3, 16, 3, '#3f7a2a'); for (let i = 0; i < 16; i += 3) p(i, 2 + (i % 2), 3, 2, '#4f8c31');
      p(0, 14, 16, 2, 'rgba(0,0,0,0.25)');
      return true;
    }
    const fileira = (tile(-1, 0) === 't' && tile(1, 0) === 't' && tx % 3) || (tile(0, -1) === 't' && tile(0, 1) === 't' && ty % 3);
    if (fileira) return true;
    const v = hash(tx, ty, 77);
    const nome = v > 0.78 ? 'arvore_rosa' : v > 0.7 ? 'arvore_rosa_grande' : 'arvore_verde';
    const a = peca(nome);
    desenharPeca(ctx, nome, ox + 8 - a.w / 2, oy + 16 - a.h);
    return true;
  }
  if (ch === 'l') { if (h.base === '.') grama(h); else h.draw(h.base); desenharPeca(ctx, 'poste', ox + 1, oy + 16 - 38); return true; }
  if (ch === 'n') {
    grama(h);
    if (tile(1, 0) === 'n' && tile(-1, 0) !== 'n') desenharPeca(ctx, 'banco', ox, oy + 16 - 30);
    return true;
  }
  return false;
}

// Móveis e objetos dos interiores com as peças da arte, encaixados sobre os blocos de tiles do mapa.
// tile(x, y): letra; onde(x, y): id da área (igreja, salao, pastoral) ou null; w, h: tamanho em tiles.
export function decorarComTileset(ctx, tile, onde, w, h) {
  if (!VISUAL_NOVO || !tilesetPronto()) return;
  const T = 16;
  const bloco = (x, y, ch) => { let bw = 0, bh = 0; while (tile(x + bw, y) === ch) bw++; while (tile(x, y + bh) === ch) bh++; return [bw, bh]; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ch = tile(x, y);
    if (!'ApbTYOPrRNXGBM'.includes(ch) || tile(x - 1, y) === ch || tile(x, y - 1) === ch) continue;
    const [bw, bh] = bloco(x, y, ch), bx = x * T, by = y * T, area = onde(x, y);
    if (ch === 'A') encaixarPeca(ctx, 'altar', bx - 10, by - 22, bw * T + 20, bh * T + 22);
    else if (ch === 'p') for (let i = 0; i < bw * T; i += 64) desenharPeca(ctx, 'banco_igreja', bx + i, by, Math.min(64, bw * T - i), 15);
    else if (ch === 'b') { if (bw >= 3) encaixarPeca(ctx, 'estante', bx, by - T, bw * T, 2 * T); else encaixarPeca(ctx, 'estante_casa', bx, by, bw * T, bh * T); }
    else if (ch === 'T') {
      const cima = tile(x, y - 1) === 'o', baixo = tile(x, y + bh) === 'o';
      const nome = bw >= 4 ? 'mesa_reuniao' : area === 'salao' ? 'mesinha_salao' : 'mesa_casa';
      const y0 = by - (cima ? T : 0), y1 = by + bh * T + (baixo ? T : 0);
      desenharPeca(ctx, nome, bx - 2, y0, bw * T + 4, y1 - y0);
    }
    else if (ch === 'Y') encaixarPeca(ctx, 'cama', bx, by - 4, bw * T, 2 * T + 4);
    else if (ch === 'O') encaixarPeca(ctx, 'fogao', bx, by - T, T, 2 * T);
    else if (ch === 'P') encaixarPeca(ctx, area === 'igreja' ? (x < 29 ? 'imagem_maria' : 'imagem_santo') : 'planta', bx - 2, by - 10, T + 4, T + 10);
    else if (ch === 'r') desenharPeca(ctx, 'tapete_casa', bx, by, bw * T, bh * T);
    else if (ch === 'N') encaixarPeca(ctx, 'imagem_maria', bx - 3, by - 20, T + 6, T + 20);           // Nossa Senhora do Terço
    else if (ch === 'X') encaixarPeca(ctx, area === 'igreja' ? 'crucifixo' : 'cruz_parede', bx, by, T, T);
    else if (ch === 'G' && bh === 1 && tile(x, y + 1) !== 'x' && tile(x, y - 1) !== 'G') encaixarPeca(ctx, 'vitral', bx + 1, by, T - 2, T);
    else if (ch === 'B' || ch === 'M') encaixarPeca(ctx, 'quadro_avisos', bx, by - 2, bw * T, T + 4);
    else if (ch === 'R') { // cortinas do palco nas pontas
      const a = peca('cortina_palco'), k = (bh * T) / a.h;
      desenharPeca(ctx, 'cortina_palco', bx, by, a.w * k * 0.8, bh * T);
      ctx.save(); ctx.translate(bx + bw * T, by); ctx.scale(-1, 1); desenharPeca(ctx, 'cortina_palco', 0, 0, a.w * k * 0.8, bh * T); ctx.restore();
    }
  }
}

// h: { ctx, p, same, r, tx, ty, ox, oy, tile(dx, dy), base, wall, draw(ch) }. Devolve true se desenhou.
export function desenharNovo(ch, h) {
  if (comTileset(ch, h)) return true;
  const f = NOVOS[ch];
  if (!f) return false;
  f(h);
  return true;
}

// ------------------------------------------------------------------ casas do bairro
// Casa com telhado de telhas, paredes de reboco, janelas com floreira e porta em arco.
export function casaNova(P, shade, { wall, roof, windows = 2, door = '#7a4b2a', top = 24, chimney = false }) {
  P(4, 77, 56, 2, 'rgba(0,0,0,0.28)');
  if (chimney) { P(45, top - 10, 8, 14, '#9c5a3c'); P(45, top - 10, 8, 1, '#c07a56'); P(44, top - 12, 10, 3, '#5a3620'); for (let y = top - 8; y < top + 4; y += 3) P(45, y, 8, 1, '#7e4630'); }
  // parede de reboco com rodapé de pedra
  P(5, 50, 54, 27, wall); P(5, 50, 54, 2, shade(wall, -40));
  for (let i = 0; i < 18; i++) P(6 + ((i * 29) % 50), 53 + ((i * 17) % 18), 2, 1, shade(wall, -14));
  P(5, 72, 54, 5, '#b8a480'); for (let x = 5; x < 59; x += 6) P(x, 72, 1, 5, '#8f7b5f'); P(5, 72, 54, 1, '#d8c7a4');
  P(4, 50, 1, 27, shade(wall, -55)); P(59, 50, 1, 27, shade(wall, -55));
  // telhado de telhas
  for (let y = top; y < 51; y++) {
    const ry = y - top, inset = ry < 3 ? 3 - ry : 0;
    for (let x = inset; x < 64 - inset; x++) {
      const fila = Math.floor(ry / 4), lx = (x + (fila % 2) * 3) % 6, ly = ry % 4;
      let c = roof;
      if (ly === 3) c = shade(roof, -50);
      else if (lx === 0) c = shade(roof, -28);
      else if (ly === 0) c = shade(roof, 26);
      else if (lx === 5) c = shade(roof, -12);
      P(x, y, 1, 1, c);
    }
  }
  P(0, top, 64, 1, shade(roof, 45)); P(0, 49, 64, 2, shade(roof, -70)); P(0, 51, 64, 1, 'rgba(0,0,0,0.25)');
  // porta em arco
  P(26, 57, 12, 20, '#4a2d18'); P(27, 58, 10, 19, door); P(28, 56, 8, 2, '#4a2d18'); P(29, 57, 6, 1, door);
  P(31, 58, 1, 19, shade(door, -30)); P(34, 67, 2, 2, '#f0c850'); P(25, 76, 14, 1, '#8f7b5f');
  // janelas com venezianas e floreira
  const wx = windows === 3 ? [8, 44] : [9, 45];
  for (const x of wx.slice(0, windows)) {
    P(x - 1, 54, 12, 12, '#5a3620'); P(x, 55, 10, 10, '#9fd4ee'); P(x, 55, 10, 3, '#cdeaf7'); P(x + 4, 55, 2, 10, '#5a3620'); P(x, 59, 10, 1, '#5a3620');
    P(x - 4, 54, 3, 12, '#3f7a4a'); P(x + 11, 54, 3, 12, '#3f7a4a'); P(x - 4, 54, 3, 1, '#5aa065'); P(x + 11, 54, 3, 1, '#5aa065');
    P(x - 1, 66, 12, 3, '#8a5a32'); P(x - 1, 66, 12, 1, '#a8703f');
    for (let i = 0; i < 5; i++) { P(x + i * 2, 64, 2, 2, '#3d8634'); P(x + i * 2, 64, 1, 1, ['#e8476a', '#f4c430', '#ffffff', '#ff8aa6', '#a06ad6'][i]); }
  }
  // lampião ao lado da porta
  P(22, 60, 2, 4, '#2a2a33'); P(22, 61, 2, 2, '#ffe9a8'); P(40, 60, 2, 4, '#2a2a33'); P(40, 61, 2, 2, '#ffe9a8');
}
