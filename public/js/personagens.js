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

// cápsula afinando de (ax,ay) raio ra até (bx,by) raio rb; pinta(x, y, h ao longo 0..1, v de -1 (lado da luz) a 1)
function capsula(ax, ay, bx, by, ra, rb, pinta) {
  const ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey, L = Math.sqrt(L2) || 1;
  let nx = L2 ? -ey / L : 1, ny = L2 ? ex / L : 0;
  if (nx < 0 || (nx === 0 && ny < 0)) { nx = -nx; ny = -ny; }
  const R = Math.max(ra, rb) + 1;
  for (let y = Math.floor(Math.min(ay, by) - R); y <= Math.max(ay, by) + R; y++)
    for (let x = Math.floor(Math.min(ax, bx) - R); x <= Math.max(ax, bx) + R; x++) {
      const px = x + 0.5 - ax, py = y + 0.5 - ay;
      const h = L2 ? Math.max(0, Math.min(1, (px * ex + py * ey) / L2)) : 0;
      const qx = px - h * ex, qy = py - h * ey, r = ra + (rb - ra) * h;
      if (qx * qx + qy * qy <= r * r) pinta(x, y, h, (qx * nx + qy * ny) / r);
    }
}

// ---------------------------------------------------------------- um quadro
export function quadro({ pele = 0, cabelo = 0, penteado = 'curto', camisa = 1, roupa = 'camiseta', calca = 0, acc = null, veste = null }, direcao, q, pose) {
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
  const d = direcao === 'direita' ? 1 : direcao === 'esquerda' ? -1 : 0;
  // O corpo é desenhado numa camada própria, em formas arredondadas (cápsulas), e ganha um contorno único em volta
  // da silhueta inteira no fim: assim braço, tronco e perna se juntam sem caixas nem linhas retas por dentro.
  const b = new Tela(PW, PH);
  const ty0 = 31 + oy;
  const ccx = cx + (lado ? d * 0.5 : 0);
  const quadril = ty0 + 15.5, chao = 58.5;
  // meia-largura do tronco por linha: ombro arredondado, peito, cintura um pouco mais fina, quadril
  const T = lado ? [3.6, 4.8, 5.4, 5.6, 5.6, 5.5, 5.3, 5.1, 5, 4.9, 4.9, 4.9, 4.9, 5, 5.1, 5.2, 5.2]
    : [4.2, 5.6, 6.2, 6.4, 6.4, 6.3, 6.1, 5.9, 5.7, 5.5, 5.4, 5.4, 5.4, 5.5, 5.7, 5.9, 6];
  const sombreia = (k, v) => (v < -0.35 ? k.luz : v > 0.45 ? k.som : k.base);
  const membro = (ax, ay, bx, by, ra, rb, cor, op = {}) => capsula(ax, ay, bx, by, ra, rb, (x, y, h, v) => {
    let c = op.longe ? (v < -0.2 ? cor.base : cor.som) : sombreia(cor, v);
    if (op.borda && Math.abs(v) > 0.7 && (op.borda === 2 || Math.sign(v) === op.borda)) c = mistura(cor.esc, CONT, 0.5);
    b.p(x, y, c);
  });
  // tronco/veste: preenche linha a linha; extra(k) alarga, curva arredonda a barra, barra pinta a última linha
  const tronco = (cor, ate, { extra = () => 0, curva = 0, barra = null, xadrez = false } = {}) => {
    for (let y = ty0; y <= ate; y++) {
      const k = y - ty0, hw = T[Math.min(k, 16)] + extra(k);
      for (let x = Math.floor(ccx - hw - 1); x <= ccx + hw + 1; x++) {
        const rel = (x + 0.5 - ccx) / hw;
        if (Math.abs(rel) > 1) continue;
        const fundo = ate - rel * rel * curva;
        if (y > fundo) continue;
        let c = rel < -0.62 ? cor.luz : rel > 0.5 ? cor.som : cor.base;
        if (xadrez) {
          if (((x >> 1) + (y >> 1)) % 2 === 0) c = rel < -0.62 ? cor.base : cor.som;
          if (x % 4 === 0 && y % 4 === 0) c = cor.esc;
        }
        if (k === 1 && rel > -0.6 && rel < 0.1) c = cor.brilho;
        if (barra && y > fundo - 1) c = barra;
        b.p(x, y, c);
      }
    }
  };
  const faixa = (y, extra, cor) => { const hw = T[Math.min(y - ty0, 16)] + extra; for (let x = Math.floor(ccx - hw); x <= ccx + hw; x++) if (Math.abs((x + 0.5 - ccx) / hw) <= 1) b.p(x, y, cor); };

  // ---------------- pernas e sapatos
  const SAP = { esc: tom(SAPATO[0], -20), som: SAPATO[0], base: SAPATO[0], luz: SAPATO[1] };
  const sapato = (fx, fy, longe) => (lado ? membro(fx - d * 0.8, fy, fx + d * 1.6, fy, 1.9, 1.7, SAP, { longe }) : membro(fx - 1, fy, fx + 1, fy, 1.9, 1.9, SAP, { longe }));
  const perna = (hx, fx, fy, longe) => { membro(hx, quadril, fx, fy - 1.5, 2.7, 2.1, CL, { longe }); sapato(fx, fy, longe); };
  if (veste) {
    if (lado) sapato(ccx + d * 0.5, chao); else { sapato(cx - 3, chao); sapato(cx + 3, chao); }
  } else if (sent) {
    if (lado) {
      membro(ccx, quadril, ccx + 5 * d, quadril + 0.5, 2.8, 2.6, CL);
      membro(ccx + 5 * d, quadril + 0.5, ccx + 5 * d, chao - 1.5, 2.4, 2.1, CL); sapato(ccx + 5 * d, chao);
    } else for (const s of [-1, 1]) {
      membro(cx + s * 3, quadril, cx + s * 3, quadril + 2.5, 2.9, 3, CL);
      membro(cx + s * 3, quadril + 2.5, cx + s * 3, chao - 1.5, 2.4, 2.1, CL); sapato(cx + s * 3, chao);
    }
  } else if (lado) {
    const pf = passo * d * 3.5;
    perna(ccx - d * 0.5, ccx - (passo ? pf : d), chao, true);          // perna de trás, mais escura
    perna(ccx - d * 0.5, ccx + (passo ? pf : d * 0.5), chao, false);
  } else {
    const ordem = passo > 0 ? [1, -1] : [-1, 1];                       // a perna que vem para a frente é desenhada por cima
    for (const s of ordem) perna(cx + s * 2.8, cx + s * 2.9, chao + (passo === -s ? 1 : passo === s ? -1.5 : 0), false);
  }

  // ---------------- braços (pele, manga por cima, mão redonda)
  const padre = veste?.tipo === 'padre';
  const corVeste = veste && (veste.tipo === 'padre' || veste.tipo === 'diacono') ? tons(veste.cor) : null;
  const curta = !veste && (roupa === 'camiseta' || roupa === 'vestido');
  const manga = veste ? corVeste || tons('#fbfbf7') : CM;
  const braco = (sx, sy, ex, ey, hx, hy2, op = {}) => {
    membro(sx, sy, ex, ey, 2.0, 1.8, P, op); membro(ex, ey, hx, hy2, 1.8, 1.6, P, op);
    if (curta) membro(sx, sy, sx + (ex - sx) * 0.85, sy + (ey - sy) * 0.85, 2.5, 2.4, manga, op);
    else {
      membro(sx, sy, ex, ey, 2.2, 2.1, manga, op);
      membro(ex, ey, ex + (hx - ex) * 0.85, ey + (hy2 - ey) * 0.85, 2.1, veste ? 2.7 : 2.0, manga, op);
    }
    if (!op.semMao) membro(hx, hy2, hx, hy2 + (op.maoDy ?? 1.2), 1.75, 1.6, P, { longe: op.longe });
  };
  const reto = (sx, sy, hx, hy2, op) => braco(sx, sy, (sx + hx) / 2, (sy + hy2) / 2, hx, hy2, op);
  const ombro = s => [ccx + s * 5.8, ty0 + 3.2];
  const ombroLado = [ccx - d * 0.3, ty0 + 3.4];
  if (lado && passo && !pose) reto(...ombroLado, ccx - passo * d * 3.6, ty0 + 12.8, { longe: true });   // braço do outro lado

  // ---------------- tronco: roupa ou vestes
  if (veste) {
    const alva = tons('#f4f1ea');
    const fimAlva = sent ? 57 : 59;
    const evase = (k, quanto) => (k > 16 ? (k - 16) / (fimAlva - ty0 - 16) * quanto : 0);
    if (veste.tipo === 'coroinha') {
      tronco(tons('#a4232d'), fimAlva, { extra: k => 0.3 + evase(k, 1.8) });
      tronco(tons('#fbfbf7'), ty0 + 15, { extra: k => 0.8 + k * 0.15, curva: 1, barra: hex('#d8d0c0') });
    } else {
      tronco(alva, fimAlva, { extra: k => 0.3 + evase(k, 2.6) });
      if (padre) {
        const fim = Math.min(fimAlva - 4, ty0 + 22);
        tronco(corVeste, fim, { extra: k => 1.3 + (k > 8 ? (k - 8) * 0.22 : 0), curva: 2.5, barra: OURO[1] });
        const bx = lado ? Math.floor(ccx + d * 2) : cx - 1;
        b.r(bx, ty0 + 1, lado ? 1 : 2, fim - ty0 - 2, OURO[2]); b.r(bx, ty0 + 1, 1, fim - ty0 - 2, OURO[3]);
        if (!lado) b.r(cx - 5, ty0 + 6, 10, 2, OURO[2]);
      } else if (veste.tipo === 'diacono') {
        const fim = Math.min(fimAlva - 6, ty0 + 21);
        tronco(corVeste, fim, { extra: () => 1.5 });
        faixa(ty0 + 8, 1.5, OURO[2]); faixa(ty0 + 16, 1.5, OURO[2]);
        if (!lado) for (let i = 0; i < 14; i++) b.r(Math.round(ccx - 5 + i * 0.75), ty0 + 1 + i, 2, 1, tom(corVeste.base, 34));
      } else if (veste.tipo === 'acolito') { faixa(ty0 + 13, 0.3, OURO[1]); faixa(ty0 + 14, 0.3, OURO[0]); }
    }
  } else {
    tronco(CM, ty0 + 16, { xadrez: roupa === 'xadrez' });
    faixa(ty0 + 16, -0.4, CM.som);                                                             // barra da camisa
    if (direcao === 'frente') {
      if (roupa === 'moletom') {
        b.r(cx - 4, ty0, 8, 2, CM.som); b.r(cx - 3, ty0, 6, 1, CM.esc);                         // capuz em volta do pescoço
        b.p(cx - 2, ty0 + 2, BRANCO); b.p(cx - 2, ty0 + 3, BRANCO); b.p(cx + 1, ty0 + 2, BRANCO); b.p(cx + 1, ty0 + 3, BRANCO);
        b.r(cx - 4, ty0 + 10, 8, 4, CM.som); b.r(cx - 4, ty0 + 10, 8, 1, CM.esc);               // bolso canguru
      } else { b.r(cx - 2, ty0, 4, 1, P.som); b.r(cx - 1, ty0 + 1, 2, 1, P.som); }              // gola
    } else if (direcao === 'costas' && roupa === 'moletom') { b.r(cx - 4, ty0, 8, 4, CM.som); b.r(cx - 3, ty0 + 3, 6, 1, CM.esc); }
    else if (lado && roupa === 'moletom') b.r(Math.floor(ccx - d * 3) - 1, ty0, 3, 4, CM.som);
    if (roupa === 'vestido') {
      const fim = sent ? ty0 + 19 : 55, ini = ty0 + 13;
      for (let y = ini; y <= fim; y++) {
        const hw = 6.4 * (lado ? 0.8 : 1) + (y - ini) / (fim - ini) * (lado ? 2.4 : 3.2);
        for (let x = Math.floor(ccx - hw - 1); x <= ccx + hw + 1; x++) {
          const rel = (x + 0.5 - ccx) / hw;
          if (Math.abs(rel) > 1 || y > fim - rel * rel * 1.5) continue;
          let c = rel < -0.6 ? CM.luz : rel > 0.5 ? CM.som : CM.base;
          if (y > ini + 4 && c === CM.base && (x - cx + 30) % 3 === 0) c = CM.som;            // pregas
          b.p(x, y, c);
        }
      }
      faixa(ty0 + 13, -0.2, CM.esc); faixa(ty0 + 14, -0.2, CM.som);                            // cinto
    }
  }
  if (acc === 'terco' && !veste && direcao === 'frente') {
    for (let i = 0; i < 9; i++) { const a = Math.PI * (0.15 + i * 0.085); b.p(cx + Math.cos(a) * 5, ty0 + 1 + Math.sin(a) * 7, i % 3 ? hex('#8a5a32') : hex('#f4efe4')); }
    b.r(cx, ty0 + 9, 1, 4, OURO[2]); b.r(cx - 1, ty0 + 10, 3, 1, OURO[2]);
  }

  // braços por cima do tronco
  if (pose === 'rezando') {
    if (lado) {
      braco(...ombroLado, ccx - d * 0.5, ty0 + 10.5, ccx + d * 4, ty0 + 7.5, { semMao: true, borda: 2 });
      membro(ccx + d * 4, ty0 + 4.8, ccx + d * 4.4, ty0 + 8.2, 1.8, 1.6, P);
    } else for (const s of [-1, 1]) {
      if (direcao === 'costas') reto(...ombro(s), ccx + s * 6.6, ty0 + 10.5, { semMao: true, borda: -s });
      else braco(...ombro(s), ccx + s * 6.4, ty0 + 10.5, ccx + s * 1.6, ty0 + 8.5, { semMao: true, borda: -s });
    }
    if (direcao === 'frente') { membro(cx, ty0 + 4.6, cx, ty0 + 9, 2.1, 1.9, P); b.r(cx - 1, ty0 + 5, 1, 5, P.som); }
  } else if (pose === 'acenando') {
    if (lado) braco(...ombroLado, ccx + d * 3.5, ty0 + 2, ccx + d * 4.5, ty0 - 4, { maoDy: -1.4, borda: 2 });
    else {
      reto(...ombro(-1), ccx - 7.7, ty0 + 13.4, { borda: 1 });
      braco(...ombro(1), ccx + 9, ty0 + 1, ccx + 9.8, ty0 - 4.5, { maoDy: -1.4, borda: -1 });
    }
  } else if (lado) {
    reto(...ombroLado, ccx + (passo ? passo * d * 3.6 : -d * 0.3), ty0 + 13.4 - Math.abs(passo) * 0.6, { borda: 2 });
  } else for (const s of [-1, 1]) {
    const frente = passo === s, tras = passo === -s;                    // braço oposto à perna que avança
    reto(...ombro(s), ccx + s * (frente ? 7.2 : tras ? 7.9 : 7.7), ty0 + (frente ? 14 : tras ? 12.2 : 13.4), { borda: -s });
  }

  b.contorno(CONT);
  const t = new Tela(PW, PH);
  t.sombra(cx, 61, 9, 2, 70);
  t.sobre(b);
  // cabeça
  const hy = 12 + oy;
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
