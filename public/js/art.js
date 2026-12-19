// Pixel art gerada por código: tiles do mapa e personagens.
import { TILE, W, H, MAP, tileAt, areaAt } from './map.js';
import { anguloRoda, RODA_CABINES } from './city.js';
import { VISUAL_NOVO, desenharNovo, casaNova, decorarComTileset } from './art-novo.js';
import { tilesetPronto, encaixarPeca } from './tileset.js';
import { desenharPredioArte, desenharLoteArte } from './predios-arte.js';
import { predio32, lote32, gramaLote32, objetosLote32 } from './render32.js';
export { VISUAL_NOVO };
export { cabineDeBaixo } from './city.js';

// ------------------------------------------------------------------ paletas de avatar
export const SKINS = ['#f6d3b3', '#e8b48f', '#c98e62', '#a8693f', '#7d4a2a', '#5a3420'];
export const HAIRS = ['#2b1d14', '#4a2e1a', '#7a4a24', '#b07a3a', '#e3c46b', '#a0462a', '#9a9a9a', '#f2f2f2'];
export const HAIR_STYLES = ['Curto', 'Longo', 'Coque', 'Careca'];
export const SHIRTS = ['#d64545', '#3f7fd6', '#3fae5a', '#e0a32e', '#8a4fd6', '#f2f2f2', '#2e2e3a', '#e06aa0', '#2aa3a3', '#9c6b3f'];
export const PANTS = ['#2d3b5c', '#3b3b3b', '#6b4a2e', '#4d6b3a', '#7a7a8a'];

const OUTLINE = '#2a1e1a';

function rnd(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ------------------------------------------------------------------ personagens
const DOWN = [
  '................',
  '.....kkkkkk.....',
  '....khhhhhhk....',
  '...khhhhhhhhk...',
  '...khsssssshk...',
  '...kssessessk...',
  '...kssssssssk...',
  '....kssssssk....',
  '....kcccccck....',
  '...kcccccccck...',
  '..kcccccccccck..',
  '..ksccccccccsk..',
  '...kppppppppk...',
  '...kpppkkpppk...',
];
const UP = DOWN.map((r, i) => ({
  4: '...khhhhhhhhk...',
  5: '...khhhhhhhhk...',
  6: '...kshhhhhhsk...',
}[i] || r));
const SIDE = [
  '................',
  '.....kkkkk......',
  '....khhhhhk.....',
  '...khhhhhhhk....',
  '...khhhhsssk....',
  '...khhhssesk....',
  '...khhssssssk...',
  '....khssssk.....',
  '....kcccccck....',
  '....kcccccck....',
  '....kcccccck....',
  '....kccsscck....',
  '....kppppppk....',
  '....kppppppk....',
];
const LEGS_FRONT = [
  ['...kppk..kppk...', '...kbbk..kbbk...'],
  ['...kppk..kbbk...', '...kbbk.........'],
  ['...kbbk..kppk...', '.........kbbk...'],
];
const LEGS_SIDE = [
  ['....kppkppk.....', '....kbbkbbk.....'],
  ['...kppk..kppk...', '..kbbk....kbbk..'],
  ['.....kppk.......', '.....kbbk.......'],
];

function applyStyle(rows, dir, style) {
  const r = rows.map(s => s.split(''));
  if (style === 1) { // longo
    if (dir === 'side') {
      for (let y = 5; y <= 10; y++) { r[y][3] = 'k'; r[y][4] = 'h'; }
    } else {
      for (let y = 5; y <= 9; y++) { r[y][2] = 'k'; r[y][3] = 'h'; r[y][12] = 'h'; r[y][13] = 'k'; }
      if (dir === 'up') for (let y = 7; y <= 9; y++) for (let x = 4; x <= 11; x++) r[y][x] = 'h';
    }
  } else if (style === 2) { // coque
    if (dir === 'side') {
      r[0] = '..kkk...........'.split('');
      r[1] = '.khhkkkkkk......'.split('');
    } else {
      r[0] = '......kkkk......'.split('');
      r[1] = '.....kkhhkk.....'.split('');
    }
  } else if (style === 3) { // careca: a cabeça fica da cor da pele, com um brilho no alto
    for (let y = 0; y <= 7; y++) for (let x = 0; x < 16; x++) if (r[y][x] === 'h') r[y][x] = 's';
    if (dir === 'side') r[2][6] = 'l'; else { r[2][6] = 'l'; r[2][7] = 'l'; }
  }
  return r;
}

const sheetCache = new Map();
// Túnica longa (alva/batina) para os ministros da missa: sem separação entre as pernas
const ROBE_FRONT = [
  ['...kppppppppk...', '...kbbkkkkbbk...'],
  ['...kppppppppk...', '...kbbkkkkkkk...'],
  ['...kppppppppk...', '...kkkkkkkbbk...'],
];
const ROBE_SIDE = [
  ['....kppppppk....', '....kbbkkbbk....'],
  ['...kpppppppk....', '...kbbkkkkkk....'],
  ['....kppppppk....', '....kkkkkbbk....'],
];

// Monta a folha de sprites: 4 colunas (parado, passo A, passo B, sentado) x 4 direções (0 baixo, 1 esquerda, 2 direita, 3 cima)
function buildSheet(key, colors, style, { robe = false, decorate = null } = {}) {
  if (sheetCache.has(key)) return sheetCache.get(key);
  const cv = document.createElement('canvas');
  cv.width = TILE * 4; cv.height = TILE * 4;
  const ctx = cv.getContext('2d');
  const draw = (rows, ox, oy, flip, dir) => {
    rows.forEach((row, y) => row.forEach((ch, x) => {
      if (ch === '.') return;
      ctx.fillStyle = colors[ch];
      ctx.fillRect(ox + (flip ? 15 - x : x), oy + y, 1, 1);
    }));
    decorate?.((x, y, c) => { ctx.fillStyle = c; ctx.fillRect(ox + (flip ? 15 - x : x), oy + y, 1, 1); }, dir);
  };
  const corpo = (base, f, side) => {
    if (!robe) return [...base, ...(side ? LEGS_SIDE : LEGS_FRONT)[f]];
    const saia = side ? '....kppppppk....' : '...kppppppppk...';
    return [...base.slice(0, 12), saia, saia, ...(side ? ROBE_SIDE : ROBE_FRONT)[f]];
  };
  for (let f = 0; f < 3; f++) {
    draw(applyStyle(corpo(DOWN, f), 'down', style), f * TILE, 0, false, 0);
    const side = applyStyle(corpo(SIDE, f, true), 'side', style);
    draw(side, f * TILE, TILE, true, 1);
    draw(side, f * TILE, TILE * 2, false, 2);
    draw(applyStyle(corpo(UP, f), 'up', style), f * TILE, TILE * 3, false, 3);
  }
  // Sentado: corpo mais baixo, pernas escondidas pelo assento/joelhos
  const sit = (rows, row, flip) => draw(rows.slice(0, 13), 3 * TILE, row * TILE + 3, flip, row);
  sit(applyStyle(corpo(DOWN, 0), 'down', style), 0);
  const sideSit = applyStyle(corpo(SIDE, 0, true), 'side', style);
  sit(sideSit, 1, true); sit(sideSit, 2, false);
  sit(applyStyle(corpo(UP, 0), 'up', style), 3);
  sheetCache.set(key, cv);
  return cv;
}

// mistura a cor com branco (k de 0 a 1)
const clarear = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + 255 * k).toString(16).padStart(2, '0')).join('');
// luminosidade (0 escuro, 1 claro) de uma cor #rrggbb
const luz = hex => { const n = parseInt(String(hex).slice(1, 7), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };

// Acessórios comprados na loja (desenhados por cima do personagem)
const ACC_DRAW = {
  terco: (px, d, cores) => { // contas em V no peito e a cruz pendurada; cores que contrastam com a camisa
    const clara = luz(cores?.c || '#888') > 0.55;
    const conta = clara ? '#3a2416' : '#fff6dc', conta2 = clara ? '#8a5a36' : '#d9c79c', cruz = clara ? '#2a1a10' : '#ffffff';
    if (d === 3) { px(5, 8, conta); px(10, 8, conta); return; } // de costas: só o cordão no pescoço
    if (d === 0) {
      [[5, 8], [6, 9], [7, 10], [9, 9], [10, 8]].forEach(([x, y], i) => px(x, y, i % 2 ? conta2 : conta));
      px(8, 10, cruz); px(8, 11, cruz); px(8, 12, cruz); px(7, 11, cruz); px(9, 11, cruz);
    } else {
      [[6, 8], [7, 9], [8, 9]].forEach(([x, y], i) => px(x, y, i % 2 ? conta2 : conta));
      px(9, 10, cruz); px(9, 11, cruz); px(9, 12, cruz); px(8, 11, cruz); px(10, 11, cruz);
    }
  },
  bone: (px, d) => {
    for (let x = 4; x <= 11; x++) { px(x, 1, '#3f7fd6'); px(x, 2, '#3f7fd6'); }
    for (let x = 5; x <= 10; x++) px(x, 0, '#3f7fd6');
    if (d === 0) for (let x = 4; x <= 11; x++) px(x, 3, '#2f5fae');
    if (d === 2) for (let x = 10; x <= 13; x++) px(x, 3, '#2f5fae');
    if (d === 1) for (let x = 2; x <= 5; x++) px(x, 3, '#2f5fae');
  },
  veu: (px, d) => {
    for (let x = 4; x <= 11; x++) px(x, 1, '#eef2fb');
    for (let y = 2; y <= 9; y++) { if (d !== 2) px(3, y, '#eef2fb'); if (d !== 1) px(12, y, '#eef2fb'); }
    if (d === 3) for (let y = 2; y <= 9; y++) for (let x = 4; x <= 11; x++) px(x, y, y % 3 ? '#eef2fb' : '#d8e0f2');
  },
  chapeu: (px, d) => {
    for (let x = 1; x <= 14; x++) px(x, 2, '#d9b56b');
    for (let x = 4; x <= 11; x++) { px(x, 0, '#e3c47a'); px(x, 1, '#e3c47a'); }
    for (let x = 4; x <= 11; x++) px(x, 1, x % 2 ? '#c99a4a' : '#e3c47a');
    px(4, 1, '#a0462a'); px(11, 1, '#a0462a');
  },
  coroa: (px, d) => {
    const cores = ['#f28bb0', '#f6d25a', '#ffffff', '#b48cf0'];
    for (let x = 4; x <= 11; x++) { px(x, 1, '#3d7a32'); if (x % 2 === 0) px(x, 0, cores[(x / 2) % cores.length]); }
  },
};

export function charSheet(av) {
  const key = `${av.skin}-${av.hair}-${av.style}-${av.shirt}-${av.pants}-${av.acc || ''}`;
  return buildSheet(key, {
    k: OUTLINE, e: OUTLINE, s: SKINS[av.skin] || SKINS[0], h: HAIRS[av.hair] || HAIRS[0],
    c: SHIRTS[av.shirt] || SHIRTS[0], p: PANTS[av.pants] || PANTS[0], b: '#3a2a22', l: clarear(SKINS[av.skin] || SKINS[0], 0.35),
  }, av.style, { decorate: ACC_DRAW[av.acc] ? (px, d) => ACC_DRAW[av.acc](px, d, { c: SHIRTS[av.shirt] || SHIRTS[0] }) : null });
}

// Cores litúrgicas para as vestes
export const COR_VESTE = { branco: '#f4f0e4', verde: '#3f8a4a', roxo: '#6b3fa0', vermelho: '#b8323c', rosa: '#e08aa8', preto: '#2a2a2a' };
const OURO = '#e8c14d';
const ALVA = '#f5f2ea';

// Padre, diácono, acólitos e coroinhas (variante muda o rosto/cabelo)
export function npcSheet(tipo, corLiturgica, variante = 0) {
  const cor = COR_VESTE[String(corLiturgica || '').toLowerCase()] || COR_VESTE.branco;
  const pessoas = [[1, '#6b6b6b'], [3, '#2b1d14'], [0, '#7a4a24'], [2, '#4a2e1a'], [4, '#1c1c1c'], [1, '#b07a3a']];
  const vestes = {
    padre:    { c: cor, p: ALVA, pessoa: 0, style: 0 },
    diacono:  { c: cor, p: ALVA, pessoa: 1, style: 0 },
    acolito:  { c: ALVA, p: ALVA, pessoa: 2 + variante, style: 0 },
    coroinha: { c: '#fbfbf7', p: '#a4232d', pessoa: 4 - variante, style: variante % 2 ? 2 : 0 },
  };
  const v = vestes[tipo] || vestes.acolito;
  const [skin, hair] = pessoas[v.pessoa % pessoas.length];
  const frente = d => d === 0 || d === 3;
  const decorate = {
    // casula com cruz dourada, descendo até os joelhos
    padre: (px, d) => {
      if (frente(d)) { for (let x = 4; x <= 11; x++) px(x, 12, cor); for (let y = 8; y <= 12; y++) { px(7, y, OURO); px(8, y, OURO); } for (let x = 5; x <= 10; x++) px(x, 9, OURO); }
      else { for (let x = 5; x <= 10; x++) px(x, 12, cor); for (let y = 8; y <= 12; y++) px(8, y, OURO); }
    },
    // dalmática com duas faixas douradas
    diacono: (px, d) => {
      if (frente(d)) { for (let x = 4; x <= 11; x++) px(x, 12, cor); for (let y = 8; y <= 12; y++) { px(5, y, OURO); px(10, y, OURO); } }
      else { for (let x = 5; x <= 10; x++) px(x, 12, cor); for (let y = 8; y <= 12; y++) px(6, y, OURO); }
    },
    // alva com cíngulo
    acolito: (px, d) => { if (frente(d)) { px(7, 11, OURO); px(8, 11, OURO); px(8, 12, OURO); } else px(7, 11, OURO); },
    // sobrepeliz branca com gola
    coroinha: (px, d) => { if (frente(d)) { px(7, 8, '#a4232d'); px(8, 8, '#a4232d'); } },
  }[tipo];
  return buildSheet(`npc-${tipo}-${cor}-${variante}`, {
    k: OUTLINE, e: OUTLINE, s: SKINS[skin], h: hair, c: v.c, p: v.p, b: '#2a1e1a',
  }, v.style, { robe: true, decorate });
}

// ------------------------------------------------------------------ tiles
function baseFloor(x, y) {
  const a = areaAt(x, y);
  if (a.id === 'igreja') return y <= 7 ? 'm' : y === 8 ? 'e' : 'f';
  if (a.id === 'salao') return 'h';
  if (a.id === 'pastoral') return 'q';
  return '.';
}
const wallBase = (x, y) => (areaAt(x, y).id === 'igreja' ? 'w' : 'W');

// De onde o desenho tira vizinhos, piso e parede: a cidade, ou um interior (ver renderInterior)
let M = { tile: tileAt, base: baseFloor, wall: wallBase, h: H };

function drawTile(ctx, ch, tx, ty) {
  const ox = tx * TILE, oy = ty * TILE;
  const p = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(ox + x, oy + y, w, h); };
  const same = (dx, dy) => M.tile(tx + dx, ty + dy) === ch;
  const r = s => rnd(tx, ty, s);
  // visual "Novo" (escolhido em Ajustes): desenha por cima do clássico os tiles que ele conhece
  if (VISUAL_NOVO && desenharNovo(ch, { ctx, p, same, r, tx, ty, ox, oy, interior: M.tile !== tileAt, tile: (dx, dy) => M.tile(tx + dx, ty + dy), base: M.base(tx, ty), wall: M.wall(tx, ty), draw: c => drawTile(ctx, c, tx, ty) })) return;

  switch (ch) {
    case '.': {
      p(0, 0, 16, 16, '#5b9e48');
      for (let i = 0; i < 7; i++) {
        const x = Math.floor(r(i) * 15), y = Math.floor(r(i + 20) * 15);
        p(x, y, 1, 2, r(i + 40) > 0.5 ? '#4c8a3c' : '#74b85c');
      }
      break;
    }
    case 'y': { // água do rio: margem de terra e grama onde encosta na terra firme
      const agua = (dx, dy) => { const t = M.tile(tx + dx, ty + dy); return t === 'y' || t === 'j'; };
      p(0, 0, 16, 16, '#3d8fd1');
      p(0, 4, 16, 8, '#4a9ddc');
      for (let i = 0; i < 3; i++) { const x = Math.floor(r(i) * 12), y = 3 + Math.floor(r(i + 5) * 10); p(x, y, 4, 1, '#8cc8f0'); }
      if (!agua(0, -1)) { p(0, 0, 16, 3, '#8a6a42'); p(0, 0, 16, 1, '#5b9e48'); p(0, 3, 16, 1, '#2f78b8'); }
      if (!agua(0, 1)) { p(0, 13, 16, 3, '#8a6a42'); p(0, 15, 16, 1, '#5b9e48'); p(0, 12, 16, 1, '#2f78b8'); }
      if (!agua(-1, 0) && M.tile(tx - 1, ty) !== 't') p(0, 0, 2, 16, '#8a6a42');
      if (!agua(1, 0) && M.tile(tx + 1, ty) !== 't') p(14, 0, 2, 16, '#8a6a42');
      if (r(30) > 0.85) { p(3, 6, 4, 3, '#3f8a3a'); p(4, 6, 1, 1, '#f4a3c0'); } // vitória-régia
      break;
    }
    case 'j': { // ponte de madeira: tábuas atravessadas e corrimão nas bordas
      p(0, 0, 16, 16, '#3d8fd1');
      for (let y = 0; y < 16; y += 4) { p(0, y, 16, 3, '#a8784e'); p(0, y + 3, 16, 1, '#6b432a'); p(2 + Math.floor(r(y) * 10), y + 1, 2, 1, '#c49668'); }
      const ponte = dx => M.tile(tx + dx, ty) === 'j';
      if (!ponte(-1)) { p(0, 0, 3, 16, '#7a5236'); p(0, 0, 1, 16, '#4e3220'); if (ty % 2 === 0) p(0, 1, 3, 3, '#5a3a24'); }
      if (!ponte(1)) { p(13, 0, 3, 16, '#7a5236'); p(15, 0, 1, 16, '#4e3220'); if (ty % 2 === 0) p(13, 1, 3, 3, '#5a3a24'); }
      break;
    }
    case ',': {
      p(0, 0, 16, 16, '#c7b088');
      for (let i = 0; i < 4; i++) {
        const x = Math.floor(r(i) * 11), y = Math.floor(r(i + 9) * 12);
        p(x, y + 1, 5, 3, '#a8946c');
        p(x, y, 5, 3, '#dccaa2');
        p(x + 1, y, 2, 1, '#eadbb8');
      }
      break;
    }
    case 'v': {
      drawTile(ctx, '.', tx, ty);
      const cols = ['#f28bb0', '#f6d25a', '#ffffff', '#e85d5d', '#b48cf0'];
      for (let i = 0; i < 6; i++) {
        const x = 1 + Math.floor(r(i) * 13), y = 1 + Math.floor(r(i + 7) * 13);
        p(x, y + 1, 1, 2, '#3d7a32');
        p(x - 1, y, 3, 1, cols[Math.floor(r(i + 30) * cols.length)]);
        p(x, y - 1, 1, 3, cols[Math.floor(r(i + 30) * cols.length)]);
        p(x, y, 1, 1, '#f6e27a');
      }
      break;
    }
    case 't': {
      drawTile(ctx, '.', tx, ty);
      p(6, 9, 4, 7, '#6b4426'); p(7, 9, 1, 7, '#7f5532');
      for (let y = -6; y <= 10; y++) for (let x = 0; x < 16; x++) {
        const dx = (x - 7.5) / 8, dy = (y - 2) / 8.5;
        const d = dx * dx + dy * dy;
        if (d < 1) {
          const lit = (x - 5) * (x - 5) + (y + 1) * (y + 1) < 22;
          ctx.fillStyle = d > 0.82 ? '#245724' : lit ? '#5fae4e' : (rnd(tx * 16 + x, ty * 16 + y) > 0.8 ? '#3a7d35' : '#33722f');
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }
      break;
    }
    case 'n': {
      drawTile(ctx, '.', tx, ty);
      p(0, 3, 16, 3, '#7a522b'); p(0, 3, 16, 1, '#946638');
      p(0, 8, 16, 4, '#a0703f'); p(0, 8, 16, 1, '#b88550');
      if (!same(-1, 0)) { p(1, 3, 2, 12, '#4a3020'); }
      if (!same(1, 0)) { p(13, 3, 2, 12, '#4a3020'); }
      break;
    }
    case 'w': {
      p(0, 0, 16, 16, '#e6dbc2');
      for (let row = 0; row < 4; row++) {
        p(0, row * 4 + 3, 16, 1, '#c9b995');
        const off = row % 2 ? 4 : 0;
        for (let x = off; x < 16; x += 8) p(x, row * 4, 1, 3, '#c9b995');
      }
      p(0, 0, 16, 1, '#f4ecd8');
      if (M.tile(tx, ty + 1) !== 'w' && !'GXD'.includes(M.tile(tx, ty + 1)) && ty + 1 < M.h) p(0, 14, 16, 2, '#b8a780');
      break;
    }
    case 'W': {
      p(0, 0, 16, 16, '#a85a3c');
      for (let row = 0; row < 4; row++) {
        p(0, row * 4 + 3, 16, 1, '#7f412b');
        const off = row % 2 ? 4 : 0;
        for (let x = off; x < 16; x += 8) p(x, row * 4, 1, 3, '#7f412b');
        p(off + 1, row * 4, 3, 1, '#bd6c4b');
      }
      break;
    }
    case 'G': {
      drawTile(ctx, M.wall(tx, ty), tx, ty);
      p(3, 1, 10, 14, '#3a3346');
      const panes = ['#3d6fd1', '#d84b4b', '#f2c94c', '#4caf6a', '#9b59d0'];
      for (let y = 2; y < 14; y++) for (let x = 4; x < 12; x++) {
        if (y < 4 && (x < 5 + (3 - y) || x > 10 - (3 - y))) continue;
        if (x === 7 || x === 8 && y % 4 === 0 || y === 8) continue;
        ctx.fillStyle = panes[(Math.floor(x / 2) + Math.floor(y / 3) + tx) % panes.length];
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
      p(7, 2, 2, 12, '#f8e7a1');
      break;
    }
    case 'X': {
      drawTile(ctx, M.wall(tx, ty), tx, ty);
      p(7, 1, 2, 14, '#5e3a1e'); p(3, 4, 10, 2, '#5e3a1e');
      p(7, 4, 2, 6, '#f0d8b8'); p(4, 4, 8, 1, '#f0d8b8'); p(7, 3, 2, 1, '#f0d8b8');
      break;
    }
    case 'D': {
      p(0, 0, 16, 16, '#7a4b2a');
      for (let x = 0; x < 16; x += 4) p(x, 0, 1, 16, '#5e3a1e');
      p(0, 0, 16, 2, '#4a2d18');
      break;
    }
    case 'f': {
      const a = (tx + ty) % 2 === 0;
      p(0, 0, 16, 16, a ? '#e2dccd' : '#c6bca7');
      p(0, 0, 16, 1, a ? '#ece7da' : '#d2c9b6');
      break;
    }
    case 'm': {
      p(0, 0, 16, 16, '#efe9dd');
      for (let i = 0; i < 3; i++) {
        let x = Math.floor(r(i) * 16), y = Math.floor(r(i + 5) * 16);
        for (let k = 0; k < 5; k++) { p(x, y, 1, 1, '#d8cfbd'); x = (x + 1) % 16; y = (y + (r(k + i) > 0.5 ? 1 : 0)) % 16; }
      }
      p(0, 15, 16, 1, '#e0d8c8'); p(15, 0, 1, 16, '#e0d8c8');
      break;
    }
    case 'e': {
      p(0, 0, 16, 16, '#d9d0bd');
      p(0, 0, 16, 2, '#f1ebdf'); p(0, 8, 16, 1, '#f1ebdf');
      p(0, 7, 16, 1, '#b8ad96'); p(0, 15, 16, 1, '#b8ad96');
      break;
    }
    case 'c': {
      p(0, 0, 16, 16, '#a4232d');
      for (let y = 2; y < 16; y += 4) for (let x = 3; x < 14; x += 5) p(x, y, 2, 1, '#8a1c25');
      if (!same(-1, 0)) p(0, 0, 2, 16, '#d4a537');
      if (!same(1, 0)) p(14, 0, 2, 16, '#d4a537');
      break;
    }
    case 'p': {
      drawTile(ctx, 'f', tx, ty);
      p(0, 1, 16, 4, '#5e3a1e'); p(0, 1, 16, 1, '#734a28');
      p(0, 6, 16, 6, '#93602f'); p(0, 6, 16, 1, '#a8733d');
      p(0, 12, 16, 2, '#6b4123');
      if (!same(-1, 0)) p(0, 0, 2, 15, '#4a2d18');
      if (!same(1, 0)) p(14, 0, 2, 15, '#4a2d18');
      break;
    }
    case 'A': {
      drawTile(ctx, 'm', tx, ty);
      p(0, 1, 16, 13, '#f7f4ec'); p(0, 1, 16, 2, '#ffffff');
      p(0, 10, 16, 3, '#d4a537'); p(0, 13, 16, 1, '#a77d1f');
      if (!same(-1, 0)) p(0, 1, 1, 13, '#c9c0a8');
      if (!same(1, 0)) p(15, 1, 1, 13, '#c9c0a8');
      if (same(-1, 0) && same(1, 0) && same(-2, 0) && same(2, 0)) {
        p(6, 2, 4, 3, '#e8c14d'); p(7, 5, 2, 2, '#d4a537'); p(6, 7, 4, 1, '#d4a537'); // cálice
        p(11, 4, 3, 3, '#ffffff'); // hóstia
        p(3, 4, 1, 4, '#d4a537'); p(2, 5, 3, 1, '#d4a537'); // cruz
      }
      break;
    }
    case 'L': {
      drawTile(ctx, 'm', tx, ty);
      p(3, 7, 10, 8, '#7a4b2a'); p(3, 14, 10, 1, '#4a2d18');
      p(2, 3, 12, 5, '#8f5a33'); p(2, 3, 12, 1, '#a8703f');
      p(4, 1, 8, 5, '#fbf8ef'); p(7, 1, 2, 5, '#d9d0bd'); p(9, 5, 1, 3, '#c0392b');
      p(7, 9, 2, 5, '#e8c14d'); p(6, 10, 4, 1, '#e8c14d');
      break;
    }
    case 'S': {
      drawTile(ctx, 'm', tx, ty);
      p(5, 0, 6, 2, '#d4a537'); p(7, 0, 2, 1, '#fff4c2');
      p(3, 2, 10, 12, '#d4a537'); p(3, 2, 1, 12, '#f2d36b'); p(12, 2, 1, 12, '#a77d1f');
      p(5, 4, 6, 8, '#e8c14d'); p(7, 5, 2, 6, '#fff4c2'); p(6, 7, 4, 1, '#fff4c2');
      p(3, 14, 10, 2, '#a77d1f');
      break;
    }
    case 'k': {
      drawTile(ctx, M.base(tx, ty), tx, ty);
      p(4, 13, 8, 2, '#a77d1f'); p(5, 12, 6, 1, '#d4a537');
      p(7, 7, 2, 5, '#d4a537'); p(5, 7, 6, 1, '#d4a537');
      p(6, 2, 4, 5, '#f7f2e0'); p(6, 2, 1, 5, '#ffffff');
      break;
    }
    case 'C': {
      drawTile(ctx, M.base(tx, ty), tx, ty);
      p(3, 0, 10, 9, '#6b4123'); p(4, 1, 8, 7, '#a4232d');
      p(2, 8, 12, 5, '#6b4123'); p(3, 8, 10, 4, '#b8323c');
      p(3, 13, 2, 3, '#4a2d18'); p(11, 13, 2, 3, '#4a2d18');
      break;
    }
    case 'o': {
      drawTile(ctx, M.base(tx, ty), tx, ty);
      p(4, 3, 8, 3, '#7a4e26'); p(4, 3, 8, 1, '#8f5a33');
      p(4, 7, 8, 5, '#a06a38'); p(4, 7, 8, 1, '#b8814a');
      p(4, 12, 1, 3, '#5e3a1e'); p(11, 12, 1, 3, '#5e3a1e');
      break;
    }
    case 'U': {
      drawTile(ctx, M.base(tx, ty), tx, ty);
      p(3, 3, 10, 10, '#bdb5a6'); p(2, 4, 12, 8, '#bdb5a6'); p(5, 13, 6, 2, '#9e9686');
      p(4, 5, 8, 6, '#4f97c9'); p(5, 6, 3, 1, '#a8d8f0');
      break;
    }
    case 'P': {
      drawTile(ctx, M.base(tx, ty), tx, ty);
      p(4, 10, 8, 5, '#b5643a'); p(3, 9, 10, 2, '#c9774a');
      p(3, 3, 10, 6, '#3f8a3a'); p(5, 1, 6, 3, '#3f8a3a'); p(1, 5, 3, 3, '#3f8a3a'); p(12, 5, 3, 3, '#3f8a3a');
      p(5, 3, 3, 2, '#5aa64a'); p(9, 2, 2, 2, '#5aa64a');
      break;
    }
    case 'h': {
      for (let row = 0; row < 4; row++) {
        p(0, row * 4, 16, 4, (row + ty) % 2 ? '#c08e55' : '#b5844c');
        p(0, row * 4 + 3, 16, 1, '#946a3c');
        const j = Math.floor(rnd(tx, ty * 4 + row) * 16);
        p(j, row * 4, 1, 3, '#946a3c');
      }
      break;
    }
    case 'q': {
      p(0, 0, 16, 16, '#7aa7a0');
      for (let y = 1; y < 16; y += 4) for (let x = (y % 8 === 1 ? 1 : 3); x < 16; x += 4) p(x, y, 1, 1, '#6c9890');
      break;
    }
    case 'T': {
      drawTile(ctx, M.base(tx, ty), tx, ty);
      const L = !same(-1, 0), R = !same(1, 0), U = !same(0, -1), Dn = !same(0, 1);
      p(L ? 1 : 0, U ? 2 : 0, 16 - (L ? 1 : 0) - (R ? 1 : 0), 16 - (U ? 2 : 0), '#a06e3c');
      if (U) p(L ? 1 : 0, 2, 16 - (L ? 1 : 0) - (R ? 1 : 0), 1, '#bd8a55');
      if (Dn) p(L ? 1 : 0, 11, 16 - (L ? 1 : 0) - (R ? 1 : 0), 4, '#6e4a28');
      if (L) p(1, U ? 2 : 0, 1, 16, '#7f5530');
      if (R) p(14, U ? 2 : 0, 1, 16, '#7f5530');
      break;
    }
    case 'K': {
      drawTile(ctx, 'h', tx, ty);
      p(0, 0, 16, 6, '#a7adb3'); p(0, 0, 16, 1, '#c5cacf');
      p(0, 6, 16, 10, '#8a5a32'); p(1, 7, 6, 8, '#7a4e26'); p(9, 7, 6, 8, '#7a4e26');
      p(6, 10, 1, 2, '#d4a537'); p(9, 10, 1, 2, '#d4a537');
      if (tx === 6) { p(4, 1, 6, 4, '#7f8890'); p(5, 2, 4, 2, '#5c666e'); }
      if (tx === 9) { p(5, -1, 5, 5, '#c0392b'); p(6, -2, 3, 1, '#c0392b'); }
      break;
    }
    case 'B': {
      drawTile(ctx, 'W', tx, ty);
      p(0, 2, 16, 12, '#6b4426');
      p(same(-1, 0) ? 0 : 1, 3, 16 - (same(-1, 0) ? 0 : 1) - (same(1, 0) ? 0 : 1), 10, '#b88a55');
      const notes = ['#fff6a8', '#a8e0ff', '#ffb3c1', '#b8f0b0'];
      for (let i = 0; i < 3; i++) {
        const x = 2 + Math.floor(r(i) * 10), y = 4 + Math.floor(r(i + 3) * 5);
        p(x, y, 4, 4, notes[(i + tx) % notes.length]); p(x + 1, y, 1, 1, '#c0392b');
      }
      break;
    }
    case 'M': {
      drawTile(ctx, 'W', tx, ty);
      p(0, 2, 16, 12, '#6b4426');
      p(same(-1, 0) ? 0 : 1, 3, 16 - (same(-1, 0) ? 0 : 1) - (same(1, 0) ? 0 : 1), 10, '#f4ecd6');
      for (let i = 0; i < 3; i++) {
        const x = 2 + Math.floor(r(i) * 10), y = 4 + Math.floor(r(i + 3) * 6);
        p(x, y, 3, 1, '#c9bfa5'); p(x, y + 2, 4, 1, '#c9bfa5');
      }
      // coração
      p(6, 5, 2, 1, '#d64545'); p(9, 5, 2, 1, '#d64545'); p(5, 6, 7, 2, '#d64545'); p(6, 8, 5, 1, '#d64545'); p(7, 9, 3, 1, '#d64545'); p(8, 10, 1, 1, '#d64545');
      break;
    }
    case 'N': {
      drawTile(ctx, 'q', tx, ty);
      p(2, 11, 12, 5, '#c9c1b0'); p(2, 11, 12, 1, '#e2dccf'); p(2, 15, 12, 1, '#9e9686');
      // auréola
      p(4, -9, 8, 1, '#f2c94c'); p(3, -8, 1, 1, '#f2c94c'); p(12, -8, 1, 1, '#f2c94c');
      // manto azul
      p(5, -7, 6, 2, '#3f6fb5'); p(4, -5, 2, 16, '#3f6fb5'); p(10, -5, 2, 16, '#3f6fb5'); p(3, 0, 2, 11, '#35609f'); p(11, 0, 2, 11, '#35609f');
      // rosto e véu
      p(6, -5, 4, 4, '#f2d3b5'); p(7, -4, 1, 1, '#6b4426'); p(9, -4, 1, 1, '#6b4426');
      // túnica branca
      p(6, -1, 4, 12, '#f5f2ea'); p(6, -1, 1, 12, '#ffffff');
      p(7, 2, 2, 2, '#f2d3b5'); // mãos postas
      p(6, 6, 4, 1, '#e8c14d'); // cinto
      break;
    }
    case 'b': {
      drawTile(ctx, M.base(tx, ty), tx, ty);
      p(0, 0, 16, 16, '#6b4426');
      const books = ['#c0392b', '#2e86c1', '#27ae60', '#f1c40f', '#8e44ad', '#e67e22', '#ecf0f1'];
      for (let s = 0; s < 3; s++) {
        const y0 = 1 + s * 5;
        p(1, y0, 14, 4, '#3d2614');
        let x = 1;
        while (x < 15) {
          const w = 1 + Math.floor(rnd(tx * 7 + x, ty * 3 + s) * 2);
          const h = 3 + Math.floor(rnd(x, s + tx) * 2);
          p(x, y0 + 4 - h, Math.min(w, 15 - x), h, books[Math.floor(rnd(x + s, tx + ty) * books.length)]);
          x += w + (rnd(x, ty) > 0.85 ? 1 : 0);
        }
        p(0, y0 + 4, 16, 1, '#4e3019');
      }
      break;
    }
    case 's': {
      drawTile(ctx, M.base(tx, ty), tx, ty);
      p(0, 2, 16, 6, '#9c4231'); p(0, 7, 16, 7, '#c25a43'); p(0, 7, 16, 1, '#d77259');
      if (!same(-1, 0)) p(0, 2, 3, 12, '#8a3a2b');
      if (!same(1, 0)) p(13, 2, 3, 12, '#8a3a2b');
      p(0, 14, 16, 1, '#5e281d');
      break;
    }
    case 'r': {
      drawTile(ctx, 'q', tx, ty);
      p(0, 0, 16, 16, '#8e2f3a');
      for (let y = 3; y < 16; y += 5) for (let x = 3; x < 16; x += 5) p(x, y, 2, 2, '#b8505a');
      if (!same(-1, 0)) p(0, 0, 2, 16, '#d4a537');
      if (!same(1, 0)) p(14, 0, 2, 16, '#d4a537');
      if (!same(0, -1)) p(0, 0, 16, 2, '#d4a537');
      if (!same(0, 1)) p(0, 14, 16, 2, '#d4a537');
      break;
    }
    case 'I': { // Livro de Intenções sobre um atril
      drawTile(ctx, 'q', tx, ty);
      p(5, 8, 6, 7, '#6b4426'); p(4, 14, 8, 1, '#4a2d18');
      p(2, 3, 12, 6, '#8f5a33'); p(3, 2, 10, 6, '#fbf8ef'); p(7, 2, 2, 6, '#d9d0bd');
      p(4, 3, 2, 1, '#9a8f7a'); p(4, 5, 3, 1, '#9a8f7a'); p(10, 3, 2, 1, '#9a8f7a'); p(9, 5, 3, 1, '#9a8f7a');
      p(9, 6, 1, 3, '#c0392b'); p(6, 9, 4, 1, '#e8c14d');
      break;
    }
    case 'V': { // quadro da Via Sacra na parede
      drawTile(ctx, 'w', tx, ty);
      p(3, 2, 10, 12, '#6b4426'); p(4, 3, 8, 10, '#e8dcc0');
      p(7, 4, 2, 8, '#6b4426'); p(5, 6, 6, 2, '#6b4426');
      p(6, 12, 4, 1, '#c9b995');
      break;
    }
    case 'R': { // palco de madeira: borda na frente (em cima) e cortina vermelha nas pontas
      p(0, 0, 16, 16, '#8a5530');
      for (let i = 0; i < 4; i++) p(0, i * 4, 16, 1, '#6e4224');
      p((tx * 7) % 13, 2, 1, 1, '#a36a3e'); p((tx * 5 + 6) % 15, 10, 1, 1, '#a36a3e');
      if (!same(0, -1)) { p(0, 0, 16, 3, '#c9955e'); p(0, 3, 16, 1, '#5e3a1e'); }   // beirada do palco
      if (!same(-1, 0) || !same(1, 0)) {                                         // cortinas
        const x0 = !same(-1, 0) ? 0 : 9;
        p(x0, 0, 7, 16, '#a3262a'); for (let i = 0; i < 3; i++) p(x0 + 1 + i * 2, 0, 1, 16, '#7d1b1f');
        if (!same(0, -1)) p(x0, 0, 7, 2, '#d4a537');
      }
      break;
    }
    case 'F': { // confessionário embutido na parede: em cima o arco com a cruz, embaixo a cortina roxa
      drawTile(ctx, 'w', tx, ty);
      if (!same(0, -1)) { // parte de cima
        p(1, 3, 14, 13, '#5e3a1e'); p(2, 4, 12, 12, '#7a4b2a');
        p(3, 1, 10, 3, '#5e3a1e'); p(5, 0, 6, 2, '#5e3a1e');
        p(7, -3, 2, 6, '#e8c14d'); p(5, -1, 6, 2, '#e8c14d');           // cruz
        p(4, 7, 8, 5, '#3a2414'); for (let i = 0; i < 4; i++) p(5 + i * 2, 7, 1, 5, '#8a5a36'); // grade
      } else {             // parte de baixo
        p(1, 0, 14, 16, '#5e3a1e'); p(2, 0, 12, 14, '#6d3f8f');
        for (let i = 0; i < 4; i++) p(3 + i * 3, 0, 1, 14, '#57307a'); // dobras da cortina
        p(1, 14, 14, 2, '#8a5a36');                                  // genuflexório
      }
      break;
    }
    case 'Z': { // lugar do presépio (desenhado conforme o tempo litúrgico)
      drawTile(ctx, '.', tx, ty);
      break;
    }
    case 'l': { // poste de luz
      drawTile(ctx, M.base(tx, ty), tx, ty);
      p(5, 14, 6, 2, '#2a2a33'); p(7, 3, 2, 12, '#3a3a46'); p(7, 3, 1, 12, '#55556a');
      p(4, -2, 8, 2, '#2a2a33'); p(5, 0, 6, 4, '#3a3a46'); p(6, 1, 4, 2, '#f6e7a8');
      break;
    }
    case 'd': { // lote cercado
      p(0, 0, 16, 16, '#a9805a');
      for (let i = 0; i < 5; i++) p(Math.floor(r(i) * 15), Math.floor(r(i + 9) * 15), 2, 1, r(i + 3) > 0.5 ? '#94704d' : '#bb9068');
      const fc = '#e8dcc0', fd = '#9c8a6a';
      if (!same(0, -1)) { p(0, 1, 16, 2, fc); p(0, 3, 16, 1, fd); }
      if (!same(0, 1)) { p(0, 12, 16, 2, fc); p(0, 14, 16, 1, fd); }
      if (!same(-1, 0)) { p(0, 0, 2, 16, fc); p(2, 0, 1, 16, fd); }
      if (!same(1, 0)) { p(14, 0, 2, 16, fc); p(13, 0, 1, 16, fd); }
      break;
    }
    case 'Q': { // lousa do quiz
      drawTile(ctx, 'W', tx, ty);
      if (same(0, -1) || same(0, 1)) { // na parede lateral: lousa em pé, ocupando 2 tiles
        const T = !same(0, -1), B = !same(0, 1);
        p(2, T ? 1 : 0, 12, 16 - (T ? 1 : 0) - (B ? 1 : 0), '#6b4426');
        p(3, T ? 2 : 0, 10, 16 - (T ? 2 : 0) - (B ? 2 : 0), '#2f5a3a');
        if (T) { p(6, 4, 4, 1, '#f2f2e8'); p(9, 5, 1, 2, '#f2f2e8'); p(7, 7, 2, 1, '#f2f2e8'); p(7, 8, 1, 2, '#f2f2e8'); p(7, 11, 1, 1, '#f2f2e8'); }
        else { p(5, 2, 6, 1, '#d8e0d8'); p(5, 5, 5, 1, '#d8e0d8'); p(5, 8, 6, 1, '#d8e0d8'); p(4, 13, 8, 1, '#8f5a33'); p(10, 12, 2, 1, '#f2f2e8'); }
        break;
      }
      const L = !same(-1, 0), R = !same(1, 0);
      p(L ? 1 : 0, 1, 16 - (L ? 1 : 0) - (R ? 1 : 0), 13, '#6b4426');
      p(L ? 2 : 0, 2, 16 - (L ? 2 : 0) - (R ? 2 : 0), 10, '#2f5a3a');
      p(L ? 2 : 0, 12, 16 - (L ? 2 : 0) - (R ? 2 : 0), 1, '#8f5a33');
      if (same(-1, 0) && same(1, 0)) { // "?" de giz no meio
        p(6, 3, 4, 1, '#f2f2e8'); p(9, 4, 1, 2, '#f2f2e8'); p(7, 6, 2, 1, '#f2f2e8'); p(7, 7, 1, 2, '#f2f2e8'); p(7, 10, 1, 1, '#f2f2e8');
      } else {
        p(3, 4, 6, 1, '#d8e0d8'); p(3, 7, 8, 1, '#d8e0d8'); p(3, 10, 4, 1, '#d8e0d8');
      }
      if (R) { p(10, 12, 3, 1, '#f2f2e8'); }
      break;
    }
    case 'Y': { // cama (2 tiles)
      drawTile(ctx, M.base(tx, ty), tx, ty);
      const L = !same(-1, 0), R = !same(1, 0);
      p(L ? 1 : 0, 1, 16 - (L ? 1 : 0) - (R ? 1 : 0), 14, '#7a4e26');
      p(L ? 2 : 0, 2, 16 - (L ? 2 : 0) - (R ? 2 : 0), 12, '#f5f2ea');
      if (L) { p(3, 3, 10, 5, '#ffffff'); p(3, 7, 10, 1, '#d9d0bd'); }
      p(L ? 2 : 0, 9, 16 - (L ? 2 : 0) - (R ? 2 : 0), 5, '#3f7fd6'); p(L ? 2 : 0, 9, 16 - (L ? 2 : 0) - (R ? 2 : 0), 1, '#5a95e6');
      break;
    }
    case 'O': { // forno / fogão
      drawTile(ctx, M.base(tx, ty), tx, ty);
      p(1, 1, 14, 14, '#5c5f66'); p(1, 1, 14, 2, '#7a7e86');
      p(3, 6, 10, 7, '#2a2a30'); p(4, 9, 8, 3, '#e8692c'); p(5, 8, 2, 2, '#ffb030'); p(9, 8, 2, 2, '#ffb030');
      p(4, 3, 2, 2, '#2a2a30'); p(10, 3, 2, 2, '#2a2a30');
      break;
    }
    case 'J': { // lousa na parede
      drawTile(ctx, 'W', tx, ty);
      const L = !same(-1, 0), R = !same(1, 0);
      p(L ? 1 : 0, 2, 16 - (L ? 1 : 0) - (R ? 1 : 0), 12, '#6b4426');
      p(L ? 2 : 0, 3, 16 - (L ? 2 : 0) - (R ? 2 : 0), 9, '#2f5a3a');
      if (same(-1, 0) && same(1, 0)) { p(4, 5, 8, 1, '#e8e8e0'); p(4, 8, 5, 1, '#e8e8e0'); p(7, 4, 2, 6, '#e8c14d'); p(5, 6, 6, 1, '#e8c14d'); }
      break;
    }
    case 'i': { // placa com informações da construção
      drawTile(ctx, M.base(tx, ty), tx, ty);
      p(7, 8, 2, 7, '#6b4426'); p(2, 2, 12, 7, '#c9a46a'); p(2, 2, 12, 1, '#e0c08a'); p(2, 8, 12, 1, '#8f6a3c');
      p(7, 3, 2, 5, '#3f6fb5'); p(6, 4, 4, 1, '#3f6fb5');
      break;
    }
    case 'E': { // porta de saída (tapete)
      drawTile(ctx, M.base(tx, ty), tx, ty);
      p(0, 0, 16, 16, '#7a4b2a'); for (let x = 0; x < 16; x += 4) p(x, 0, 1, 16, '#5e3a1e');
      p(2, 9, 12, 6, '#a4232d'); p(3, 10, 10, 4, '#c0392b');
      p(6, 3, 4, 1, '#f2c94c'); p(5, 4, 6, 1, '#f2c94c'); p(7, 5, 2, 3, '#f2c94c'); // seta para baixo
      break;
    }
    case 'z': drawTile(ctx, ',', tx, ty); break;          // porta dos prédios da praça (visual Novo): calçada
    default:
      drawTile(ctx, '.', tx, ty);                          // peça que o Clássico não conhece (do mapa novo): grama, não rosa
  }
}

// Desenha o interior de uma construção (planta de interiores.js)
export function renderInterior(pl) {
  const cv = document.createElement('canvas');
  cv.width = pl.w * TILE; cv.height = pl.h * TILE;
  const ctx = cv.getContext('2d');
  const anterior = M;
  const paredePedra = pl.grid[0].includes('w');
  M = { tile: pl.tile, base: (x, y) => (pl.tile(x, y - 1) === 'A' || pl.tile(x, y + 1) === 'A' || y <= 2 && paredePedra ? 'm' : pl.piso), wall: () => (paredePedra ? 'w' : 'W'), h: pl.h };
  try {
    for (let y = 0; y < pl.h; y++) for (let x = 0; x < pl.w; x++) drawTile(ctx, pl.grid[y][x], x, y);
    decorarComTileset(ctx, pl.tile, () => null, pl.w, pl.h);
  } finally { M = anterior; }
  return cv;
}

export function renderMap() {
  const cv = document.createElement('canvas');
  cv.width = W * TILE; cv.height = H * TILE;
  const ctx = cv.getContext('2d');
  // Duas passadas: primeiro o chão de tudo, depois o que pode "transbordar" para cima (árvores, imagem)
  const tall = new Set(['t', 'N', 'K', 'l']);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = MAP[y][x];
    if (!tall.has(ch)) drawTile(ctx, ch, x, y);
    else drawTile(ctx, ch === 'N' ? 'q' : ch === 'K' ? 'h' : '.', x, y); // (o poste redesenha o próprio chão)
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = MAP[y][x];
    if (tall.has(ch)) drawTile(ctx, ch, x, y);
  }
  decorarComTileset(ctx, tileAt, (x, y) => areaAt(x, y).id, W, H);
  return cv;
}

// Flor que nasce no jardim a cada fase concluída
export function drawGardenFlower(ctx, x, y, s, seed) {
  const cols = ['#f28bb0', '#f6d25a', '#ffffff', '#e85d5d', '#b48cf0', '#ff9f43'];
  const c = cols[seed % cols.length];
  const P = (px, py, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x + px * s, y + py * s, w * s, h * s); };
  P(7, 8, 2, 7, '#3d7a32'); P(4, 11, 3, 2, '#4c9a3e'); P(9, 10, 3, 2, '#4c9a3e');
  P(5, 3, 6, 6, c); P(4, 4, 8, 4, c); P(6, 2, 4, 8, c);
  P(7, 5, 2, 2, '#f6e27a');
}

// ------------------------------------------------------------------ construções do bairro
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v + amt))));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}

const spriteCache = new Map();
// Sprite 64x80: as 3 linhas de baixo (48px) cobrem o lote; o resto "sobe" sobre a calçada de cima.
export function buildingSprite(type, roofColor) {
  const key = type + (roofColor || '') + (tilesetPronto() ? ':ts' : '');
  if (spriteCache.has(key)) return spriteCache.get(key);
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 80;
  const ctx = cv.getContext('2d');
  const P = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const ellipse = (cx, cy, rx, ry, c) => {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) P(cx + x, cy + y, 1, 1, c);
  };
  // visual Novo: construções no estilo das artes (peças do tileset + desenho no mesmo estilo)
  if (VISUAL_NOVO && desenharPredioArte(ctx, type, roofColor)) { spriteCache.set(key, cv); return cv; }
  const grama = () => { P(3, 35, 58, 42, '#5b9e48'); for (let i = 0; i < 40; i++) P(4 + ((i * 37) % 55), 36 + ((i * 23) % 40), 1, 2, i % 2 ? '#4c8a3c' : '#74b85c'); };

  const casa = ({ wall, roof, windows = 2, door = '#7a4b2a', top = 24, chimney = false }) => {
    if (VISUAL_NOVO && tilesetPronto() && type === 'casa') { // casa recortada da arte, com o telhado mais parecido com a cor escolhida
      const n = parseInt((roofColor || '#b5523b').slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
      const nome = Math.max(r, g, b) < 80 ? 'casa_preta' : b > r + 30 && b > g ? 'casa_azul' : 'casa_branca';
      P(4, 77, 56, 2, 'rgba(0,0,0,0.25)');
      return encaixarPeca(ctx, nome, -3, 14, 70, 66);
    }
    if (VISUAL_NOVO) return casaNova(P, shade, { wall, roof, windows, door, top, chimney });
    P(4, 77, 56, 2, 'rgba(0,0,0,0.25)');
    if (chimney) { P(46, top - 10, 7, 14, '#8a5a3c'); P(45, top - 11, 9, 2, '#6b4426'); }
    P(4, 50, 56, 27, wall); P(4, 50, 56, 2, shade(wall, -30)); P(4, 73, 56, 4, shade(wall, -25));
    for (let y = top; y < 50; y++) {
      const inset = Math.max(0, Math.round((y - top) < 3 ? 3 - (y - top) : 0));
      P(inset, y, 64 - inset * 2, 1, (y - top) % 5 === 4 ? shade(roof, -28) : roof);
    }
    P(0, top, 64, 2, shade(roof, 30)); P(0, 48, 64, 3, shade(roof, -45));
    P(27, 58, 10, 19, door); P(27, 58, 10, 2, shade(door, -30)); P(34, 67, 2, 2, '#e8c14d');
    const wx = windows === 3 ? [8, 44, 18] : [9, 45];
    for (const x of wx.slice(0, windows)) {
      if (x === 18) continue;
      P(x - 1, 55, 12, 11, shade(wall, -45)); P(x, 56, 10, 9, '#bfe3f2'); P(x + 4, 56, 2, 9, shade(wall, -45)); P(x, 60, 10, 1, shade(wall, -45));
      P(x - 1, 66, 12, 2, '#6b4426');
    }
  };

  switch (type) {
    case 'casa':
      casa({ wall: '#efe3c8', roof: roofColor || '#b5523b', chimney: true });
      break;
    case 'padaria':
      casa({ wall: '#f6e7c8', roof: '#b5523b' });
      for (let x = 18; x < 46; x += 4) P(x, 52, 4, 6, (x / 4) % 2 ? '#d64545' : '#ffffff');
      P(18, 58, 28, 1, '#a33');
      P(20, 36, 24, 10, '#6b4426'); P(22, 38, 20, 6, '#f4e1b0'); P(25, 39, 14, 4, '#d08a3c'); P(27, 40, 2, 1, '#a0602a'); P(32, 40, 2, 1, '#a0602a'); P(36, 40, 2, 1, '#a0602a');
      break;
    case 'catequese':
      casa({ wall: '#f4f1e6', roof: '#3f6fb5' });
      P(25, 34, 14, 11, '#ffffff'); P(25, 34, 14, 1, '#2a1e1a'); P(31, 34, 2, 11, '#c9c0a8'); P(26, 37, 4, 1, '#888'); P(34, 37, 4, 1, '#888'); P(26, 40, 4, 1, '#888'); P(34, 40, 4, 1, '#888');
      break;
    case 'acolhida':
      casa({ wall: '#ead7b2', roof: '#5f8a4a', chimney: true });
      P(27, 36, 4, 3, '#d64545'); P(33, 36, 4, 3, '#d64545'); P(26, 38, 12, 4, '#d64545'); P(28, 42, 8, 2, '#d64545'); P(30, 44, 4, 1, '#d64545');
      break;
    case 'capela': {
      P(8, 77, 48, 2, 'rgba(0,0,0,0.25)');
      P(10, 46, 44, 31, '#f7f4ec'); P(10, 73, 44, 4, '#ddd6c7');
      for (let y = 14; y < 48; y++) { const half = Math.min(30, 6 + (y - 14)); P(32 - half, y, half * 2, 1, (y % 5 === 0) ? '#6e2e22' : '#8a3a2b'); }
      P(29, 0, 6, 16, '#e8c14d'); P(24, 4, 16, 5, '#e8c14d'); P(30, 1, 4, 14, '#f8e7a1');
      ellipse(32, 56, 6, 6, '#3a3346');
      ellipse(32, 56, 5, 5, '#3d6fd1'); P(31, 51, 2, 11, '#f2c94c'); P(27, 55, 11, 2, '#f2c94c');
      P(27, 64, 10, 13, '#7a4b2a'); P(28, 63, 8, 1, '#7a4b2a'); P(31, 64, 2, 13, '#5e3a1e');
      P(14, 58, 6, 10, '#d84b4b'); P(44, 58, 6, 10, '#4caf6a'); P(16, 58, 2, 10, '#f2c94c'); P(46, 58, 2, 10, '#f2c94c');
      break;
    }
    case 'torre': {
      P(14, 77, 36, 2, 'rgba(0,0,0,0.25)');
      P(18, 30, 28, 47, '#d8cfbd');
      for (let y = 32; y < 76; y += 6) { P(18, y, 28, 1, '#b8ad96'); for (let x = 18 + ((y / 6) % 2) * 7; x < 46; x += 14) P(x, y - 5, 1, 5, '#b8ad96'); }
      P(16, 12, 32, 20, '#e2dccf'); P(20, 16, 24, 14, '#3a2a22');
      P(28, 17, 8, 3, '#e8c14d'); P(26, 20, 12, 7, '#e8c14d'); P(30, 27, 4, 2, '#a77d1f');
      for (let y = 0; y < 13; y++) { const half = 3 + Math.round(y * 1.4); P(32 - half, y, half * 2, 1, y % 4 === 3 ? '#5e281d' : '#7a3a2b'); }
      P(27, 62, 10, 15, '#7a4b2a'); P(27, 61, 10, 1, '#5e3a1e');
      P(26, 40, 12, 12, '#f5f2ea'); P(31, 42, 2, 5, '#2a1e1a'); P(32, 45, 4, 2, '#2a1e1a');
      break;
    }
    case 'coreto': {
      grama();
      ellipse(32, 66, 28, 10, '#bdb5a6'); ellipse(32, 64, 27, 9, '#e2dccf');
      for (const x of [10, 22, 41, 53]) P(x, 42, 3, 22, '#ffffff');
      for (let y = 26; y < 44; y++) { const half = Math.min(31, 4 + (y - 26) * 2); P(32 - half, y, half * 2, 1, (y % 4 === 0) ? '#2f6b55' : '#3f8a6a'); }
      P(0, 42, 64, 2, '#2f6b55'); P(30, 18, 4, 9, '#e8c14d');
      for (let x = 6; x < 58; x += 4) P(x, 52, 2, 6, '#ffffff'); P(6, 52, 52, 1, '#ffffff');
      break;
    }
    case 'fonte': {
      grama();
      ellipse(32, 62, 27, 13, '#9e9686'); ellipse(32, 60, 26, 12, '#bdb5a6'); ellipse(32, 60, 21, 9, '#4f97c9');
      ellipse(26, 57, 6, 2, '#7fbde4');
      P(29, 40, 6, 20, '#cfc6b4'); P(23, 38, 18, 4, '#bdb5a6'); P(25, 36, 14, 2, '#4f97c9');
      P(31, 30, 2, 6, '#a8d8f0');
      break;
    }
    case 'horta': {
      P(3, 35, 58, 42, '#8a5a32');
      for (let y = 38; y < 74; y += 8) {
        P(5, y, 54, 4, '#6b4426');
        for (let x = 7; x < 57; x += 6) { P(x, y - 2, 3, 3, (x + y) % 12 ? '#3f8a3a' : '#5aa64a'); P(x + 1, y - 3, 1, 1, '#74b85c'); }
      }
      for (let x = 3; x < 61; x += 6) { P(x, 33, 2, 6, '#e8dcc0'); }
      P(3, 34, 58, 1, '#e8dcc0');
      P(51, 18, 2, 20, '#6b4426'); P(45, 24, 14, 2, '#6b4426'); P(49, 14, 6, 6, '#e3c46b'); P(48, 12, 8, 3, '#7a4b2a'); P(48, 26, 8, 8, '#3f7fd6');
      P(10, 30, 4, 5, '#d64545'); P(18, 30, 4, 5, '#e67e22');
      break;
    }
    case 'jardim': {
      grama();
      const cols = ['#f28bb0', '#f6d25a', '#ffffff', '#e85d5d', '#b48cf0'];
      for (const [cx, cy] of [[14, 50], [50, 50], [14, 68], [50, 68]]) {
        ellipse(cx, cy, 10, 6, '#3d7a32');
        for (let i = 0; i < 12; i++) P(cx - 8 + ((i * 5) % 16), cy - 4 + ((i * 3) % 8), 2, 2, cols[(i + cx) % cols.length]);
      }
      P(26, 66, 12, 3, '#a0703f'); P(26, 63, 12, 2, '#7a522b');
      P(28, 54, 8, 4, '#c9c1b0');
      P(30, 40, 4, 3, '#f2d3b5'); P(29, 38, 6, 3, '#3f6fb5'); P(28, 43, 8, 11, '#3f6fb5'); P(30, 43, 4, 11, '#f5f2ea'); P(29, 36, 6, 1, '#f2c94c');
      break;
    }
    case 'biblioteca':
      casa({ wall: '#e8dcc0', roof: '#5a4a8a', windows: 2 });
      P(22, 35, 20, 11, '#3d2614'); for (let x = 23; x < 41; x += 3) P(x, 37, 2, 8, ['#c0392b', '#2e86c1', '#27ae60', '#f1c40f', '#8e44ad', '#e67e22'][(x / 3) % 6 | 0]);
      break;
    case 'saude':
      casa({ wall: '#f7f7f2', roof: '#3a9a8a', windows: 2 });
      P(27, 33, 10, 12, '#ffffff'); P(30, 35, 4, 8, '#3fae5a'); P(28, 37, 8, 4, '#3fae5a');
      break;
    case 'campinho': {
      P(2, 34, 60, 44, '#4f9a44');
      for (let y = 34; y < 78; y += 6) P(2, y, 60, 3, '#58a64c');
      P(4, 36, 56, 1, '#ffffff'); P(4, 75, 56, 1, '#ffffff'); P(4, 36, 1, 40, '#ffffff'); P(59, 36, 1, 40, '#ffffff');
      P(32, 36, 1, 40, '#ffffff');
      for (let a = 0; a < 40; a++) { const ang = a / 40 * Math.PI * 2; P(32 + Math.round(Math.cos(ang) * 7), 56 + Math.round(Math.sin(ang) * 7), 1, 1, '#ffffff'); }
      P(4, 50, 3, 12, '#e8e8e8'); P(57, 50, 3, 12, '#e8e8e8');
      P(20, 60, 3, 3, '#ffffff'); P(21, 60, 1, 1, '#2a1e1a');
      break;
    }
    case 'santuario': {
      P(2, 77, 60, 2, 'rgba(0,0,0,0.25)');
      P(4, 44, 56, 33, '#f2ead8'); P(4, 73, 56, 4, '#d8cfbd');
      for (let y = 20; y < 46; y++) { const half = Math.min(30, 4 + (y - 20) * 1.3); P(32 - half, y, half * 2, 1, y % 4 === 0 ? '#6e2e22' : '#8a3a2b'); }
      for (let y = 0; y < 22; y++) for (let x = -12; x <= 12; x++) if (x * x / 144 + (y - 21) * (y - 21) / 400 <= 1) P(32 + x, y + 2, 1, 1, Math.abs(x) < 3 ? '#f8e7a1' : '#e8c14d');
      P(31, -6, 2, 10, '#e8c14d'); P(28, -3, 8, 2, '#e8c14d');
      for (const x of [10, 22, 40, 52]) { P(x, 50, 3, 22, '#ffffff'); P(x - 1, 49, 5, 2, '#e2dccf'); }
      P(26, 58, 12, 19, '#7a4b2a'); P(27, 56, 10, 2, '#7a4b2a'); P(31, 58, 2, 19, '#5e3a1e');
      ellipse(32, 50, 4, 4, '#3d6fd1'); P(31, 47, 2, 7, '#f2c94c'); P(29, 49, 6, 2, '#f2c94c');
      break;
    }
    case 'poco': {
      grama();
      ellipse(32, 64, 14, 7, '#9e9686'); ellipse(32, 62, 13, 6, '#bdb5a6'); ellipse(32, 61, 9, 4, '#2a3a4a');
      P(17, 34, 3, 28, '#6b4426'); P(44, 34, 3, 28, '#6b4426'); P(19, 40, 26, 2, '#5e3a1e');
      for (let y = 26; y < 36; y++) P(13 + (36 - y) / 2, y, 38 - (36 - y), 1, y % 3 ? '#8a3a2b' : '#6e2e22');
      P(30, 42, 4, 8, '#8a5a32'); P(29, 49, 6, 4, '#7a7a8a');
      break;
    }
  }
  spriteCache.set(key, cv);
  return cv;
}

// Desenha um lote no mundo (coordenadas em pixels do mundo, contexto já escalado)
export function drawLot(ctx, lot, b, locked, roofColor, now) {
  const x = lot.x * TILE, y = lot.y * TILE;
  const P = (px, py, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x + px, y + py, w, h); };
  if (b?.done && b.type === 'roda') return drawRoda(ctx, lot, now);
  if (b?.done && b.type === 'lago') return drawLago(ctx, lot, now);
  if (b?.done) {
    const s32 = VISUAL_NOVO && predio32(b.type, roofColor, b.cor);
    if (s32) { gramaLote32(ctx, x, y); ctx.drawImage(s32, x + 32 - s32.width / 4, y - 32, s32.width / 2, s32.height / 2); objetosLote32(ctx, lot, b.type); } // na escala da igreja: mais largo que o lote
    else ctx.drawImage(buildingSprite(b.type, roofColor), x, y - 32, 64, 80);
    for (const d of b.decor || []) desenharDecoracao(ctx, x, y, d, now);
    return;
  }
  const estadoLote = b ? 'obra' : locked ? 'travado' : 'livre', progLote = b ? b.progress / b.cost : 0;
  if (VISUAL_NOVO && (lote32(ctx, x, y, estadoLote, progLote) || desenharLoteArte(ctx, x, y, estadoLote, progLote, now))) return;
  if (b) { // canteiro de obras
    const prog = Math.min(1, b.progress / b.cost);
    const h = 4 + Math.round(prog * 26);
    P(4, 44 - h, 56, h, '#a85a3c');
    for (let yy = 44 - h; yy < 44; yy += 4) { P(4, yy, 56, 1, '#7f412b'); for (let xx = 4 + ((yy / 4) % 2) * 4; xx < 60; xx += 8) P(xx, yy, 1, 4, '#7f412b'); }
    for (const px of [6, 30, 56]) P(px, 4, 3, 40, '#9c6b3f');
    for (const py of [12, 26]) P(4, py, 56, 2, '#b8814a');
    P(44, 34, 12, 8, '#a85a3c'); P(46, 30, 8, 4, '#a85a3c'); P(44, 34, 12, 1, '#7f412b');
    const bob = Math.sin(now / 400) * 1;
    P(10, 30 + bob, 6, 6, '#f2c94c'); P(9, 31 + bob, 8, 2, '#e0a32e'); // capacete amarelo
    return;
  }
  if (locked) {
    ctx.fillStyle = 'rgba(30,20,10,0.28)'; ctx.fillRect(x, y, lot.w * TILE, lot.h * TILE);
    P(28, 18, 8, 8, '#c9c1b0'); P(29, 13, 6, 2, '#9e9686'); P(29, 13, 1, 6, '#9e9686'); P(34, 13, 1, 6, '#9e9686'); P(31, 20, 2, 3, '#6b6b6b');
    return;
  }
  P(31, 22, 2, 18, '#6b4426');
  P(22, 14, 20, 10, '#c9a46a'); P(22, 14, 20, 1, '#e0c08a'); P(22, 23, 20, 1, '#8f6a3c');
  P(31, 16, 2, 6, '#3fae5a'); P(29, 18, 6, 2, '#3fae5a');
}

// ------------------------------------------------------------------ roda gigante (animada; a rotação é igual para todos)
const RODA = { cx: 32, cy: 4, r: 24 };
const CORES_CABINE = ['#d9534f', '#f0ad4e', '#5bc0de', '#5cb85c', '#9b59b6', '#e67e22', '#3498db', '#e84393'];
// Centro da cabine i (em pixels do mundo), no instante `ms` do relógio do servidor
export function cabineRoda(lot, i, ms) {
  const a = anguloRoda(ms) + (i * Math.PI * 2) / RODA_CABINES;
  return { x: lot.x * TILE + RODA.cx + Math.cos(a) * RODA.r, y: lot.y * TILE + RODA.cy + Math.sin(a) * RODA.r + 6 };
}
export function drawRoda(ctx, lot, ms) {
  const x = lot.x * TILE, y = lot.y * TILE;
  const P = (px, py, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + px), Math.round(y + py), w, h); };
  const { cx, cy, r } = RODA;
  P(2, 30, 60, 16, '#5b9e48'); P(10, 42, 44, 4, '#c9b48a');            // gramado e piso
  P(cx - 17, cy, 3, 42, '#7a5236'); P(cx + 14, cy, 3, 42, '#7a5236');  // pés
  P(cx - 20, 42, 9, 3, '#5e3e26'); P(cx + 11, 42, 9, 3, '#5e3e26');
  const a0 = anguloRoda(ms);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#cfd8df';
  for (let i = 0; i < RODA_CABINES; i++) {
    const a = a0 + (i * Math.PI * 2) / RODA_CABINES;
    ctx.beginPath(); ctx.moveTo(x + cx, y + cy); ctx.lineTo(x + cx + Math.cos(a) * r, y + cy + Math.sin(a) * r); ctx.stroke();
  }
  ctx.strokeStyle = '#eef2f5'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x + cx, y + cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1;
  for (let i = 0; i < 16; i++) { // lampadinhas no aro
    const a = a0 + (i * Math.PI) / 8, on = Math.floor(ms / 300 + i) % 3 !== 0;
    P(cx + Math.cos(a) * r - 1, cy + Math.sin(a) * r - 1, 2, 2, on ? '#ffe680' : '#b8a060');
  }
  P(cx - 3, cy - 3, 6, 6, '#9a4a2a'); P(cx - 1, cy - 1, 2, 2, '#f2c94c');
  for (let i = 0; i < RODA_CABINES; i++) {
    const c = cabineRoda(lot, i, ms), px = c.x - x, py = c.y - y;
    P(px - 1, py - 6, 2, 3, '#555');
    P(px - 5, py - 3, 10, 7, CORES_CABINE[i]); P(px - 4, py - 2, 8, 3, '#d6f0ff'); P(px - 5, py + 4, 10, 1, '#00000055');
  }
}

// ------------------------------------------------------------------ lago da pesca (animado)
export function drawLago(ctx, lot, ms) {
  const x = lot.x * TILE, y = lot.y * TILE;
  const P = (px, py, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + px), Math.round(y + py), w, h); };
  const elipse = (cx, cy, rx, ry, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x + cx, y + cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); };
  P(0, -4, 64, 50, '#5b9e48');
  elipse(32, 20, 31, 19, '#8a6a42');   // margem de terra
  elipse(32, 20, 29, 17, '#3d8fd1');
  elipse(32, 19, 25, 13, '#5aa9e6');
  for (let i = 0; i < 6; i++) { const w = Math.sin(ms / 500 + i) * 2; P(12 + i * 7 + w, 12 + (i % 3) * 6, 4, 1, '#a9dbf8'); }
  // vitórias-régias e juncos
  P(10, 22, 4, 3, '#3f8a3a'); P(11, 22, 1, 1, '#f4a3c0'); P(48, 10, 4, 3, '#3f8a3a'); P(52, 26, 3, 2, '#3f8a3a');
  for (const [px, py] of [[3, 12], [5, 26], [58, 14], [60, 24]]) { P(px, py, 1, 6, '#2f6e2c'); P(px + 2, py + 1, 1, 5, '#3f8a3a'); P(px + 1, py - 1, 1, 2, '#7a4a2a'); }
  // peixe pulando de vez em quando
  const j = ms % 6000;
  if (j < 700) { const k = j / 700, fx = 44 - k * 14, fy = 16 - Math.sin(k * Math.PI) * 9; P(fx, fy, 5, 2, '#f39c12'); P(fx + 5, fy, 1, 2, '#e67e22'); }
  else if (j < 1000) { const k = (j - 700) / 300; P(28 - k * 3, 17, 2 + k * 6, 1, '#d8eefc'); }
  // píer de madeira até a calçada
  for (let py = 24; py < 46; py += 3) P(26, py, 12, 2, '#9b6a42');
  P(26, 24, 1, 22, '#6b432a'); P(37, 24, 1, 22, '#6b432a');
  P(24, 42, 2, 4, '#6b432a'); P(38, 42, 2, 4, '#6b432a');
}

// Decorações compradas para a casa
function desenharDecoracao(ctx, x, y, item, now) {
  const P = (px, py, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x + px, y + py, w, h); };
  if (item === 'cerca') { P(0, 44, 64, 1, '#f5f2ea'); for (let px = 0; px < 64; px += 4) P(px, 41, 2, 6, '#f5f2ea'); }
  if (item === 'flores') {
    const cols = ['#f28bb0', '#f6d25a', '#ffffff', '#e85d5d', '#b48cf0'];
    for (let i = 0; i < 9; i++) { P(4 + i * 6, 41, 3, 2, '#3d7a32'); P(5 + i * 6, 39, 2, 2, cols[i % cols.length]); }
  }
  if (item === 'arvore') {
    P(57, 30, 3, 14, '#6b4426');
    ctx.fillStyle = '#3f8a3a'; ctx.beginPath(); ctx.arc(x + 58, y + 26, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5aa64a'; ctx.beginPath(); ctx.arc(x + 56, y + 24, 3, 0, Math.PI * 2); ctx.fill();
    P(54, 27, 2, 2, '#e85d5d'); P(60, 24, 2, 2, '#e85d5d');
  }
  if (item === 'luzes') {
    const cols = ['#ff5a5a', '#ffd34d', '#5ad1ff', '#7dff7a'];
    for (let i = 0; i < 12; i++) { const on = Math.floor(now / 400 + i) % 4 !== 0; P(3 + i * 5, 16 + (i % 2), 2, 2, on ? cols[i % 4] : '#555'); }
  }
}

// ------------------------------------------------------------------ enfeites dos tempos litúrgicos
// Presépio da praça: completo desde o Advento; no Natal, o Menino; na Epifania, os Reis Magos
export function drawPresepio(ctx, tx, ty, info, now) {
  if (!info) return;
  const x = tx * TILE - 24, y = ty * TILE - 20;
  const P = (px, py, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x + px, y + py, w, h); };
  const n = info.pecas;
  // o estábulo fica montado desde o começo do Advento; as figuras chegam com a novena
  P(4, 10, 56, 26, '#8a5a32'); P(6, 12, 52, 24, '#5e3a1e');
  for (let i = 0; i < 30; i++) P(2 + i * 2, 6 + Math.abs(15 - i) / 3, 2, 6, i % 2 ? '#c9a46a' : '#b08a52');
  P(8, 30, 48, 6, '#c9a46a');
  if (n >= 1) { // lanterna acesa (1ª peça da novena)
    const g = 0.5 + Math.sin(now / 400) * 0.15;
    ctx.fillStyle = `rgba(255,214,120,${g * 0.5})`; ctx.beginPath(); ctx.arc(x + 50, y + 18, 7, 0, Math.PI * 2); ctx.fill();
    P(50, 12, 1, 3, '#3a2416'); P(48, 15, 5, 6, '#3a2416'); P(49, 16, 3, 4, '#ffd34d');
  }
  const pessoa = (px, py, manto, rosto = '#f2d3b5', cabelo = '#4a2e1a') => { P(px, py, 6, 3, cabelo); P(px + 1, py + 1, 4, 3, rosto); P(px, py + 4, 6, 8, manto); };
  if (n >= 2) { P(10, 22, 10, 6, '#7a5a3a'); P(8, 21, 4, 4, '#7a5a3a'); P(9, 22, 1, 1, '#2a1e1a'); P(11, 28, 2, 3, '#5a3a20'); P(17, 28, 2, 3, '#5a3a20'); }        // boi
  if (n >= 3) { P(44, 23, 9, 5, '#9a9a9a'); P(52, 20, 3, 5, '#9a9a9a'); P(53, 18, 1, 3, '#7a7a7a'); P(45, 28, 2, 3, '#6a6a6a'); P(50, 28, 2, 3, '#6a6a6a'); } // burrinho
  if (n >= 4) for (const [ox, oy] of [[-6, 34], [64, 32], [68, 36]]) { P(ox, oy, 7, 4, '#f5f2ea'); P(ox + 6, oy - 1, 3, 3, '#2a1e1a'); }                         // ovelhas
  if (n >= 5) { pessoa(-10, 22, '#8a6a3a'); pessoa(66, 20, '#6b8e4e'); P(-5, 18, 1, 16, '#6b4426'); }                                                          // pastores
  if (n >= 6) { const b = Math.sin(now / 600) * 1.5; P(28, -6 + b, 8, 8, '#ffffff'); P(24, -4 + b, 4, 3, '#f5f2ea'); P(36, -4 + b, 4, 3, '#f5f2ea'); P(30, -8 + b, 4, 2, '#f2c94c'); } // anjo
  if (n >= 7) pessoa(20, 18, '#8a5a32', '#e8b48f', '#3a2a1e');                                                                                                   // José
  if (n >= 8) pessoa(38, 18, '#3f6fb5');                                                                                                                       // Maria
  if (n >= 9) { const g = 0.6 + Math.sin(now / 300) * 0.4; ctx.fillStyle = `rgba(255,240,170,${g})`; ctx.beginPath(); ctx.arc(x + 32, y - 14, 4, 0, Math.PI * 2); ctx.fill(); P(31, -20, 2, 12, '#fff3b0'); P(26, -15, 12, 2, '#fff3b0'); } // estrela
  // manjedoura e o Menino Jesus
  P(27, 28, 10, 4, '#c9a46a'); P(28, 32, 2, 3, '#8a5a32'); P(34, 32, 2, 3, '#8a5a32');
  if (info.menino) { P(29, 26, 6, 3, '#f5f2ea'); P(30, 25, 3, 2, '#f2d3b5'); ctx.fillStyle = 'rgba(255,240,170,0.35)'; ctx.beginPath(); ctx.arc(x + 32, y + 27, 8, 0, Math.PI * 2); ctx.fill(); }
  if (info.reis) [['#b8323c', 72], ['#3f7fd6', 80], ['#3fae5a', 88]].forEach(([c, ox], i) => { pessoa(ox, 22 + i, c, ['#f2d3b5', '#7d4a2a', '#c98e62'][i]); P(ox, 20 + i, 6, 2, '#e8c14d'); });
}

// Coroa do Advento: 3 velas roxas e 1 rosa, acesas conforme a semana
export function drawCoroaAdvento(ctx, tx, ty, velas, now) {
  const x = tx * TILE, y = ty * TILE;
  ctx.fillStyle = '#2f6b2f'; ctx.beginPath(); ctx.ellipse(x + 8, y + 11, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3f8a3a'; ctx.beginPath(); ctx.ellipse(x + 8, y + 10, 6, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c0392b'; [[2, 11], [13, 12], [6, 13]].forEach(([a, b]) => ctx.fillRect(x + a, y + b, 1, 1));
  const pos = [[2, 4], [6, 2], [10, 2], [13, 4]], cores = ['#7d3fb5', '#7d3fb5', '#e79ab8', '#7d3fb5'];
  pos.forEach(([px, py], i) => {
    ctx.fillStyle = cores[i]; ctx.fillRect(x + px, y + py + 2, 2, 6);
    if (i < velas) { const f = Math.sin(now / 90 + i) > 0 ? 0 : 1; ctx.fillStyle = '#ffb030'; ctx.fillRect(x + px, y + py - 1 + f, 2, 3); ctx.fillStyle = '#fff3b0'; ctx.fillRect(x + px, y + py + 1, 1, 1); }
  });
}

// Círio pascal (Tempo Pascal)
export function drawCirio(ctx, tx, ty, now) {
  const x = tx * TILE, y = ty * TILE;
  ctx.fillStyle = '#d4a537'; ctx.fillRect(x + 5, y + 12, 6, 3); ctx.fillRect(x + 7, y + 6, 2, 6);
  ctx.fillStyle = '#fbf8ef'; ctx.fillRect(x + 6, y - 10, 4, 17);
  ctx.fillStyle = '#c0392b'; ctx.fillRect(x + 7, y - 6, 2, 6); ctx.fillRect(x + 6, y - 4, 4, 1);
  const f = Math.sin(now / 80) > 0 ? 0 : 1; ctx.fillStyle = '#ffb030'; ctx.fillRect(x + 7, y - 14 + f, 2, 4); ctx.fillStyle = '#fff3b0'; ctx.fillRect(x + 7, y - 12, 1, 2);
}

// Véu roxo sobre o crucifixo (Quaresma)
export function drawVeuRoxo(ctx, tx, ty) {
  const x = tx * TILE, y = ty * TILE;
  ctx.fillStyle = '#6b3fa0'; ctx.fillRect(x + 4, y + 1, 8, 13); ctx.fillRect(x + 2, y + 3, 12, 5);
  ctx.fillStyle = '#7d4fb8'; ctx.fillRect(x + 5, y + 2, 2, 11);
}

// Coroa de flores em Nossa Senhora (Mês de Maria)
export function drawFloresMaria(ctx, tx, ty, now) {
  const x = tx * TILE, y = ty * TILE, cols = ['#f28bb0', '#ffffff', '#f6d25a', '#e85d5d', '#b48cf0'];
  for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI; ctx.fillStyle = cols[i % cols.length]; ctx.fillRect(x + 8 + Math.cos(a) * 7 - 1, y - 9 + Math.sin(a) * 4 - 1, 2, 2); }
  for (let i = 0; i < 6; i++) { ctx.fillStyle = cols[(i + 2) % cols.length]; ctx.fillRect(x - 6 + i * 5, y + 15, 3, 3); }
}

// Festa do padroeiro: bandeirinhas e barracas
export function drawBandeirinhas(ctx, x0, x1, ty, now) {
  const cols = ['#e85d5d', '#f6d25a', '#3fae5a', '#3f7fd6', '#f28bb0', '#ff9f43'];
  ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 0.6;
  for (let seg = x0; seg < x1; seg += 6) {
    const xa = seg * TILE, xb = (seg + 6) * TILE, yb = ty * TILE;
    ctx.beginPath(); ctx.moveTo(xa, yb); ctx.quadraticCurveTo((xa + xb) / 2, yb + 10, xb, yb); ctx.stroke();
    for (let k = 1; k < 12; k++) {
      const t = k / 12, px = xa + (xb - xa) * t, py = yb + 10 * 2 * t * (1 - t) + 0.5;
      const sw = Math.sin(now / 500 + k + seg) * 0.8;
      ctx.fillStyle = cols[(k + seg) % cols.length];
      ctx.beginPath(); ctx.moveTo(px - 3, py); ctx.lineTo(px + 3, py); ctx.lineTo(px + sw, py + 6); ctx.fill();
    }
  }
}
export function drawBarraca(ctx, tx, ty, cor, rotulo) {
  const x = tx * TILE, y = ty * TILE;
  const P = (px, py, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x + px, y + py, w, h); };
  for (let i = 0; i < 8; i++) P(i * 4, -6, 4, 6, i % 2 ? '#ffffff' : cor);
  P(1, 0, 2, 14, '#7a4b2a'); P(29, 0, 2, 14, '#7a4b2a');
  P(0, 8, 32, 6, '#a0703f'); P(0, 8, 32, 1, '#c09060');
  P(6, 5, 4, 3, rotulo === 'pipoca' ? '#ffffff' : '#e8a040'); P(14, 5, 4, 3, rotulo === 'pipoca' ? '#f6e27a' : '#c0392b'); P(22, 5, 4, 3, '#f5f2ea');
}

// Luzes de Natal numa parede (desenhadas por cima do mapa)
export function drawLuzesNatal(ctx, x0, x1, ty, now) {
  const cols = ['#ff5a5a', '#ffd34d', '#5ad1ff', '#7dff7a'];
  for (let x = x0 * TILE + 2, i = 0; x < x1 * TILE; x += 5, i++) {
    const on = Math.floor(now / 450 + i) % 3 !== 0;
    ctx.fillStyle = on ? cols[i % 4] : '#444';
    ctx.fillRect(x, ty * TILE + 2 + (i % 2), 2, 2);
  }
}

// Árvore de Natal da praça: (tx, ty) é o tile do pé da árvore; bolinhas piscando e estrela no alto
export function drawArvoreNatal(ctx, tx, ty, now) {
  const cx = tx * TILE + 8, base = ty * TILE + 14;
  const P = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(cx + x, base + y, w, h); };
  P(-10, -1, 20, 3, 'rgba(0,0,0,0.25)');              // sombra
  P(-3, -6, 6, 6, '#6b4426'); P(-5, -3, 10, 3, '#a8323c'); P(-5, -3, 10, 1, '#d8505a'); // tronco e vaso
  const camadas = [[-6, 16], [-16, 13], [-25, 10], [-33, 7], [-40, 4]];  // [topo da camada, meia largura]
  camadas.forEach(([y, m], i) => {
    for (let k = 0; k < 10; k++) {
      const w = Math.max(1, Math.round(m * (k + 1) / 10));
      P(-w, y - 10 + k, w * 2, 1, k === 9 ? '#1f5a2c' : '#2f7d3c');
      if (k < 9) P(-w, y - 10 + k, 1, 1, '#1f5a2c');
    }
    P(-Math.round(m * 0.6), y - 5, 2, 1, '#4fa35a');
  });
  const cols = ['#ff5a5a', '#ffd34d', '#5ad1ff', '#ff8ad8', '#ffffff'];
  const bolas = [[-10, -9], [6, -11], [-2, -14], [11, -8], [-7, -19], [5, -21], [-1, -25], [-5, -28], [4, -30], [0, -36], [-12, -7], [8, -17]];
  bolas.forEach(([x, y], i) => P(x, y, 2, 2, Math.floor(now / 500 + i) % 4 === 0 ? '#7a6a50' : cols[i % cols.length]));
  const brilho = Math.floor(now / 400) % 2;
  P(-1, -54, 3, 7, '#ffe066'); P(-3, -52, 7, 3, '#ffe066'); P(0, -51, 1, 1, '#fff7c0');  // estrela
  if (brilho) { P(-4, -55, 1, 1, '#fff7c0'); P(4, -55, 1, 1, '#fff7c0'); P(-4, -46, 1, 1, '#fff7c0'); P(4, -46, 1, 1, '#fff7c0'); }
}
