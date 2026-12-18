// Construções do bairro no estilo das artes de referência (visual Novo).
// Onde a arte tem a peça, usa a peça (casas, prédios, igreja, torre, horta); onde não tem, desenha no mesmo estilo:
// contorno escuro quente, luz vinda de cima à esquerda, telhas, pedra clara, madeira e flores.
// Cada sprite tem 64x80: as 48 linhas de baixo cobrem o lote (4x3 tiles) e o resto sobe sobre a calçada de cima.
import { tilesetPronto, pecaCanvas, recolorir, peca } from './tileset.js';

const OUT = '#2b1c14';
const hash = (x, y, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const GRAMA = ['#43701f', '#527f27', '#64952d', '#77a938'];
const FLORES = ['#e8476a', '#f4c430', '#ffffff', '#ff8aa6', '#a06ad6', '#ff8a3d'];

function kit(ctx) {
  const P = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const elipse = (cx, cy, rx, ry, c, borda = null) => {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
      const d = (x * x) / (rx * rx) + (y * y) / (ry * ry);
      if (d <= 1) P(cx + x, cy + y, 1, 1, borda && d > 0.8 ? borda : c);
    }
  };
  // chão do lote: gramado da arte com um caminho de pedra até a frente
  const gramado = (caminho = true) => {
    for (let y = 33; y < 79; y++) for (let x = 2; x < 62; x++) {
      const v = hash(x >> 2, y >> 2, 3) * 0.6 + hash(x, y, 4) * 0.4;
      P(x, y, 1, 1, GRAMA[Math.min(3, Math.floor(v * 4))]);
    }
    for (let i = 0; i < 14; i++) { const x = 4 + hash(i, 1, 5) * 54, y = 36 + hash(i, 2, 5) * 40; P(x, y, 1, 1, FLORES[i % FLORES.length]); }
    if (caminho) for (let y = 70; y < 79; y++) for (let x = 27; x < 37; x++) P(x, y, 1, 1, (x + (y >> 1)) % 4 === 0 || y % 3 === 0 ? '#98633c' : '#c18c65');
  };
  // uma peça (canvas) encaixada numa caixa, apoiada embaixo e centralizada
  const encaixar = (cv, bx, by, bw, bh) => {
    if (!cv) return null;
    const k = Math.min(bw / cv.width, bh / cv.height), w = Math.round(cv.width * k), h = Math.round(cv.height * k);
    const x = Math.round(bx + (bw - w) / 2), y = Math.round(by + bh - h);
    ctx.imageSmoothingEnabled = k < 0.85; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cv, x, y, w, h);
    ctx.imageSmoothingEnabled = false;
    return { x, y, w, h };
  };
  const sombra = (x, y, w) => { ctx.fillStyle = 'rgba(20,12,6,0.28)'; ctx.beginPath(); ctx.ellipse(x + w / 2, y, w / 2, 3, 0, 0, Math.PI * 2); ctx.fill(); };
  // placa de madeira pendurada com um ícone
  const placa = (cx, y, icone) => {
    P(cx - 9, y, 18, 12, OUT); P(cx - 8, y + 1, 16, 10, '#a8703f'); P(cx - 8, y + 1, 16, 1, '#d29a62'); P(cx - 8, y + 10, 16, 1, '#6e4626');
    P(cx - 6, y - 3, 1, 4, OUT); P(cx + 5, y - 3, 1, 4, OUT);
    icone(cx, y + 6);
  };
  const moita = (x, y, w = 10, flor = null) => {
    P(x, y + 1, w, 5, '#2f6e2b'); P(x + 1, y, w - 2, 2, '#3d8634'); P(x + 1, y + 1, w - 3, 1, '#5cb24e');
    if (flor) for (let i = 1; i < w - 1; i += 3) P(x + i, y + (i % 2) * 2, 1, 1, flor);
  };
  return { P, elipse, gramado, encaixar, sombra, placa, moita };
}

// cor do telhado escolhida -> peça da casa
function casaComTelhado(corTelhado) {
  const n = parseInt((corTelhado || '#b5523b').slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mx < 80) return pecaCanvas('casa_preta');
  if (mn > 200) return pecaCanvas('casa_branca');
  return recolorir('casa_azul', [0.5, 0.75], corTelhado); // telhado azul da arte pintado na cor escolhida
}

// Desenha a construção no canvas 64x80; devolve false se não sabe desenhar (fica o desenho antigo)
export function desenharPredioArte(ctx, type, corTelhado) {
  if (!tilesetPronto()) return false;
  const { P, elipse, gramado, encaixar, sombra, placa, moita } = kit(ctx);
  ctx.imageSmoothingEnabled = false;
  const icone = {
    pao: (cx, cy) => { P(cx - 5, cy - 2, 10, 5, '#d08a3c'); P(cx - 4, cy - 3, 8, 1, '#e8b060'); P(cx - 3, cy - 1, 1, 2, '#a0602a'); P(cx, cy - 1, 1, 2, '#a0602a'); P(cx + 3, cy - 1, 1, 2, '#a0602a'); },
    livro: (cx, cy) => { P(cx - 5, cy - 3, 10, 6, '#f4efe4'); P(cx - 5, cy - 3, 10, 1, '#3f6fb5'); P(cx, cy - 3, 1, 6, '#8a5a32'); P(cx - 4, cy - 1, 3, 1, '#9a8f7a'); P(cx + 2, cy - 1, 3, 1, '#9a8f7a'); },
    coracao: (cx, cy) => { P(cx - 4, cy - 3, 3, 2, '#d64545'); P(cx + 1, cy - 3, 3, 2, '#d64545'); P(cx - 5, cy - 2, 10, 2, '#d64545'); P(cx - 4, cy, 8, 1, '#d64545'); P(cx - 2, cy + 1, 4, 1, '#d64545'); P(cx - 1, cy + 2, 2, 1, '#d64545'); },
    cruzVerde: (cx, cy) => { P(cx - 1, cy - 4, 3, 8, '#3fae5a'); P(cx - 4, cy - 1, 9, 3, '#3fae5a'); },
  };
  const toldo = (x, y, w, c1 = '#c0392b') => { for (let i = 0; i < w; i += 4) { P(x + i, y, 4, 5, (i / 4) % 2 ? '#f4efe4' : c1); P(x + i + 1, y + 5, 2, 1, (i / 4) % 2 ? '#f4efe4' : c1); } P(x, y, w, 1, OUT); };

  switch (type) {
    case 'casa': {
      gramado(); sombra(2, 77, 60);
      encaixar(casaComTelhado(corTelhado), -3, 12, 70, 67);
      return true;
    }
    case 'padaria': {
      gramado(); sombra(2, 77, 60);
      const c = encaixar(pecaCanvas('casa_branca'), -3, 12, 70, 67);
      toldo(c.x + 10, c.y + 34, c.w - 20);
      placa(32, c.y + 2, icone.pao);
      for (let i = 0; i < 3; i++) { P(6 + i * 4, 70, 3, 5, '#8a5a32'); P(6 + i * 4, 69, 3, 1, '#d08a3c'); } // cestos de pão
      return true;
    }
    case 'catequese': {
      gramado(); sombra(2, 77, 60);
      const c = encaixar(recolorir('centro_pastoral', [0, 0.07], '#3f6fb5'), 0, 20, 64, 58);
      placa(32, c.y - 2, icone.livro);
      return true;
    }
    case 'acolhida': {
      gramado(); sombra(2, 77, 60);
      const c = encaixar(recolorir('casa_azul', [0.5, 0.75], '#5f8a4a'), -3, 12, 70, 67);
      placa(32, c.y + 2, icone.coracao);
      moita(2, 70, 10, '#ff8aa6'); moita(52, 70, 10, '#ffffff');
      return true;
    }
    case 'biblioteca': {
      gramado(); sombra(2, 77, 60);
      const c = encaixar(recolorir('salao_paroquial', [0, 0.07], '#6a4a9a'), 0, 22, 64, 56);
      placa(32, c.y - 2, icone.livro);
      return true;
    }
    case 'saude': {
      gramado(); sombra(2, 77, 60);
      const c = encaixar(recolorir('casa_azul', [0.5, 0.75], '#3a9a8a'), -3, 12, 70, 67);
      placa(32, c.y + 2, icone.cruzVerde);
      return true;
    }
    case 'capela': {
      gramado(); sombra(4, 77, 56);
      encaixar(pecaCanvas('igreja'), 2, 18, 60, 61);
      return true;
    }
    case 'santuario': {
      gramado(); sombra(0, 77, 64);
      const c = encaixar(recolorir('igreja', [0, 0.07], '#9a3a2a'), -6, 4, 76, 75);
      // brilho dourado na torre e flores na frente
      ctx.fillStyle = 'rgba(255,214,120,0.18)'; ctx.beginPath(); ctx.arc(c.x + c.w * 0.78, c.y + 10, 12, 0, Math.PI * 2); ctx.fill();
      moita(2, 71, 12, '#f4c430'); moita(50, 71, 12, '#ffffff');
      return true;
    }
    case 'torre': {
      gramado(); sombra(14, 77, 36);
      // corpo de pedra da arte, alongado, com a ponta da torre da igreja em cima
      const topo = pecaCanvas('igreja', [114, 0, 34, 46]);
      const bx = 15, bw = 34, base = 78;
      for (let y = 40; y < base; y++) for (let x = bx; x < bx + bw; x++) {
        const fila = Math.floor(y / 5), lx = (x + (fila % 2) * 5) % 10, ly = y % 5;
        P(x, y, 1, 1, x === bx || x === bx + bw - 1 ? OUT : ly === 4 || lx === 9 ? '#c9a77a' : ly === 0 ? '#f6e2bd' : x < bx + 6 ? '#f2d7a8' : '#e9c995');
      }
      ctx.drawImage(topo, bx, 0);
      P(bx + 12, base - 14, 10, 14, OUT); P(bx + 13, base - 13, 8, 13, '#7a4626'); P(bx + 16, base - 13, 1, 13, '#5a3620'); P(bx + 18, base - 7, 2, 2, '#f0c850');
      P(bx + 13, 52, 8, 10, OUT); P(bx + 14, 53, 6, 8, '#ffe39a'); P(bx + 16, 53, 1, 8, '#5a3620');
      return true;
    }
    case 'horta': {
      gramado(false);
      encaixar(pecaCanvas('horta'), 2, 34, 60, 40);
      for (let x = 2; x < 62; x += 5) { P(x, 33, 2, 8, '#f1e4c6'); P(x, 33, 2, 1, '#fff6e0'); } P(2, 35, 60, 1, '#d9c7a1'); P(2, 38, 60, 1, '#d9c7a1');
      // espantalho
      P(50, 16, 2, 22, '#6e4626'); P(44, 22, 14, 2, '#6e4626'); P(47, 12, 8, 7, '#e8c46b'); P(46, 11, 10, 2, '#7a4626'); P(46, 24, 10, 9, '#3f6fb5'); P(48, 15, 1, 1, OUT); P(52, 15, 1, 1, OUT);
      return true;
    }
    case 'jardim': {
      gramado(false);
      for (let y = 40; y < 78; y++) for (let x = 28; x < 36; x++) P(x, y, 1, 1, (x + (y >> 1)) % 4 === 0 ? '#98633c' : '#c18c65');
      for (const [cx, cy] of [[14, 50], [50, 50], [14, 68], [50, 68]]) {
        elipse(cx, cy, 11, 6, '#2f6e2b', OUT); elipse(cx, cy - 1, 9, 4, '#3d8634');
        for (let i = 0; i < 14; i++) P(cx - 8 + ((i * 5) % 16), cy - 4 + ((i * 3) % 7), 2, 2, FLORES[(i + cx) % FLORES.length]);
      }
      // imagem de Nossa Senhora num pedestal, como na gruta da arte
      const m = pecaCanvas('imagem_maria');
      P(26, 52, 12, 6, OUT); P(27, 52, 10, 5, '#d8c7a4'); P(27, 52, 10, 1, '#f1e4c6');
      if (m) encaixar(m, 24, 22, 16, 31);
      return true;
    }
    case 'fonte': {
      gramado(false);
      for (let y = 44; y < 79; y++) for (let x = 4; x < 60; x++) { const d = ((x - 32) / 28) ** 2 + ((y - 61) / 17) ** 2; if (d <= 1) P(x, y, 1, 1, (x + (y >> 1)) % 4 === 0 || y % 3 === 0 ? '#98633c' : '#c18c65'); }
      elipse(32, 62, 24, 11, '#bba98a', OUT); elipse(32, 61, 21, 9, '#d8c7a4'); elipse(32, 61, 18, 7, '#2c74b8'); elipse(28, 59, 7, 2, '#4b9bd8');
      P(29, 40, 6, 21, OUT); P(30, 40, 4, 21, '#e8dcc0'); P(30, 40, 1, 21, '#fff6e0');
      elipse(32, 40, 10, 3, '#bba98a', OUT); elipse(32, 39, 8, 2, '#4b9bd8');
      P(31, 30, 2, 9, '#b5e2f7'); P(27, 33, 1, 6, '#b5e2f7'); P(36, 33, 1, 6, '#b5e2f7'); P(31, 29, 2, 1, '#ffffff');
      for (const [x, y] of [[20, 58], [42, 63], [33, 66]]) P(x, y, 3, 1, '#b5e2f7');
      return true;
    }
    case 'poco': {
      gramado(false);
      elipse(32, 64, 15, 8, '#8f7b5f', OUT); elipse(32, 63, 13, 6, '#cdbb96');
      for (let a = 0; a < 16; a++) { const x = 32 + Math.cos(a / 16 * Math.PI * 2) * 12, y = 63 + Math.sin(a / 16 * Math.PI * 2) * 5; P(x - 1, y - 1, 3, 2, a % 2 ? '#e8dcc0' : '#bba98a'); }
      elipse(32, 62, 9, 3, '#1a2a3a');
      P(17, 34, 4, 30, OUT); P(18, 35, 2, 29, '#8a5a32'); P(43, 34, 4, 30, OUT); P(44, 35, 2, 29, '#8a5a32');
      for (let y = 24; y < 37; y++) { const w = 44 - (36 - y) * 2; P(32 - w / 2, y, w, 1, y % 4 === 0 ? '#7e3424' : y < 27 ? '#d77a5c' : '#b9543a'); }
      P(10, 36, 44, 2, OUT); P(19, 40, 26, 2, '#5a3620'); P(30, 42, 4, 9, '#8a5a32'); P(29, 50, 6, 4, '#7a7a8a'); P(29, 50, 6, 1, '#a0a0b0');
      moita(4, 70, 10, '#f4c430'); moita(50, 70, 10, '#e8476a');
      return true;
    }
    case 'coreto': {
      gramado(false);
      elipse(32, 66, 29, 10, '#8f7b5f', OUT); elipse(32, 64, 27, 8, '#e8dcc0'); elipse(32, 64, 22, 6, '#d8c7a4');
      for (const x of [8, 20, 43, 55]) { P(x, 40, 3, 25, OUT); P(x + 1, 40, 1, 25, '#fff6e0'); }
      for (let x = 6; x < 59; x += 3) P(x, 54, 1, 8, '#fff6e0'); P(6, 53, 53, 2, '#f1e4c6'); P(6, 55, 53, 1, OUT);
      // telhado de telhas, cônico
      for (let y = 18; y < 42; y++) { const half = Math.min(32, 3 + (y - 18) * 1.4); for (let x = -half; x < half; x++) { const ly = y % 4, lx = (x + 40 + (Math.floor(y / 4) % 2) * 2) % 5; P(32 + x, y, 1, 1, ly === 3 ? '#7e3424' : lx === 0 ? '#9c4630' : x < 0 ? '#d06a4c' : '#b9543a'); } }
      P(0, 41, 64, 2, OUT); P(31, 12, 2, 7, '#f0c850'); P(29, 14, 6, 2, '#f0c850');
      for (let x = 4; x < 60; x += 6) { P(x, 43, 2, 2, ['#e8476a', '#f4c430', '#4b9bd8'][(x / 6) % 3 | 0]); } // bandeirinhas
      return true;
    }
    case 'campinho': {
      for (let y = 33; y < 79; y++) for (let x = 2; x < 62; x++) P(x, y, 1, 1, Math.floor((y - 33) / 5) % 2 ? '#5fa03e' : '#6cb049');
      P(4, 35, 56, 1, '#ffffff'); P(4, 76, 56, 1, '#ffffff'); P(4, 35, 1, 42, '#ffffff'); P(59, 35, 1, 42, '#ffffff'); P(32, 35, 1, 42, '#ffffff');
      for (let a = 0; a < 48; a++) { const ang = a / 48 * Math.PI * 2; P(32 + Math.round(Math.cos(ang) * 7), 56 + Math.round(Math.sin(ang) * 6), 1, 1, '#ffffff'); }
      for (const x of [3, 57]) { P(x, 49, 4, 14, OUT); P(x + 1, 50, 2, 12, '#f4f4f4'); }
      P(22, 59, 4, 4, OUT); P(23, 60, 2, 2, '#ffffff');
      for (let x = 6; x < 58; x += 5) { P(x, 30, 1, 4, '#6e4626'); } P(4, 30, 56, 1, '#8a5a32'); // cerquinha atrás
      return true;
    }
  }
  return false;
}

// Lote vazio, obra e lote travado no mesmo estilo (x, y: canto do lote em pixels do mundo)
export function desenharLoteArte(ctx, x, y, estado, prog, now) {
  if (!tilesetPronto()) return false;
  const P = (px, py, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x + px, y + py, w, h); };
  if (estado === 'obra') {
    const h = 4 + Math.round(Math.min(1, prog) * 28);
    // paredes subindo (tijolinho), andaime de madeira e pilha de tijolos
    for (let yy = 44 - h; yy < 44; yy++) for (let xx = 6; xx < 58; xx++) {
      const fila = Math.floor(yy / 4), lx = (xx + (fila % 2) * 4) % 8, ly = yy % 4;
      P(xx, yy, 1, 1, ly === 3 || lx === 7 ? '#7a3f28' : ly === 0 ? '#c9774f' : '#b8633f');
    }
    P(6, 44 - h, 52, 1, OUT);
    for (const px of [4, 30, 57]) { P(px, 2, 3, 42, OUT); P(px + 1, 2, 1, 42, '#b67c47'); }
    for (const py of [12, 26]) { P(4, py, 56, 3, OUT); P(4, py, 56, 2, '#c48a52'); }
    P(42, 34, 14, 9, OUT); for (let i = 0; i < 3; i++) P(43, 35 + i * 3, 12, 2, '#b8633f');
    const bob = Math.sin(now / 400);
    P(10, 30 + bob, 7, 6, OUT); P(11, 30 + bob, 5, 5, '#f4c430'); P(10, 34 + bob, 7, 1, '#e0a32e');
    return true;
  }
  if (estado === 'travado') {
    ctx.fillStyle = 'rgba(30,18,10,0.35)'; ctx.fillRect(x, y, 64, 48);
    P(26, 16, 12, 11, OUT); P(27, 18, 10, 8, '#c9a46a'); P(27, 18, 10, 1, '#e8c46b'); P(31, 21, 2, 3, OUT);
    P(28, 11, 8, 2, OUT); P(28, 11, 2, 7, OUT); P(34, 11, 2, 7, OUT);
    return true;
  }
  // terreno livre: placa da paróquia com "+"
  P(31, 22, 2, 18, OUT); P(30, 22, 1, 18, '#8a5a32');
  P(20, 12, 24, 13, OUT); P(21, 13, 22, 11, '#a8703f'); P(21, 13, 22, 1, '#d29a62'); P(21, 23, 22, 1, '#6e4626');
  P(31, 15, 2, 7, '#3fae5a'); P(28, 17, 8, 2, '#3fae5a');
  return true;
}
