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
