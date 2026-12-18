// Gera os quadros dos personagens direto do código do jogo (public/js/personagens.js) para a prancha de amostra.
// Uso: node scripts/prancha_personagens.mjs < pedidos.json > quadros.json   (o scripts/personagens.py chama isto e monta a imagem)
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const raiz = new URL('../public/js/', import.meta.url);
const art = readFileSync(new URL('art.js', raiz), 'utf8');
const pal = ['SKINS', 'HAIRS', 'SHIRTS', 'PANTS'].map(n => art.match(new RegExp(`export const ${n} = \\[[^\\]]*\\];`))[0]).join('\n');
const src = readFileSync(new URL('personagens.js', raiz), 'utf8').replace(/^import .*art\.js';$/m, pal);
const arq = join(mkdtempSync(join(tmpdir(), 'personagens-')), 'personagens.mjs');
writeFileSync(arq, src);
const { quadro, PW, PH } = await import(arq);
const pedidos = JSON.parse(readFileSync(0, 'utf8'));
const saida = pedidos.map(([args, dir, q, pose]) => Buffer.from(quadro(args, dir, q, pose).d).toString('base64'));
process.stdout.write(JSON.stringify({ PW, PH, quadros: saida }));
