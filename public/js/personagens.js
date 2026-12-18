// Personagens do visual Novo: 32x64 de desenho (1 tile de largura por 2 de altura no mundo), pixel a pixel, em camadas:
// corpo, rosto, cabelo, roupa, calça/saia, sapatos e acessório. Mesmo desenho da prancha (scripts/personagens.py).
// Folha: colunas = parado, passo, passo (outro pé), sentado, rezando, acenando; linhas = direção (0 baixo, 1 esquerda, 2 direita, 3 cima).
import { SKINS, HAIRS, SHIRTS, PANTS } from './art.js';

export const PW = 32, PH = 64;
export const PENTEADOS = ['Curto', 'Longo', 'Coque', 'Careca', 'Cacheado', 'Franja', 'Rabo de cavalo', 'Tranças'];
const CHAVE_PENTEADO = ['curto', 'longo', 'coque', 'careca', 'cacheado', 'franja', 'rabo', 'trancas'];
export const ROUPAS = ['Camiseta', 'Xadrez', 'Moletom', 'Vestido'];
const CHAVE_ROUPA = ['camiseta', 'xadrez', 'moletom', 'vestido'];

const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255, 255]; };
const tom = (c, k) => [Math.max(0, Math.min(255, c[0] + k)), Math.max(0, Math.min(255, c[1] + k)), Math.max(0, Math.min(255, c[2] + k)), c[3] ?? 255];
const tons = h => { const b = hex(h); return { esc: tom(b, -48), som: tom(b, -24), base: b, luz: tom(b, 26), brilho: tom(b, 48) }; };
const CONT = hex('#2b1c14');
const OURO = ['#8c6516', '#c8962e', '#e8c14d', '#fff0a8'].map(hex);
const BRANCO = hex('#ffffff');
const ROSA = hex('#f08a8a');
const LACO = hex('#e8476a');
const SAPATO = [hex('#4a2c18'), hex('#6e4626')];

class Tela {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  p(x, y, c) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || !c) return;
    const i = (y * this.w + x) * 4, a = (c[3] ?? 255) / 255, d = this.d;
    if (a >= 1 || d[i + 3] === 0) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a >= 1 ? 255 : Math.round(a * 255); return; }
    d[i] = c[0] * a + d[i] * (1 - a); d[i + 1] = c[1] * a + d[i + 1] * (1 - a); d[i + 2] = c[2] * a + d[i + 2] * (1 - a); d[i + 3] = 255;
  }
  apaga(x, y) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[(y * this.w + x) * 4 + 3] = 0; }
  r(x, y, w, h, c) { for (let j = y | 0; j < (y + h) | 0; j++) for (let i = x | 0; i < (x + w) | 0; i++) this.p(i, j, c); }
  elipse(cx, cy, rx, ry, c, borda) {
    for (let j = Math.floor(cy - ry - 1); j <= cy + ry + 1; j++) for (let i = Math.floor(cx - rx - 1); i <= cx + rx + 1; i++) {
      const v = ((i - cx) / rx) ** 2 + ((j - cy) / ry) ** 2;
      if (v <= 1) this.p(i, j, borda && v > 1 - 2.2 / Math.max(rx, ry) ? borda : c);
    }
  }
  sombra(cx, cy, rx, ry, a) { for (let j = Math.floor(cy - ry); j <= cy + ry; j++) for (let i = Math.floor(cx - rx); i <= cx + rx; i++) if (((i - cx) / rx) ** 2 + ((j - cy) / ry) ** 2 <= 1) this.p(i, j, [20, 12, 6, a]); }
}

// ---------------------------------------------------------------- um quadro
function quadro({ pele = 0, cabelo = 0, penteado = 'curto', camisa = 1, roupa = 'camiseta', calca = 0, acc = null, veste = null }, direcao, q, pose) {
  const t = new Tela(PW, PH);
  const P = tons(SKINS[pele] || SKINS[0]);
  const CB = tons(HAIRS[cabelo] || HAIRS[0]);
  const CM = tons(SHIRTS[camisa] || SHIRTS[0]);
  const CL = tons(PANTS[calca] || PANTS[0]);
  const lado = direcao === 'esquerda' || direcao === 'direita';
  const passo = pose ? 0 : [0, 1, 0, -1][q];
  const bob = !pose && (q === 1 || q === 3) ? 1 : 0;
  const sent = pose === 'sentado';
  const oy = bob + (sent ? 6 : 0);
  const cx = 16;
  t.sombra(cx, 61, 9, 2, 70);

  // pernas
  const perna = (x, y0, comp, cor, dx = 0) => {
    t.r(x - 1, y0, 6, comp + 1, CONT);
    t.r(x, y0, 4, comp, cor.base); t.r(x, y0, 1, comp, cor.luz); t.r(x + 3, y0, 1, comp, cor.som);
    t.r(x - 1 + dx, y0 + comp - 1, 7, 4, CONT);
    t.r(x + dx, y0 + comp, 5, 2, SAPATO[0]); t.r(x + dx, y0 + comp, 5, 1, SAPATO[1]);
  };
  if (!veste && !sent) {
    if (lado) {
      const d = direcao === 'direita' ? 1 : -1;
      perna(cx - 3 - passo * 3 * d, 48 + oy, 10, CL, d);
      perna(cx - 1 + passo * 3 * d, 48 + oy, 10, CL, d);
    } else {
      perna(cx - 6, 48 + oy - (passo > 0 ? 2 : 0), 10, CL);
      perna(cx + 2, 48 + oy - (passo < 0 ? 2 : 0), 10, CL);
    }
  } else if (sent && !veste) {
    for (const x of [cx - 6, cx + 2]) {
      t.r(x - 1, 44 + oy, 6, 6, CONT); t.r(x, 44 + oy, 4, 5, CL.base); t.r(x, 44 + oy, 4, 1, CL.luz);
      t.r(x - 1, 48 + oy, 6, 6, CONT); t.r(x, 48 + oy, 4, 5, CL.som);
      t.r(x - 1, 53 + oy, 7, 3, CONT); t.r(x, 53 + oy, 5, 2, SAPATO[0]);
    }
  }

  // tronco
  const ty0 = 31 + oy;
  const larg = lado ? 12 : 16;
  const x0 = cx - larg / 2;
  if (veste) {
    const alva = tons('#f4f1ea');
    const fim = sent ? 58 : 61;
    for (let y = ty0; y < fim; y++) {
      const hw = Math.floor(larg / 2 + (y - ty0) / (fim - ty0) * 3);
      t.r(cx - hw - 1, y, hw * 2 + 2, 1, CONT); t.r(cx - hw, y, hw * 2, 1, alva.base); t.p(cx - hw, y, alva.luz); t.p(cx + hw - 1, y, alva.som);
    }
    t.r(cx - 6, fim - 2, 12, 2, SAPATO[0]);
    if (veste.tipo === 'padre') {
      const cas = tons(veste.cor);
      for (let y = ty0; y < 54; y++) {
        const hw = Math.floor(larg / 2 + 2 + (y - ty0) / (54 - ty0) * 3);
        t.r(cx - hw - 1, y, hw * 2 + 2, 1, CONT); t.r(cx - hw, y, hw * 2, 1, cas.base);
        t.p(cx - hw, y, cas.luz); t.p(cx - hw + 1, y, cas.luz); t.p(cx + hw - 1, y, cas.som);
        if (y === ty0 + 1 || y === 53) t.r(cx - hw, y, hw * 2, 1, OURO[1]);
      }
      t.r(cx - 1, ty0 + 2, 2, 20, OURO[2]); t.r(cx - 5, ty0 + 6, 10, 2, OURO[2]); t.r(cx - 1, ty0 + 2, 1, 20, OURO[3]);
    } else if (veste.tipo === 'diacono') {
      const dal = tons(veste.cor);
      for (let y = ty0; y < 52; y++) { t.r(x0 - 3, y, larg + 6, 1, CONT); t.r(x0 - 2, y, larg + 4, 1, dal.base); t.p(x0 - 2, y, dal.luz); }
      t.r(x0 - 2, ty0 + 8, larg + 4, 2, OURO[2]); t.r(x0 - 2, ty0 + 16, larg + 4, 2, OURO[2]);
      t.r(cx - 7, ty0, 2, 18, tom(dal.base, 30));
    } else if (veste.tipo === 'coroinha') {
      const bat = tons('#a4232d');
      for (let y = ty0; y < 59; y++) { const hw = Math.floor(larg / 2 + (y - ty0) / (59 - ty0) * 2); t.r(cx - hw - 1, y, hw * 2 + 2, 1, CONT); t.r(cx - hw, y, hw * 2, 1, bat.base); t.p(cx - hw, y, bat.luz); }
      const sob = tons('#fbfbf7');
      for (let y = ty0; y < ty0 + 15; y++) { const hw = Math.floor(larg / 2 + 1 + (y - ty0) / 15 * 3); t.r(cx - hw - 1, y, hw * 2 + 2, 1, CONT); t.r(cx - hw, y, hw * 2, 1, sob.base); t.p(cx + hw - 1, y, sob.som); }
    } else if (veste.tipo === 'acolito') {
      t.r(x0, ty0 + 13, larg, 2, hex('#c8962e'));             // cíngulo dourado na alva
    }
  } else {
    t.r(x0 - 1, ty0, larg + 2, 18, CONT);
    for (let y = ty0 + 1; y < ty0 + 17; y++) for (let x = x0; x < x0 + larg; x++) {
      let cor = CM.base;
      if (roupa === 'xadrez') {
        if (((x >> 1) + (y >> 1)) % 2 === 0) cor = CM.som;
        if (x % 4 === 0 && y % 4 === 0) cor = CM.esc;
      }
      if (x === x0) cor = CM.luz;
      if (x >= x0 + larg - 2) cor = CM.som;
      t.p(x, y, cor);
    }
    t.r(x0 + 1, ty0 + 1, larg - 2, 1, CM.brilho);
    t.apaga(x0 - 1, ty0); t.apaga(x0 + larg, ty0); t.p(x0, ty0, CONT); t.p(x0 + larg - 1, ty0, CONT);
    t.r(x0, ty0 + 12, larg, 1, CM.som);
    if (!lado && direcao !== 'costas') {
      if (roupa === 'moletom') {
        t.r(x0 + 3, ty0 + 11, larg - 6, 4, CM.som); t.r(x0 + 3, ty0 + 11, larg - 6, 1, CM.esc);
        t.r(cx - 4, ty0 + 1, 8, 3, CM.som); t.r(cx - 3, ty0 + 1, 6, 1, CM.esc);
        t.p(cx - 2, ty0 + 5, BRANCO); t.p(cx + 1, ty0 + 5, BRANCO);
      } else { t.r(cx - 3, ty0 + 1, 6, 2, P.base); t.r(cx - 2, ty0 + 3, 4, 1, P.som); }
    }
    if (roupa === 'moletom' && direcao === 'costas') t.r(x0 + 2, ty0, larg - 4, 4, CM.som);
    if (roupa === 'vestido') {
      const fim = (sent ? 54 : 56) + oy - (sent ? 6 : 0);
      for (let y = ty0 + 15; y < fim; y++) {
        const hw = Math.floor(larg / 2 + (y - ty0 - 15) / Math.max(1, fim - ty0 - 15) * 4);
        t.r(cx - hw - 1, y, hw * 2 + 2, 1, CONT); t.r(cx - hw, y, hw * 2, 1, CM.base); t.p(cx - hw, y, CM.luz); t.p(cx + hw - 1, y, CM.som);
        if (y % 4 === 0) { t.p(cx - (hw >> 1), y, CM.som); t.p(cx + (hw >> 1), y, CM.som); }
      }
      t.r(x0, ty0 + 14, larg, 2, CM.esc);
    }
  }
  if (acc === 'terco' && !veste && direcao !== 'costas') {    // terço no peito
    for (let i = 0; i < 9; i++) { const a = Math.PI * (0.15 + i * 0.085); t.p(cx + Math.cos(a) * 5, ty0 + 1 + Math.sin(a) * 7, i % 3 ? hex('#8a5a32') : hex('#f4efe4')); }
    t.r(cx, ty0 + 9, 1, 4, OURO[2]); t.r(cx - 1, ty0 + 10, 3, 1, OURO[2]);
  }

  // braços
  const curta = !veste && (roupa === 'camiseta' || roupa === 'vestido');
  const braco = (x, y0, comp, cm, mao = true) => {
    t.r(x - 1, y0, 5, comp + 1, CONT);
    t.r(x, y0, 3, comp, cm.base); t.r(x, y0, 1, comp, cm.luz);
    if (curta) { t.r(x - 1, y0 + 5, 5, 1, CONT); t.r(x, y0 + 6, 3, comp - 6, P.base); t.r(x, y0 + 6, 1, comp - 6, P.luz); t.r(x + 2, y0 + 6, 1, comp - 6, P.som); }
    if (mao) { t.r(x - 1, y0 + comp - 1, 5, 4, CONT); t.r(x, y0 + comp, 3, 2, P.base); t.p(x, y0 + comp, P.luz); }
  };
  const manga = veste ? (veste.tipo === 'padre' || veste.tipo === 'diacono' ? tons(veste.cor) : tons('#fbfbf7')) : CM;
  if (pose === 'rezando') {
    for (const x of [cx - 7, cx + 4]) braco(x, ty0 + 1, 7, manga, false);
    t.r(cx - 3, ty0 + 6, 6, 7, CONT); t.r(cx - 2, ty0 + 6, 4, 6, P.base); t.r(cx - 2, ty0 + 6, 1, 6, P.luz); t.r(cx, ty0 + 6, 1, 6, P.som);
  } else if (pose === 'acenando') {
    braco(x0 - 3, ty0 + 1, 12, manga);
    t.r(x0 + larg - 1, ty0 - 8, 5, 10, CONT); t.r(x0 + larg, ty0 - 8, 3, 9, manga.base);
    t.r(x0 + larg - 1, ty0 - 13, 6, 6, CONT); t.r(x0 + larg, ty0 - 12, 4, 4, P.base); t.p(x0 + larg, ty0 - 12, P.luz);
  } else if (lado) {
    const d = direcao === 'direita' ? 1 : -1;
    braco(cx - 1 + passo * d * 3, ty0 + 1, 12, manga);
  } else {
    braco(x0 - 3, ty0 + 1 + Math.max(0, passo) * 2, 12 - Math.max(0, passo), manga);
    braco(x0 + larg, ty0 + 1 + Math.max(0, -passo) * 2, 12 - Math.max(0, -passo), manga);
  }

  // cabeça
  const hy = 12 + oy;
  const d = direcao === 'direita' ? 1 : direcao === 'esquerda' ? -1 : 0;
  const hcx = cx + d, RX = 9.0, RY = 9.6;
  const cab = (x, y) => {
    let dx = (x + 0.5 - hcx) / RX; const dy = (y + 0.5 - (hy + RY)) / RY;
    if (dy > 0.35) dx /= (1 - (dy - 0.35) * 0.55);
    return dx * dx + dy * dy;
  };
  t.r(cx - 2, ty0 - 3, 4, 4, CONT); t.r(cx - 1, ty0 - 3, 2, 4, P.som);
  for (let y = hy - 1; y < hy + 21; y++) for (let x = hcx - 11; x < hcx + 11; x++) {
    const v = cab(x, y); if (v > 1) continue;
    const dx = (x + 0.5 - hcx) / RX, dy = (y + 0.5 - (hy + RY)) / RY;
    t.p(x, y, v > 0.84 ? CONT : dx - dy * 0.3 < -0.45 && dy < 0.3 ? P.luz : dx * (d >= 0 ? 1 : -1) > 0.55 || dy > 0.62 ? P.som : P.base);
  }
  if (!lado) for (const ex of [hcx - 10, hcx + 9]) { t.r(ex, hy + 9, 2, 4, CONT); t.r(ex + (ex < hcx ? 1 : 0), hy + 10, 1, 2, P.som); }
  else { const ex = hcx - 2 * d - (d > 0 ? 1 : 0); t.r(ex, hy + 9, 3, 4, CONT); t.r(ex + 1, hy + 10, 1, 2, P.som); }

  // rosto
  const sobr = tom(CB.base, -10);
  if (direcao === 'frente') {
    for (const ex of [hcx - 5, hcx + 3]) {
      if (pose === 'rezando') t.r(ex, hy + 11, 3, 1, CONT);
      else { t.r(ex, hy + 9, 2, 4, CONT); t.p(ex, hy + 9, BRANCO); t.p(ex + 1, hy + 12, hex('#4a3428')); }
      t.r(ex - (ex < hcx ? 1 : 0), hy + 7, 3, 1, sobr);
    }
    t.r(hcx - 8, hy + 14, 3, 1, ROSA); t.r(hcx + 5, hy + 14, 3, 1, ROSA);
    t.r(hcx - 1, hy + 15, 2, 1, tom(P.som, -40));
  } else if (lado) {
    const ex = hcx + 4 * d - (d < 0 ? 1 : 0);
    t.r(ex, hy + 9, 2, 4, CONT); t.p(ex + (d > 0 ? 1 : 0), hy + 9, BRANCO);
    t.r(ex - (d > 0 ? 1 : -1), hy + 7, 3, 1, sobr);
    const nx = hcx + 9 * d - (d < 0 ? 1 : 0); t.p(nx, hy + 11, CONT); t.p(nx - d, hy + 11, P.base);
    t.r(hcx + 5 * d - (d < 0 ? 1 : 0), hy + 14, 2, 1, ROSA);
    t.p(hcx + 7 * d - (d < 0 ? 1 : 0), hy + 15, tom(P.som, -40));
  }

  // cabelo
  const padre = veste?.tipo === 'padre';
  const pinta = (alt, franja) => {
    for (let y = hy - 2; y < hy + 22; y++) for (let x = hcx - 12; x < hcx + 12; x++) {
      const v = cab(x, y); if (v > 1.06) continue;
      const cobre = y < hy + alt || (lado && (x + 0.5 - hcx) * d < -1 && y < hy + 15);
      if (!cobre) continue;
      const dx = (x + 0.5 - hcx) / RX, dy = (y + 0.5 - (hy + RY)) / RY;
      let cor = CB.base;
      if (v > 0.86) cor = CONT;
      else if (dx > -0.75 && dx < -0.05 && dy > -0.85 && dy < -0.55) cor = CB.brilho;
      else if (dx < -0.3 && dy < -0.2) cor = CB.luz;
      else if (dy > -0.15 || dx > 0.55) cor = CB.som;
      if ((x - hcx) % 5 === 0 && cor === CB.base && y > hy + 2) cor = CB.som;
      t.p(x, y, cor);
    }
    if (franja && direcao === 'frente') for (let x = hcx - 7; x < hcx + 7; x++) {
      const ponta = 1 + (((x - hcx + 7) % 4) === 1 ? 1 : 0);
      for (let k = 0; k < ponta; k++) t.p(x, hy + alt + k, k ? CB.som : CB.base);
      if (((x - hcx + 7) % 4) === 1) t.p(x, hy + alt + ponta, CONT);
    }
  };
  const lateral = (fn) => (lado ? [hcx - 9 * d - (d > 0 ? 2 : 0)] : [hcx - 11, hcx + 8]).forEach(fn);
  if (direcao === 'costas' && penteado !== 'careca') {
    const alt = padre ? 13 : 16;
    for (let y = hy - 2; y <= hy + alt; y++) for (let x = hcx - 12; x < hcx + 12; x++) {
      const v = cab(x, y); if (v > 1.06) continue;
      const dx = (x + 0.5 - hcx) / RX, dy = (y + 0.5 - (hy + RY)) / RY;
      let cor = v > 0.86 ? CONT : dx > -0.7 && dx < 0 && dy > -0.85 && dy < -0.55 ? CB.brilho : dx < -0.3 && dy < 0 ? CB.luz : dx > 0.5 || dy > 0.4 ? CB.som : CB.base;
      if ((x - hcx) % 4 === 0 && cor === CB.base) cor = CB.som;
      t.p(x, y, cor);
    }
    t.r(hcx - 8, hy + alt, 16, 1, CONT);
  } else if (padre) pinta(5, false);
  else if (penteado === 'careca') { t.r(hcx - 4, hy + 2, 4, 2, P.brilho); t.p(hcx - 5, hy + 4, P.brilho); }
  else pinta(penteado === 'franja' ? 8 : 6, ['curto', 'franja', 'longo', 'rabo', 'trancas'].includes(penteado));
  if (!padre) {
    if (penteado === 'cacheado') {
      for (let x = hcx - 10; x < hcx + 10; x += 3) { const yy = hy - 2 + (((x / 3) | 0) % 2 ? 0 : 1); t.r(x, yy, 4, 3, CONT); t.r(x + 1, yy + 1, 2, 2, CB.base); t.p(x + 1, yy + 1, CB.luz); }
      if (!lado && direcao !== 'costas') for (const sx of [hcx - 11, hcx + 8]) for (let y = hy + 3; y < hy + 12; y += 3) { t.r(sx, y, 3, 3, CONT); t.p(sx + 1, y + 1, CB.base); }
    }
    if (penteado === 'longo') {
      lateral(x => { t.r(x, hy + 6, 4, 18, CONT); t.r(x + 1, hy + 6, 2, 17, CB.base); t.r(x + 1, hy + 6, 1, 17, CB.luz); });
      if (direcao === 'costas') for (let y = hy + 14; y < hy + 27; y++) {
        const hw = Math.floor(9 - (y - hy - 14) / 13 * 3);
        for (let x = hcx - hw; x < hcx + hw; x++) {
          if (y > hy + 23 && (x - hcx) % 3 === 0) continue;
          t.p(x, y, x === hcx - hw || x === hcx + hw - 1 || y === hy + 26 ? CONT : (x - hcx) % 3 === 1 ? CB.som : CB.base);
        }
      }
    }
    if (penteado === 'rabo') {
      if (direcao !== 'frente') {
        const rx = direcao === 'costas' ? hcx - 2 : hcx - 11 * d - (d > 0 ? 3 : 0);
        t.r(rx, hy + 6, 5, 14, CONT); t.r(rx + 1, hy + 6, 3, 13, CB.base); t.r(rx + 1, hy + 6, 1, 13, CB.luz); t.r(rx, hy + 5, 5, 2, LACO);
      } else t.r(hcx + 6, hy + 2, 3, 3, LACO);
    }
    if (penteado === 'coque') { t.elipse(hcx, hy - 2, 5, 4, CB.base, CONT); t.p(hcx - 2, hy - 4, CB.luz); }
    if (penteado === 'trancas') lateral(x => { for (let y = hy + 9; y < hy + 25; y += 3) { t.r(x, y, 4, 3, CONT); t.r(x + 1, y, 2, 2, CB.base); t.p(x + 1, y, CB.luz); } t.r(x, hy + 25, 4, 2, LACO); });
  }

  // acessórios na cabeça
  if (acc === 'bone') {
    const c = tons('#c0392b');
    for (let y = hy - 2; y < hy + 6; y++) for (let x = hcx - 10; x < hcx + 10; x++) { const v = cab(x, y); if (v <= 1.08) t.p(x, y, v > 0.88 ? CONT : y < hy + 1 ? c.luz : c.base); }
    if (direcao === 'frente') { t.r(hcx - 8, hy + 5, 16, 2, CONT); t.r(hcx - 7, hy + 5, 14, 1, c.som); }
    else if (lado) { t.r(hcx + 4 * d - (d < 0 ? 6 : 0), hy + 5, 7, 2, CONT); t.r(hcx + 4 * d - (d < 0 ? 5 : -1), hy + 5, 5, 1, c.som); }
  } else if (acc === 'veu') {
    const v = tons('#f4f1ea');
    for (let y = hy - 2; y < hy + 24; y++) for (let x = hcx - 12; x < hcx + 12; x++) {
      const k = cab(x, y);
      const lateralV = Math.abs(x + 0.5 - hcx) > 6 && y >= hy + 6 && y < hy + 24 && Math.abs(x + 0.5 - hcx) < 12;
      if ((k <= 1.1 && y < hy + 5) || (lateralV && (direcao !== 'frente' || Math.abs(x + 0.5 - hcx) > 8))) {
        if (direcao === 'frente' && y >= hy + 5 && Math.abs(x + 0.5 - hcx) < 9) continue;
        t.p(x, y, k > 0.9 && y < hy + 5 ? CONT : (x + y) % 4 === 0 ? v.som : v.base);
      }
    }
  } else if (acc === 'chapeu') {
    const c = tons('#d8b060');
    t.elipse(hcx, hy + 4, 13, 3, c.base, CONT);
    for (let y = hy - 4; y < hy + 4; y++) for (let x = hcx - 7; x < hcx + 7; x++) t.p(x, y, y === hy - 4 || x === hcx - 7 || x === hcx + 6 ? CONT : y > hy + 1 ? hex('#b8323c') : c.luz);
  } else if (acc === 'coroa') {
    for (let x = hcx - 7; x < hcx + 7; x++) { t.p(x, hy, CONT); t.p(x, hy + 1, OURO[2]); t.p(x, hy + 2, OURO[1]); }
    for (const px of [hcx - 6, hcx - 1, hcx + 4]) { t.r(px, hy - 4, 3, 4, OURO[2]); t.p(px + 1, hy - 5, OURO[3]); t.p(px + 1, hy - 2, hex('#e8476a')); }
  }
  return t;
}

// ---------------------------------------------------------------- folhas (com cache)
const cache = new Map();
const COLS = [['q', 0], ['q', 1], ['q', 3], ['sentado'], ['rezando'], ['acenando']];
const DIRS = ['frente', 'esquerda', 'direita', 'costas'];
function montar(chave, args) {
  if (cache.has(chave)) return cache.get(chave);
  const cv = document.createElement('canvas');
  cv.width = PW * COLS.length; cv.height = PH * DIRS.length;
  const g = cv.getContext('2d');
  DIRS.forEach((dir, row) => COLS.forEach(([pose, q], col) => {
    const t = quadro(args, dir, q ?? 0, pose === 'q' ? null : pose);
    g.putImageData(new ImageData(t.d, PW, PH), col * PW, row * PH);
  }));
  cache.set(chave, cv);
  return cv;
}

export function folhaPersonagem(av = {}) {
  const args = {
    pele: av.skin || 0, cabelo: av.hair || 0, penteado: CHAVE_PENTEADO[av.style] || 'curto', camisa: av.shirt || 0,
    roupa: CHAVE_ROUPA[av.roupa] || 'camiseta', calca: av.pants || 0, acc: av.acc || null,
  };
  return montar(`p:${JSON.stringify(args)}`, args);
}

// Ministros da missa: tipo padre, diacono, acolito, coroinha; cor litúrgica; variante muda rosto e cabelo
const COR_VESTE = { branco: '#f4efe4', verde: '#3f8a4a', roxo: '#6a3a8a', vermelho: '#b8323c', rosa: '#e08aa8', preto: '#2a2a2a' };
const PESSOAS = [[1, 6], [3, 0], [0, 2], [2, 1], [4, 0], [1, 3]];
export function folhaMinistro(tipo, corLiturgica, variante = 0) {
  const cor = COR_VESTE[String(corLiturgica || '').toLowerCase()] || COR_VESTE.branco;
  const [pele, cabelo] = PESSOAS[(tipo === 'padre' ? 0 : tipo === 'diacono' ? 1 : 2 + variante) % PESSOAS.length];
  const args = { pele, cabelo, penteado: 'curto', veste: { tipo: tipo === 'acolito' ? 'acolito' : tipo, cor } };
  return montar(`m:${tipo}:${cor}:${variante}`, args);
}

// coluna da folha para o estado do personagem
export function colunaQuadro(e, now) {
  if (e.sit && !e.moving) return 3;
  if (e.moving) return [0, 1, 0, 2][Math.floor(now / 120) % 4];
  return 0;
}
