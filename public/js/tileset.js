// Tileset do visual Novo: peças recortadas das artes de referência (scripts/tileset.py gera a folha e o atlas).
// Carrega uma vez; enquanto não carrega, o jogo usa os desenhos feitos por código.

let img = null, atlas = null;
export const tilesetPronto = () => !!(img && atlas);
export const peca = nome => (atlas && atlas[nome]) || null;

export async function carregarTileset() {
  if (tilesetPronto()) return true;
  try {
    const [a, i] = await Promise.all([
      fetch('/img/tileset/tileset.json').then(r => r.json()),
      new Promise((ok, erro) => { const im = new Image(); im.onload = () => ok(im); im.onerror = erro; im.src = '/img/tileset/tileset.png'; }),
    ]);
    atlas = a; img = i;
    return true;
  } catch (e) {
    console.warn('Tileset não carregou; usando os desenhos por código.', e);
    return false;
  }
}

// Desenha uma peça inteira em (dx, dy), opcionalmente em outro tamanho
export function desenharPeca(ctx, nome, dx, dy, dw, dh) {
  const p = peca(nome); if (!p) return false;
  ctx.drawImage(img, p.x, p.y, p.w, p.h, Math.round(dx), Math.round(dy), Math.round(dw ?? p.w), Math.round(dh ?? p.h));
  return true;
}

// Um tile 16x16 de uma textura emendável (as texturas têm 32x32: o tile pega o quarto certo para continuar o desenho)
export function desenharTextura(ctx, nome, tx, ty, ox, oy) {
  const p = peca(nome); if (!p) return false;
  const lado = Math.min(p.w, p.h), qx = p.w > 16 ? ((tx % 2) + 2) % 2 * 16 : 0, qy = p.h > 16 ? ((ty % 2) + 2) % 2 * 16 : 0;
  ctx.drawImage(img, p.x + qx, p.y + qy, 16, 16, ox, oy, 16, 16);
  return lado > 0;
}

// Peça encaixada numa caixa (em pixels): mantém a proporção, centraliza na largura e apoia embaixo
export function encaixarPeca(ctx, nome, bx, by, bw, bh) {
  const p = peca(nome); if (!p) return false;
  const k = Math.min(bw / p.w, bh / p.h);
  const w = p.w * k, h = p.h * k;
  return desenharPeca(ctx, nome, bx + (bw - w) / 2, by + bh - h, w, h);
}

// Peça como canvas próprio (para recortar pedaços ou recolorir), com cache
const cacheCanvas = new Map();
export function pecaCanvas(nome, recorte = null) {
  const chave = nome + (recorte ? ':' + recorte.join(',') : '');
  if (cacheCanvas.has(chave)) return cacheCanvas.get(chave);
  const p = peca(nome); if (!p) return null;
  const [rx, ry, rw, rh] = recorte || [0, 0, p.w, p.h];
  const c = document.createElement('canvas'); c.width = rw; c.height = rh;
  c.getContext('2d').drawImage(img, p.x + rx, p.y + ry, rw, rh, 0, 0, rw, rh);
  cacheCanvas.set(chave, c);
  return c;
}

// Troca a cor de uma faixa de matiz (ex.: o telhado azul de uma casa) por outra cor, mantendo luz e sombra
export function recolorir(nome, faixa, corNova) {
  const chave = `${nome}|${faixa}|${corNova}`;
  if (cacheCanvas.has(chave)) return cacheCanvas.get(chave);
  const base = pecaCanvas(nome); if (!base) return null;
  const c = document.createElement('canvas'); c.width = base.width; c.height = base.height;
  const g = c.getContext('2d'); g.drawImage(base, 0, 0);
  const dados = g.getImageData(0, 0, c.width, c.height), d = dados.data;
  const n = parseInt(corNova.slice(1), 16), [hN, sN] = hsl((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  const [h0, h1] = faixa;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const [h, s, l] = hsl(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255);
    if (s < 0.18 || h < h0 || h > h1 || l > 0.6) continue; // paredes claras ficam como estão
    const [r, gg, b] = rgb(hN, Math.min(1, sN * 0.9 + s * 0.1), l);
    d[i] = r * 255; d[i + 1] = gg * 255; d[i + 2] = b * 255;
  }
  g.putImageData(dados, 0, 0);
  cacheCanvas.set(chave, c);
  return c;
}
function hsl(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function rgb(h, s, l) {
  if (!s) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
}
