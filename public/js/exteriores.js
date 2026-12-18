// Fachadas e telhados da Igreja Matriz, do Salão Paroquial e do Centro de Pastoral (visual "Novo").
// Cada sprite cobre a área da construção no mapa; quem está do lado de fora vê o prédio,
// quem entra vê o interior (o telhado some e o lado de fora escurece; ver main.js).
import { TILE, AREAS } from './map.js';

const cache = new Map();
const shade = (hex, amt) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v + amt))));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
};
const hash = (x, y, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

function pincel(ctx) {
  const P = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  // telhado de telhas: fileiras horizontais desencontradas, mais escuro perto do beiral
  const telhas = (x0, y0, w, h, cor, { claro = 0, escurecer = 30, dentro = () => true } = {}) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!dentro(x, y)) continue;
      const fila = Math.floor(y / 5), lx = (x + (fila % 2) * 4) % 8, ly = y % 5;
      let c = shade(cor, claro - (y / h) * escurecer);
      if (ly === 4) c = shade(c, -45);
      else if (lx === 0) c = shade(c, -26);
      else if (ly === 0) c = shade(c, 24);
      else if (lx === 7) c = shade(c, -10);
      if (hash(x0 + x, y0 + y, 3) > 0.97) c = shade(c, -18);
      const mancha = hash(Math.floor((x0 + x) / 24), Math.floor((y0 + y) / 15), 8); // telhas mais velhas ou mais novas
      if (mancha > 0.8) c = shade(c, -12); else if (mancha < 0.15) c = shade(c, 10);
      P(x0 + x, y0 + y, 1, 1, c);
    }
  };
  // parede de pedra clara em blocos
  const pedra = (x0, y0, w, h, cor = '#e9dcbc') => {
    P(x0, y0, w, h, cor);
    for (let y = 0; y < h; y++) {
      const fila = Math.floor(y / 6), off = (fila % 2) * 8;
      for (let x = 0; x < w; x++) {
        const lx = (x + off) % 16, ly = y % 6;
        if (ly === 5 || lx === 15) P(x0 + x, y0 + y, 1, 1, shade(cor, -38));
        else if (ly === 0) P(x0 + x, y0 + y, 1, 1, shade(cor, 14));
        else if (hash(Math.floor((x + off) / 16), fila, 9) > 0.7) P(x0 + x, y0 + y, 1, 1, shade(cor, -10));
      }
    }
  };
  const reboco = (x0, y0, w, h, cor = '#f0e0bd') => {
    P(x0, y0, w, h, cor);
    for (let i = 0; i < (w * h) / 40; i++) P(x0 + hash(i, x0, 1) * (w - 2), y0 + hash(i, y0, 2) * (h - 1), 2, 1, shade(cor, -12));
  };
  const tijolos = (x0, y0, w, h) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const fila = Math.floor(y / 4), lx = (x + (fila % 2) * 4) % 8, ly = y % 4;
      P(x0 + x, y0 + y, 1, 1, ly === 3 || lx === 7 ? '#7a3f28' : ly === 0 ? '#c9774f' : hash(Math.floor((x + (fila % 2) * 4) / 8), fila, 4) > 0.5 ? '#ad5a3a' : '#b8633f');
    }
  };
  // janela com luz quente lá dentro (arco opcional) e floreira
  const janela = (x, y, w, h, { arco = false, flores = true, vitral = false } = {}) => {
    P(x - 2, y - 2, w + 4, h + 4, '#5a3620');
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (arco) { const r = w / 2, dy = r - j; if (dy > 0 && Math.hypot(i + 0.5 - r, dy) > r) continue; }
      let c = j < h * 0.45 ? '#ffe39a' : '#f2b752';
      if (vitral) c = ['#3f72d6', '#d9474a', '#f3c84a', '#46b06a', '#9b5bd3'][(Math.floor(i / 3) + Math.floor(j / 4) * 2) % 5];
      if (i === Math.floor(w / 2) || (!vitral && j === Math.floor(h * 0.55))) c = '#5a3620';
      P(x + i, y + j, 1, 1, c);
    }
    P(x + 1, y + 1, 2, Math.min(5, h - 2), 'rgba(255,255,255,0.45)');
    P(x - 3, y + h + 2, w + 6, 2, '#d8c7a4'); P(x - 3, y + h + 2, w + 6, 1, '#f1e4c6');
    if (flores) {
      P(x - 2, y + h + 4, w + 4, 4, '#8a5a32'); P(x - 2, y + h + 4, w + 4, 1, '#a8703f');
      for (let i = 0; i < w + 4; i += 2) { P(x - 2 + i, y + h + 1, 2, 3, '#3d8634'); P(x - 2 + i, y + h + 1 + (i % 4 ? 1 : 0), 1, 1, ['#e8476a', '#f4c430', '#ffffff', '#ff8aa6', '#a06ad6'][(i / 2) % 5]); }
    }
  };
  const porta = (x, y, w, h, { arco = true, cor = '#7a4626' } = {}) => {
    const r = w / 2;
    for (let j = -3; j < h; j++) for (let i = -3; i < w + 3; i++) {
      const dy = r - j;
      const fora = arco && dy > 0 && Math.hypot(i + 0.5 - r, dy) > r + 3;
      if (fora) continue;
      const moldura = i < 0 || i >= w || j < 0 || (arco && dy > 0 && Math.hypot(i + 0.5 - r, dy) > r);
      if (moldura) { P(x + i, y + j, 1, 1, '#c9b48f'); continue; }
      let c = cor;
      if (i % 6 === 0) c = shade(cor, -28);
      if (i === Math.floor(w / 2) || i === Math.floor(w / 2) - 1) c = '#3d2414';
      if (j % 14 === 13) c = shade(cor, -36);
      P(x + i, y + j, 1, 1, c);
    }
    P(x + w / 2 - 4, y + h * 0.55, 2, 3, '#f0c850'); P(x + w / 2 + 2, y + h * 0.55, 2, 3, '#f0c850');
  };
  const lampiao = (x, y) => {
    P(x + 1, y - 2, 4, 1, '#1e1e26'); P(x, y - 1, 6, 9, '#2a2a33'); P(x + 1, y, 4, 6, '#ffe39a'); P(x + 1, y, 2, 2, '#fff8dc'); P(x + 2, y + 8, 2, 4, '#2a2a33');
    ctx.fillStyle = 'rgba(255,214,120,0.18)'; ctx.beginPath(); ctx.arc(x + 3, y + 3, 9, 0, Math.PI * 2); ctx.fill();
  };
  const moita = (x, y, w = 14, flor = null) => {
    P(x, y + 2, w, 6, '#2f6e2b'); P(x + 2, y, w - 4, 3, '#2f6e2b'); P(x + 2, y + 1, w - 5, 2, '#4d9a3e'); P(x + 1, y + 3, 3, 2, '#5cb24e');
    if (flor) for (let i = 2; i < w - 1; i += 3) P(x + i, y + 1 + (i % 2) * 3, 2, 2, flor);
  };
  const vaso = (x, y, flor = '#e8476a') => { P(x, y + 6, 8, 6, '#b55d36'); P(x - 1, y + 5, 10, 2, '#d0774a'); moita(x - 2, y - 2, 12, flor); };
  const cruz = (x, y, cor = '#f0c850', t = 2) => { P(x - t / 2, y, t, t * 6, cor); P(x - t * 2, y + t * 1.5, t * 4, t, cor); P(x - t / 2, y, 1, t * 6, shade(cor, 40)); };
  return { P, telhas, pedra, reboco, tijolos, janela, porta, lampiao, moita, vaso, cruz };
}

// -------------------------------------------------------------- Igreja Matriz
function igreja(ctx, W, H, T) {
  const { P, telhas, pedra, janela, porta, lampiao, moita, vaso, cruz } = pincel(ctx);
  const FY = T + H - 6 * TILE;            // topo da fachada
  const roofCor = '#b9543a';
  // telhado da nave (duas águas, cumeeira no meio, do fundo até a fachada)
  telhas(0, T, W / 2, FY - T, roofCor, { claro: 18, escurecer: 26 });
  telhas(W / 2, T, W / 2, FY - T, roofCor, { claro: -22, escurecer: 26 });
  P(W / 2 - 4, T, 8, FY - T, '#8e3b28'); P(W / 2 - 4, T, 3, FY - T, '#c8664a');
  for (let y = T; y < FY; y += 6) P(W / 2 - 4, y, 8, 1, '#6e2c1e');
  P(0, T, 3, FY - T, '#7e3424'); P(W - 3, T, 3, FY - T, '#6a2c1e'); P(0, T, W, 2, '#d77a5c');
  // fachada lateral baixa (naves laterais) e beiral
  pedra(0, FY, W, H + T - FY);
  P(0, FY, W, 5, '#7e3424'); P(0, FY + 5, W, 2, 'rgba(0,0,0,0.25)');
  // frontão central (triângulo que sobe sobre o telhado) com rosácea e cruz
  const cx = W / 2, base = FY + 8, topo = FY - 70, meia = 92;
  for (let y = topo; y < base; y++) {
    const k = (y - topo) / (base - topo), hw = Math.round(meia * k);
    for (let x = -hw; x < hw; x++) {
      const borda = hw - Math.abs(x) <= 3;
      const fila = Math.floor(y / 6), lx = ((x + 400) + (fila % 2) * 8) % 16, ly = (y + 600) % 6;
      P(cx + x, y, 1, 1, borda ? '#c9b48f' : ly === 5 || lx === 15 ? '#c7b48e' : ly === 0 ? '#f6ecd4' : '#ecdfc0');
    }
  }
  for (let y = topo - 3; y < base; y++) { const k = (y - topo + 3) / (base - topo + 3), hw = Math.round((meia + 4) * k); P(cx - hw, y, 3, 1, '#a8533a'); P(cx + hw - 3, y, 3, 1, '#8e3b28'); }
  // rosácea
  const ry = FY - 24;
  for (let y = -14; y <= 14; y++) for (let x = -14; x <= 14; x++) {
    const d = Math.hypot(x, y);
    if (d > 14) continue;
    const ang = Math.atan2(y, x), raio = Math.floor((ang + Math.PI) / (Math.PI / 4));
    P(cx + x, ry + y, 1, 1, d > 12 ? '#8f7b5f' : d < 3 ? '#f3c84a' : ['#3f72d6', '#d9474a', '#f3c84a', '#46b06a', '#9b5bd3', '#58c2d9', '#d9474a', '#3f72d6'][raio % 8]);
  }
  cruz(cx, topo - 20, '#f0c850', 3);
  // pilastras da fachada central
  for (const x of [cx - 86, cx + 80]) { P(x, base - 4, 6, H + T - base + 4, '#d8c7a4'); P(x, base - 4, 2, H + T - base + 4, '#f6ecd4'); }
  // porta principal em arco, alinhada com a porta do mapa
  porta(cx - 22, T + H - 52, 44, 50, { cor: '#7a4626' });
  P(cx - 30, T + H - 3, 60, 3, '#b8a480'); P(cx - 26, T + H - 6, 52, 3, '#d8c7a4');
  // vitrais em arco na fachada
  for (const x of [cx - 66, cx + 50]) janela(x, FY + 22, 16, 40, { arco: true, flores: false, vitral: true });
  for (const x of [26, 72, W - 24]) janela(x, FY + 30, 14, 30, { arco: true, flores: false, vitral: true });
  lampiao(cx - 40, T + H - 44); lampiao(cx + 34, T + H - 44);
  // torre do sino à direita, subindo acima do telhado
  const tx = W - 84, tw = 52, tTop = FY - 150; // torre junto da fachada, subindo um pouco acima do telhado
  P(tx + tw, tTop + 40, 6, T + H - tTop - 40, 'rgba(0,0,0,0.18)');
  pedra(tx, tTop + 40, tw, T + H - tTop - 40, '#e4d6b4');
  P(tx, tTop + 40, 3, T + H - tTop - 40, '#f6ecd4'); P(tx + tw - 3, tTop + 40, 3, T + H - tTop - 40, '#bba98a');
  // abertura do sino
  for (let y = 0; y < 28; y++) for (let x = 0; x < 24; x++) { const r = 12, dy = r - y; if (dy > 0 && Math.hypot(x + 0.5 - r, dy) > r) continue; P(tx + 14 + x, tTop + 52 + y, 1, 1, '#2b1c14'); }
  P(tx + 20, tTop + 60, 12, 12, '#d9a630'); P(tx + 19, tTop + 70, 14, 3, '#b8861e'); P(tx + 22, tTop + 61, 3, 8, '#f6d36a'); P(tx + 25, tTop + 73, 2, 3, '#8a6516');
  P(tx + 10, tTop + 82, 32, 3, '#c9b48f');
  janela(tx + 18, tTop + 110, 16, 26, { arco: true, flores: false, vitral: true });
  // telhado pontudo da torre
  for (let y = 0; y < 40; y++) {
    const hw = Math.round(((y + 4) / 44) * (tw / 2 + 4));
    for (let x = -hw; x < hw; x++) P(tx + tw / 2 + x, tTop + y, 1, 1, shade(roofCor, (x < 0 ? 16 : -22) - (y % 5 === 4 ? 40 : 0)));
  }
  cruz(tx + tw / 2, tTop - 14, '#f0c850', 2);
  // moitas e vasos junto à fachada
  for (const x of [8, 48, 96, W - 150, W - 118]) moita(x, T + H - 10, 16, x % 2 ? '#f4a9cb' : '#ffffff');
  vaso(cx - 52, T + H - 14, '#e8476a'); vaso(cx + 44, T + H - 14, '#f4c430');
}

// -------------------------------------------------------------- telhado de quatro águas (Salão e Pastoral)
function telhadoQuatroAguas(P, telhas, x0, y0, w, h, cor) {
  const cume = 18; // a água de trás aparece só como uma faixa
  telhas(x0, y0, w, cume, cor, { claro: -30, escurecer: 0 });
  telhas(x0, y0 + cume, w, h - cume, cor, { claro: 16, escurecer: 34 });
  // águas laterais (triângulos mais escuros)
  for (let y = 0; y < h; y++) { const k = Math.round(Math.min(y * 0.55, 34)); for (let x = 0; x < k; x++) { P(x0 + x, y0 + y, 1, 1, 'rgba(60,20,10,0.22)'); P(x0 + w - 1 - x, y0 + y, 1, 1, 'rgba(40,10,5,0.32)'); } }
  P(x0 + 6, y0 + cume - 2, w - 12, 3, shade(cor, -60)); P(x0 + 6, y0 + cume - 2, w - 12, 1, shade(cor, 30));
  P(x0, y0 + h - 4, w, 4, shade(cor, -70)); P(x0, y0 + h, w, 3, 'rgba(0,0,0,0.28)');
}

// -------------------------------------------------------------- Salão Paroquial
function salao(ctx, W, H, T) {
  const { P, telhas, reboco, tijolos, janela, porta, lampiao, moita, vaso } = pincel(ctx);
  const FY = T + H - 5 * TILE;
  telhadoQuatroAguas(P, telhas, 0, T, W, FY - T, '#b9543a');
  // chaminé
  P(W - 50, T + 4, 12, 22, '#9c5a3c'); P(W - 52, T + 2, 16, 4, '#5a3620');
  // fachada: reboco em cima, tijolinho embaixo
  reboco(0, FY, W, H + T - FY);
  tijolos(0, T + H - 26, W, 26);
  P(0, FY, W, 2, 'rgba(0,0,0,0.3)');
  // janelões com luz quente
  for (const x of [12, 52, W - 82, W - 42]) janela(x, FY + 12, 28, 26, { flores: true });
  // porta dupla e placa com o coração
  porta(W / 2 - 16, T + H - 44, 32, 42, { arco: false, cor: '#7a4626' });
  P(W / 2 - 42, FY + 4, 84, 16, '#5a3620'); P(W / 2 - 40, FY + 6, 80, 12, '#f1e4c6');
  ctx.fillStyle = '#5a3620'; ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('SALÃO PAROQUIAL', W / 2, FY + 12.5);
  lampiao(W / 2 - 28, T + H - 40); lampiao(W / 2 + 22, T + H - 40);
  P(W / 2 - 22, T + H - 3, 44, 3, '#b8a480');
  moita(2, T + H - 10, 16, '#ffffff'); moita(W - 18, T + H - 10, 16, '#f4a9cb');
  vaso(W / 2 - 44, T + H - 14, '#f4c430'); vaso(W / 2 + 36, T + H - 14, '#e8476a');
}

// -------------------------------------------------------------- Centro de Pastoral
function pastoral(ctx, W, H, T, portaX) {
  const { P, telhas, reboco, pedra, janela, porta, lampiao, moita, vaso, cruz } = pincel(ctx);
  const FY = T + H - 5 * TILE;
  telhadoQuatroAguas(P, telhas, 0, T, W, FY - T, '#b9543a');
  reboco(0, FY, W, H + T - FY, '#f3e6c6');
  pedra(0, T + H - 12, W, 12, '#cdbb96');
  P(0, FY, W, 2, 'rgba(0,0,0,0.3)');
  // pequeno frontão sobre a porta, com a cruz
  const cx = portaX + 16;
  for (let y = 0; y < 30; y++) { const hw = Math.round(6 + y * 1.25); for (let x = -hw; x < hw; x++) P(cx + x, FY - 26 + y, 1, 1, hw - Math.abs(x) <= 2 ? '#8e3b28' : '#f3e6c6'); }
  cruz(cx, FY - 18, '#7a4626', 2);
  for (const x of [14, 54, W - 84, W - 44]) janela(x, FY + 14, 24, 24, { flores: true });
  porta(portaX, T + H - 46, 32, 44, { arco: true, cor: '#6e4024' });
  lampiao(portaX - 12, T + H - 40); lampiao(portaX + 38, T + H - 40);
  P(portaX - 6, T + H - 3, 44, 3, '#b8a480');
  // hera subindo nas pontas
  for (const x0 of [0, W - 8]) for (let y = FY + 4; y < T + H - 6; y++) if (hash(x0, y, 5) > 0.35) P(x0 + hash(y, x0, 6) * 7, y, 2, 2, hash(y, 1, 7) > 0.5 ? '#3d8634' : '#2f6e2b');
  moita(10, T + H - 10, 16, '#a06ad6'); moita(W - 26, T + H - 10, 16, '#ffffff');
  vaso(portaX - 26, T + H - 14, '#e8476a'); vaso(portaX + 50, T + H - 14, '#f4c430');
}

// Sprite pronto: { cv, x, y } em pixels do mapa (o sprite pode subir acima da área: torre, frontão)
export function exterior(id) {
  if (cache.has(id)) return cache.get(id);
  const a = AREAS[id];
  const W = a.w * TILE, H = a.h * TILE;
  const T = 0;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H + T;
  const ctx = cv.getContext('2d');
  if (id === 'igreja') igreja(ctx, W, H, T);
  else if (id === 'salao') salao(ctx, W, H, T);
  else pastoral(ctx, W, H, T, (49 - a.x) * TILE);
  const s = { cv, x: a.x * TILE, y: a.y * TILE - T };
  cache.set(id, s);
  return s;
}
export const PREDIOS = ['igreja', 'salao', 'pastoral'];
