// Personagens do visual Novo: 32x64 de desenho (1 tile de largura por 2 de altura no mundo), pixel a pixel, em camadas:
// desenhados numa grade de 16x32 (cada ponto vira 2x2): cabeça grande, olhos com brilho, contorno colorido.
// Folha: colunas = parado, passo, passo (outro pé), sentado, rezando, acenando; linhas = direção (0 baixo, 1 esquerda, 2 direita, 3 cima).
import { SKINS, HAIRS, SHIRTS, PANTS } from './art.js';

export const PW = 32, PH = 64;
export const PENTEADOS = ['Curto', 'Longo', 'Coque', 'Careca', 'Cacheado', 'Franja', 'Rabo de cavalo', 'Tranças'];
const CHAVE_PENTEADO = ['curto', 'longo', 'coque', 'careca', 'cacheado', 'franja', 'rabo', 'trancas'];
export const ROUPAS = ['Camiseta', 'Xadrez', 'Moletom', 'Vestido'];
const CHAVE_ROUPA = ['camiseta', 'xadrez', 'moletom', 'vestido'];

const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255, 255]; };
const tom = (c, k) => [Math.max(0, Math.min(255, c[0] + k)), Math.max(0, Math.min(255, c[1] + k)), Math.max(0, Math.min(255, c[2] + k)), c[3] ?? 255];
const mistura = (a, b, k) => a.map((v, i) => Math.round(v * (1 - k) + b[i] * k));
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
  // contorno de 1 px em volta de tudo o que já foi desenhado
  contorno(c) {
    const a = (x, y) => x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[(y * this.w + x) * 4 + 3] > 0;
    const marca = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) marca.push([x, y]);
    for (const [x, y] of marca) this.p(x, y, c);
  }
  sobre(o) { for (let i = 0; i < o.d.length; i += 4) if (o.d[i + 3]) { this.d[i] = o.d[i]; this.d[i + 1] = o.d[i + 1]; this.d[i + 2] = o.d[i + 2]; this.d[i + 3] = 255; } }
  sombra(cx, cy, rx, ry, a) { for (let j = Math.floor(cy - ry); j <= cy + ry; j++) for (let i = Math.floor(cx - rx); i <= cx + rx; i++) if (((i - cx) / rx) ** 2 + ((j - cy) / ry) ** 2 <= 1) this.p(i, j, [20, 12, 6, a]); }
}

// Grade de 16x32: cada ponto vira 2x2 na folha (pixel grosso, cabeça grande, olhos com brilho, contorno colorido)
class Grade {
  constructor(w, h) { this.w = w; this.h = h; this.c = new Array(w * h).fill(null); }
  set(x, y, c) { if (x < 0 || y < 0 || x >= this.w || y >= this.h || !c) return; this.c[y * this.w + x] = c; }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.c[y * this.w + x]; }
  r(x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c); }
  linha(y, x0, x1, c) { for (let i = x0; i <= x1; i++) this.set(i, y, c); }
  espelhar() { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w / 2; x++) { const a = this.get(x, y), b = this.get(this.w - 1 - x, y); this.c[y * this.w + x] = b; this.c[y * this.w + this.w - 1 - x] = a; } }
  // contorno de 1 ponto em volta da silhueta, puxando para a cor escura do vizinho (como nas artes)
  contornar() {
    const marca = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y)) continue;
      const v = this.get(x, y + 1) || this.get(x, y - 1) || this.get(x - 1, y) || this.get(x + 1, y);
      if (v) marca.push([x, y, mistura(v.map((k, i) => (i < 3 ? k * 0.32 : 255)), CONT, 0.45)]);
    }
    for (const [x, y, c] of marca) this.set(x, y, c);
  }
}

const IRIS = ['#5a3a22', '#3a6ea8', '#3f7a3a', '#4a2e1a', '#6a4aa0'].map(hex);
const BOCA = hex('#b4584a');

// ---------------------------------------------------------------- um quadro
export function quadro({ pele = 0, cabelo = 0, penteado = 'curto', camisa = 1, roupa = 'camiseta', calca = 0, acc = null, veste = null }, direcao, q, pose) {
  const P = tons(SKINS[pele] || SKINS[0]);
  const CB = tons(HAIRS[cabelo] || HAIRS[0]);
  const CM = tons(SHIRTS[camisa] || SHIRTS[0]);
  const CL = tons(PANTS[calca] || PANTS[0]);
  const iris = IRIS[(pele * 3 + cabelo) % IRIS.length];
  const espelho = direcao === 'esquerda';
  const dir = espelho ? 'direita' : direcao;          // a esquerda é a direita espelhada
  const lado = dir === 'direita', costas = dir === 'costas', frente = dir === 'frente';
  const g = new Grade(16, 32);
  const passo = pose ? 0 : [0, 1, 0, -1][q];
  const sent = pose === 'sentado';
  const oy = (passo ? 1 : 0) + (sent ? 2 : 0);        // o corpo desce um pouco no passo e sentado
  const H0 = 6 + oy, T0 = 16 + oy, Q = 23 + oy;       // topo do rosto, topo do tronco, quadril
  const padre = veste?.tipo === 'padre';
  const SAP = { esc: hex('#2e1a0e'), som: hex('#4a2c18'), base: hex('#5a3620'), luz: hex('#7a5034') };
  const sombra3 = (cor, x, x0, x1) => (x === x0 ? cor.luz : x === x1 ? cor.som : cor.base);

  // ---------------- pernas e sapatos
  const perna = (x0, yTopo, yFim, cor, longe) => {
    for (let y = yTopo; y <= yFim; y++) for (let x = x0; x < x0 + 3; x++) g.set(x, y, longe ? (x === x0 ? cor.base : cor.som) : sombra3(cor, x, x0, x0 + 2));
  };
  const sapato = (x0, y, larg = 4, longe = false) => { g.linha(y, x0, x0 + larg - 1, longe ? SAP.base : SAP.luz); g.linha(y + 1, x0, x0 + larg - 1, longe ? SAP.som : SAP.base); };
  if (veste) {
    if (lado) sapato(7, 29, 5); else { sapato(3, 29); sapato(9, 29); }
  } else if (sent) {
    if (lado) {
      g.r(6, Q, 6, 2, CL.base); g.linha(Q, 6, 11, CL.luz);
      perna(10, Q + 2, 27, CL); sapato(10, 28, 4);
    } else {
      g.r(4, Q, 8, 3, CL.base); g.linha(Q, 4, 11, CL.luz);
      perna(4, Q + 3, 27, CL); perna(9, Q + 3, 27, CL); sapato(3, 28); sapato(9, 28);
    }
  } else if (lado) {
    g.r(6, Q, 4, 2, CL.base);
    if (passo) {                                       // passada: perna de trás mais escura, a da frente adiante
      for (let y = Q + 2; y <= 28; y++) { const k = (y - Q - 2) / (28 - Q - 2); perna(Math.round(6 - k * 2), y, y, CL, true); }
      sapato(3, 29, 4, true);
      for (let y = Q + 2; y <= 28; y++) { const k = (y - Q - 2) / (28 - Q - 2); perna(Math.round(7 + k * 2), y, y, CL); }
      sapato(9, 29, 4);
    } else { perna(6, Q + 2, 28, CL, true); perna(7, Q + 2, 28, CL); sapato(7, 29, 5); }
  } else {
    g.r(4, Q, 8, 2, CL.base); g.linha(Q, 4, 11, tom(CL.base, -14));   // quadril e cinto
    const ergue = s => (passo === s ? -1 : 0);                        // no passo, uma perna sobe (vai para trás)
    perna(4, Q + 2, 28 + ergue(-1), CL); sapato(3, 29 + ergue(-1));
    perna(9, Q + 2, 28 + ergue(1), CL); sapato(9, 29 + ergue(1));
  }

  // ---------------- braços (desenhados antes do tronco quando ficam atrás)
  const curta = !veste && (roupa === 'camiseta' || roupa === 'vestido');
  const corVeste = veste && (padre || veste.tipo === 'diacono') ? tons(veste.cor) : null;
  const MG = veste ? corVeste || tons('#f4f1ea') : CM;
  // braço de 2 de largura entre y0 e y1, com a mão nas 2 últimas linhas; dx desloca a parte de baixo (balanço)
  const braco = (x0, y0, y1, { dx = 0, longe = false, semMao = false } = {}) => {
    const manga = curta ? y0 + 2 : y1 - 2;
    for (let y = y0; y <= y1; y++) {
      const k = (y - y0) / Math.max(1, y1 - y0), x = x0 + Math.round(dx * k);
      const pele = y > manga, mao = y >= y1 - 1;
      if (mao && semMao) continue;
      const cor = pele || mao ? P : MG;
      g.set(x, y, longe ? cor.som : cor.luz); g.set(x + 1, y, longe ? cor.esc : cor.base);
    }
  };
  if (lado && passo && !pose) braco(7, T0 + 1, T0 + 7, { dx: -passo * 3, longe: true });

  // ---------------- tronco (roupa ou vestes)
  const roupao = (cor, fim, alarga = 2) => {
    for (let y = T0; y <= fim; y++) {
      const k = (y - T0) / Math.max(1, fim - T0), hw = (lado ? 3 : 4) + Math.round(k * alarga);
      const c0 = (lado ? 8 : 8) - hw, c1 = (lado ? 7 : 7) + hw;
      for (let x = c0; x <= c1; x++) g.set(x, y, x === c0 ? cor.luz : x === c1 ? cor.som : cor.base);
    }
  };
  if (veste) {
    if (veste.tipo === 'coroinha') {
      roupao(tons('#a4232d'), 28, 2);
      roupao(tons('#fbfbf7'), T0 + 7, 3);
      for (let x = 2; x <= 13; x += 2) if (g.get(x, T0 + 7)) g.set(x, T0 + 7, hex('#d8d0c0'));   // renda
    } else {
      roupao(tons('#f4f1ea'), 28, 2);
      if (padre) {
        const C = corVeste;
        for (let y = T0; y <= T0 + 10; y++) {
          const corte = y === T0 + 10 ? 2 : y === T0 + 9 ? 1 : 0, c0 = (lado ? 4 : 2) + corte, c1 = (lado ? 11 : 13) - corte;
          for (let x = c0; x <= c1; x++) g.set(x, y, y >= T0 + 9 ? OURO[1] : x === c0 ? C.luz : x === c1 ? C.som : C.base);
        }
        const bx = lado ? 9 : 7;
        g.r(bx, T0, lado ? 1 : 2, 9, OURO[2]); if (!lado) g.linha(T0 + 3, 4, 11, OURO[2]);
      } else if (veste.tipo === 'diacono') {
        const C = corVeste;
        for (let y = T0; y <= T0 + 9; y++) for (let x = lado ? 4 : 3; x <= (lado ? 11 : 12); x++) g.set(x, y, C.base);
        g.linha(T0 + 3, lado ? 4 : 3, lado ? 11 : 12, OURO[2]); g.linha(T0 + 7, lado ? 4 : 3, lado ? 11 : 12, OURO[2]);
        if (frente) for (let i = 0; i < 8; i++) g.set(4 + i, T0 + i, tom(C.base, 40));                // estola
      } else if (veste.tipo === 'acolito') g.linha(T0 + 6, lado ? 5 : 4, lado ? 10 : 11, OURO[1]);
    }
  } else {
    const t0 = lado ? 5 : 4, t1 = lado ? 10 : 11;
    for (let y = T0; y <= Q - 1; y++) for (let x = (y === T0 && !lado ? 3 : t0); x <= (y === T0 && !lado ? 12 : t1); x++) {
      let c = x <= t0 ? CM.luz : x >= t1 ? CM.som : CM.base;
      if (roupa === 'xadrez') { if (((x + y) >> 1) % 2 === 0) c = x >= t1 ? CM.esc : CM.som; if (y % 3 === 0) c = tom(c, -18); }
      g.set(x, y, c);
    }
    if (frente) {
      if (roupa === 'moletom') {
        g.linha(T0, 5, 10, CM.som); g.set(6, T0 + 1, BRANCO); g.set(6, T0 + 2, BRANCO); g.set(9, T0 + 1, BRANCO); g.set(9, T0 + 2, BRANCO);
        g.linha(T0 + 5, 5, 10, CM.som); g.linha(T0 + 6, 5, 10, CM.som);                               // bolso canguru
      } else if (roupa === 'vestido') { g.linha(T0, 6, 9, P.base); g.set(7, T0 + 1, P.som); g.set(8, T0 + 1, P.som); }
      else { g.set(7, T0, P.som); g.set(8, T0, P.som); }                                              // gola
      if (roupa === 'xadrez') for (const y of [T0 + 2, T0 + 4]) g.set(8, y, hex('#f4f1ea'));               // botões
    } else if (costas && roupa === 'moletom') { g.r(5, T0, 6, 2, CM.som); g.linha(T0 + 2, 6, 9, CM.esc); }   // capuz
    if (roupa === 'vestido') {                                                                       // saia rodada com barra clara
      g.linha(T0 + 5, t0, t1, CM.esc);
      for (let y = T0 + 6; y <= 27; y++) {
        const k = (y - T0 - 6) / Math.max(1, 27 - T0 - 6), a = Math.round(k * (lado ? 2 : 3));
        for (let x = t0 - a; x <= t1 + a; x++) g.set(x, y, y >= 26 ? CM.brilho : x === t0 - a ? CM.luz : x === t1 + a ? CM.som : (x + y) % 4 === 0 && y > T0 + 8 ? CM.som : CM.base);
      }
    }
  }
  if (acc === 'terco' && !veste && frente) {
    [[5, T0 + 1], [6, T0 + 2], [7, T0 + 3], [8, T0 + 3], [9, T0 + 2], [10, T0 + 1]].forEach(([x, y], i) => g.set(x, y, i % 2 ? hex('#f4efe4') : hex('#8a5a32')));
    g.set(7, T0 + 4, OURO[2]); g.set(7, T0 + 5, OURO[2]); g.set(6, T0 + 5, OURO[2]); g.set(8, T0 + 5, OURO[2]);
  }

  // ---------------- braços por cima do tronco
  if (pose === 'rezando') {
    if (lado) { braco(7, T0 + 1, T0 + 4, { semMao: true }); g.r(9, T0 + 3, 2, 1, MG.base); g.r(10, T0 + 1, 2, 3, P.base); g.set(10, T0 + 1, P.luz); }
    else if (costas) { braco(2, T0 + 1, T0 + 4, { semMao: true }); braco(12, T0 + 1, T0 + 4, { semMao: true }); }
    else {
      braco(2, T0 + 1, T0 + 3, { semMao: true }); braco(12, T0 + 1, T0 + 3, { semMao: true });
      g.linha(T0 + 4, 3, 6, MG.base); g.linha(T0 + 4, 9, 12, MG.base);
      g.r(7, T0 + 1, 2, 4, P.base); g.set(7, T0 + 1, P.luz); g.set(8, T0 + 4, P.som);               // mãos postas
    }
  } else if (pose === 'acenando') {
    if (lado) { g.r(9, T0 - 6, 2, 6, MG.base); g.set(9, T0 - 6, MG.luz); g.r(9, T0 - 8, 3, 2, P.base); }
    else {
      braco(2, T0 + 1, T0 + 7);
      g.r(12, T0 - 5, 2, 6, MG.base); g.linha(T0 - 5, 12, 13, MG.luz);
      g.r(12, T0 - 8, 3, 3, P.base); g.set(12, T0 - 8, P.luz); g.set(14, T0 - 6, P.som);           // mão aberta
    }
  } else if (lado) braco(7, T0 + 1, T0 + 7, { dx: passo * 3 });
  else {
    const balanco = s => (passo === s ? -1 : passo === -s ? 1 : 0);   // o braço do lado da perna que vai à frente recua
    braco(2, T0 + 1, T0 + 7 + Math.min(0, balanco(-1)));
    braco(12, T0 + 1, T0 + 7 + Math.min(0, balanco(1)));
  }

  // ---------------- cabeça
  const rosto = [];
  // a testa emenda no crânio na mesma largura (sem degrau dos lados, que aparecia como uma fenda na cabeça careca)
  if (lado) { for (let y = H0; y <= H0 + 7; y++) rosto.push([y, 4, 11]); rosto.push([H0 + 8, 5, 10]); }
  else { for (let y = H0; y <= H0 + 7; y++) rosto.push([y, 3, 12]); rosto.push([H0 + 8, 4, 11]); }
  const cranio = lado ? [[H0 - 4, 5, 10], [H0 - 3, 4, 11], [H0 - 2, 4, 11], [H0 - 1, 4, 11]] : [[H0 - 4, 5, 10], [H0 - 3, 4, 11], [H0 - 2, 3, 12], [H0 - 1, 3, 12]];
  if (penteado === 'careca' && !padre) {                            // sem cabelo: cabeça mais baixa e com o topo redondo
    cranio.splice(0, cranio.length, ...(lado ? [[H0 - 3, 6, 10], [H0 - 2, 5, 11], [H0 - 1, 4, 11]] : [[H0 - 3, 5, 10], [H0 - 2, 4, 11], [H0 - 1, 3, 12]]));
  }
  g.r(6, H0 + 9, 4, T0 - H0 - 9, P.som);                                                              // pescoço
  for (const [y, a, b] of [...cranio, ...rosto]) for (let x = a; x <= b; x++) g.set(x, y, x === a ? P.luz : x === b || y === H0 + 8 ? P.som : P.base);
  if (!lado) { g.r(2, H0 + 4, 1, 2, P.som); g.r(13, H0 + 4, 1, 2, P.som); }                        // orelhas
  else { g.set(6, H0 + 3, P.luz); g.set(6, H0 + 4, P.som); g.set(7, H0 + 4, P.base); g.set(6, H0 + 5, P.base); g.set(6, H0 + 6, P.som); }   // orelha de lado
  if (costas && penteado === 'careca') g.set(5, H0 - 2, P.brilho);

  // rosto
  const fechados = pose === 'rezando';
  if (frente) {
    for (const [ex, br] of [[5, 5], [9, 9]]) {
      g.set(ex, H0 + 2, CB.esc); g.set(ex + 1, H0 + 2, CB.esc);                                         // sobrancelhas
      if (fechados) { g.set(ex, H0 + 4, CONT); g.set(ex + 1, H0 + 4, CONT); continue; }
      g.set(ex, H0 + 3, CONT); g.set(ex + 1, H0 + 3, CONT);                                             // cílios
      g.set(br, H0 + 4, BRANCO); g.set(ex + 1, H0 + 4, iris);
      g.set(ex, H0 + 5, tom(iris, -30)); g.set(ex + 1, H0 + 5, tom(iris, -30));
    }
    g.set(4, H0 + 6, mistura(P.base, ROSA, 0.5)); g.set(11, H0 + 6, mistura(P.base, ROSA, 0.5));        // bochechas
    g.set(7, H0 + 6, P.som);                                                                          // nariz
    g.set(7, H0 + 7, BOCA); g.set(8, H0 + 7, BOCA);
  } else if (lado) {
    g.set(10, H0 + 2, CB.esc); g.set(11, H0 + 2, CB.esc);
    if (fechados) { g.set(10, H0 + 4, CONT); g.set(11, H0 + 4, CONT); }
    else { g.set(10, H0 + 3, CONT); g.set(11, H0 + 3, CONT); g.set(10, H0 + 4, BRANCO); g.set(11, H0 + 4, iris); g.set(10, H0 + 5, tom(iris, -30)); g.set(11, H0 + 5, tom(iris, -30)); }
    g.set(12, H0 + 5, P.base); g.set(12, H0 + 6, P.som);                                              // nariz
    g.set(9, H0 + 6, mistura(P.base, ROSA, 0.5));
    g.set(11, H0 + 7, BOCA);
  }

  // ---------------- cabelo
  const fios = new Map();                                     // pontos do cabelo: pintados juntos no fim, com luz e sombra
  const poe = (x, y) => fios.set(x + ',' + y, [x, y]);
  const faixa = (y, a, b) => { for (let x = a; x <= b; x++) poe(x, y); };
  const curto = semFranja => {
    if (costas) { faixa(H0 - 5, 5, 10); faixa(H0 - 4, 4, 11); for (let y = H0 - 3; y <= H0 + 6; y++) faixa(y, 2, 13); faixa(H0 + 7, 3, 12); faixa(H0 + 8, 5, 10); return; }
    if (lado) {
      faixa(H0 - 5, 5, 10); faixa(H0 - 4, 4, 11); faixa(H0 - 3, 3, 12); faixa(H0 - 2, 3, 12); faixa(H0 - 1, 3, 12);
      if (!semFranja) { faixa(H0, 3, 12); poe(11, H0 + 1); poe(12, H0 + 1); }
      // trás da cabeça: desce em curva (sem canto reto onde encontra a testa) e afina na nuca
      faixa(H0, 3, semFranja ? 8 : 12); faixa(H0 + 1, 3, 7); faixa(H0 + 2, 3, 6);
      for (let y = H0 + 3; y <= H0 + 5; y++) faixa(y, 3, 5);
      faixa(H0 + 6, 4, 5);
      return;
    }
    faixa(H0 - 5, 5, 10); faixa(H0 - 4, 3, 12); faixa(H0 - 3, 2, 13); faixa(H0 - 2, 2, 13); faixa(H0 - 1, 2, 13);
    if (semFranja) { faixa(H0, 2, 4); faixa(H0, 11, 13); }
    else { faixa(H0, 2, 13); for (const x of [2, 3, 4, 6, 7, 8, 9, 11, 12, 13]) poe(x, H0 + 1); }
    for (let y = H0 + 1; y <= H0 + 3; y++) { poe(2, y); poe(13, y); }
  };
  const p = padre ? 'padre' : penteado;
  if (p === 'padre') {
    if (costas) { faixa(H0 - 4, 4, 11); for (let y = H0 - 3; y <= H0 + 5; y++) faixa(y, 3, 12); }
    else if (lado) { faixa(H0 - 4, 5, 10); faixa(H0 - 3, 4, 11); faixa(H0 - 2, 3, 8); faixa(H0 - 1, 3, 7); faixa(H0, 3, 6); for (let y = H0 + 1; y <= H0 + 4; y++) faixa(y, 3, 5); faixa(H0 + 5, 4, 5); }
    else { faixa(H0 - 4, 5, 10); faixa(H0 - 3, 3, 12); faixa(H0 - 2, 2, 4); faixa(H0 - 2, 11, 13); for (let y = H0 - 1; y <= H0 + 3; y++) { poe(2, y); poe(13, y); } }
  } else if (p === 'careca') {
    // sem cabelo: o crânio fica à mostra, com um brilho
    if (!costas) { g.set(lado ? 7 : 5, H0 - 2, P.brilho); g.set(lado ? 8 : 6, H0 - 3, P.brilho); }
  } else if (p === 'cacheado') {
    const raio = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
    for (let y = H0 - 7; y <= H0 + 7; y++) for (let x = 0; x < 16; x++) {
      const borda = ((x * 7 + y * 3) % 5) / 10;
      const dentro = lado ? raio(x, y, 7, H0 - 1, 6.6 + borda, 6.2) : raio(x, y, 7.5, H0 - 1, 7.6 + borda, 6.4 + (costas ? 1.5 : 0));
      if (!dentro) continue;
      if (frente && y >= H0 + 1 && x >= 3 && x <= 12) continue;             // o rosto fica livre
      if (frente && y === H0 && x >= 5 && x <= 10 && (x % 2)) continue;     // cachinhos da franja
      if (lado && y >= H0 + 1 && x >= 7) continue;
      poe(x, y);
    }
  } else if (p === 'franja') {
    curto(false);
    if (frente) { faixa(H0 + 1, 3, 12); faixa(H0 + 2, 3, 12); for (const x of [3, 5, 7, 9, 11, 12]) poe(x, H0 + 3); for (let y = H0 + 1; y <= H0 + 6; y++) { poe(2, y); poe(13, y); } }
    else if (lado) { faixa(H0 + 1, 8, 12); faixa(H0 + 2, 9, 12); }
  } else {
    curto(p === 'coque');
    if (p === 'longo') {
      if (frente) for (let y = H0 + 1; y <= H0 + 13 - (y % 2); y++) { poe(1, y); poe(2, y); poe(13, y); poe(14, y); if (y > H0 + 3) { poe(3, y); poe(12, y); } }
      else if (costas) for (let y = H0 + 7; y <= H0 + 14; y++) faixa(y, 3 + (y > H0 + 12 ? 1 : 0), 12 - (y > H0 + 12 ? 1 : 0));
      else for (let y = H0; y <= H0 + 13; y++) faixa(y, 2, 5 + (y < H0 + 6 ? 1 : 0));
    }
    if (p === 'coque') {
      const [bx, by] = lado ? [4, H0 - 7] : [6, H0 - 8];
      faixa(by, bx + 1, bx + 2); faixa(by + 1, bx, bx + 3); faixa(by + 2, bx, bx + 3);
    }
    if (p === 'rabo') {
      if (costas) for (let y = H0 + 2; y <= H0 + 11; y++) { poe(7, y); poe(8, y); if (y < H0 + 9) poe(y % 2 ? 6 : 9, y); }
      else if (lado) for (let y = H0 - 1; y <= H0 + 8; y++) { poe(1, y); poe(2, y); }
      else for (let y = H0 - 2; y <= H0 + 5; y++) poe(14, y);
    }
    if (p === 'trancas') {
      const pos = frente ? [2, 12] : costas ? [3, 11] : [4];
      for (const bx of pos) for (let y = H0 + 2; y <= H0 + 13; y++) { poe(bx, y); poe(bx + 1, y); }
    }
  }
  // pinta: base, luz em cima à esquerda, sombra à direita e na ponta de baixo, brilho em arco, mechas
  const tem = (x, y) => fios.has(x + ',' + y);
  for (const [x, y] of fios.values()) {
    let c = CB.base;
    if (x <= 6 && y <= H0 - 1) c = CB.luz;
    if (x >= (lado ? 10 : 11) || (lado && x <= 4 && y >= H0)) c = CB.som;
    if (!tem(x, y + 1)) c = CB.som;
    if (!costas && ((y === H0 - 4 && x >= 4 && x <= 6) || (y === H0 - 3 && x >= 3 && x <= 4))) c = CB.brilho;
    if (costas && y > H0 - 3 && x % 3 === 0) c = CB.som;
    if (p === 'cacheado' && (x * 3 + y * 5) % 7 === 0) c = CB.luz;
    if (p === 'trancas' && y > H0 + 1 && (y - x) % 3 === 0 && (frente || costas || lado)) c = CB.som;
    g.set(x, y, c);
  }
  if (p === 'rabo') { if (costas) g.linha(H0 + 1, 6, 9, LACO); else if (lado) { g.set(2, H0 - 2, LACO); g.set(3, H0 - 2, LACO); } else g.set(14, H0 - 3, LACO); }
  if (p === 'trancas') for (const bx of frente ? [2, 12] : costas ? [3, 11] : [4]) g.linha(H0 + 14, bx, bx + 1, LACO);
  if (p === 'coque') { const [bx, by] = lado ? [4, H0 - 7] : [6, H0 - 8]; g.linha(by + 3, bx, bx + 3, LACO); }

  // ---------------- acessórios na cabeça
  if (acc === 'bone') {
    const C = tons('#c0392b');
    g.linha(H0 - 5, 5, 10, C.luz); for (let y = H0 - 4; y <= H0 - 1; y++) g.linha(y, lado ? 4 : 3, lado ? 11 : 12, y === H0 - 4 ? C.luz : C.base);
    if (frente) g.linha(H0, 2, 13, C.som); else if (lado) g.linha(H0, 9, 14, C.som);
    if (frente) g.set(7, H0 - 3, BRANCO);
  } else if (acc === 'veu') {
    const V = tons('#f4f1ea');
    for (let y = H0 - 5; y <= H0 + 11; y++) for (let x = 0; x < 16; x++) {
      const topo = y < H0 && x >= (y === H0 - 5 ? 5 : 2) && x <= (y === H0 - 5 ? 10 : 13);
      const lados = y >= H0 && (frente ? x <= 2 || x >= 13 : costas ? x >= 2 && x <= 13 : x >= 2 && x <= 6) && (frente ? x >= 1 && x <= 14 : true);
      if (topo || lados) g.set(x, y, (x + y) % 5 === 0 ? V.som : x <= 3 ? V.luz : V.base);
    }
  } else if (acc === 'chapeu') {
    const C = tons('#d8b060');
    for (let y = H0 - 8; y <= H0 - 4; y++) g.linha(y, 4, 11, y === H0 - 5 ? hex('#b8323c') : y === H0 - 8 ? C.luz : C.base);
    g.linha(H0 - 3, 0, 15, C.base); g.linha(H0 - 3, 0, 4, C.luz); g.linha(H0 - 2, 1, 14, C.som);
  } else if (acc === 'coroa') {
    g.linha(H0 - 5, 4, 11, OURO[1]); g.linha(H0 - 6, 4, 11, OURO[2]);
    for (const x of [4, 7, 8, 11]) g.set(x, H0 - 7, OURO[2]);
    g.set(7, H0 - 6, LACO); g.set(5, H0 - 5, hex('#3a6ea8')); g.set(10, H0 - 5, hex('#3a6ea8'));
  }

  if (espelho) g.espelhar();
  g.contornar();

  // ---------------- folha: sombra no chão e cada ponto em 2x2
  const t = new Tela(PW, PH);
  t.sombra(16, 61, 9, 2.2, 70);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) { const c = g.get(x, y); if (c) t.r(x * 2, y * 2, 2, 2, c); }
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
