// Interiores das construções do bairro (compartilhado cliente/servidor)
// Cada construção fechada tem uma "cena" própria: int:<lote>. A porta (E) fica embaixo; pisar nela leva de volta à cidade.

// Legenda dos interiores
//  W parede de tijolo  w parede de pedra  G janela  J lousa  i placa (informações da construção)
//  h madeira  q piso claro  f piso xadrez  m mármore  e degrau  c tapete vermelho  r tapete
//  T mesa  o cadeira  s sofá  b estante  P planta  K balcão  O forno/fogão  Y cama
//  p banco de igreja  A altar  S sacrário  k castiçal  E porta (saída)
const SOLIDOS = new Set('WwGJiTsbPKOYpASkX'.split(''));
const ASSENTOS = new Set(['o', 's', 'p']);

const PLANTAS = {
  // a casa nasce vazia: os móveis são comprados com tijolos (MOVEIS_CASA)
  casa: [
    'WWWGWWWWWWWWGWWW',
    'WhhhhhhhhhhhhhhW',
    'WhhhhhhhhhhhhhhW',
    'WhhhhhhhhhhhhhhW',
    'WhhhhhhhhhhhhhhW',
    'WhhhhhhhhhhhhhhW',
    'WhhhhhhhhhhhhhhW',
    'WhhhhhhhhhhhhhhW',
    'WhhhhhhhhhhhhhhW',
    'WhhhhhhhhhhhhhiW',
    'WWWWWWWEWWWWWWWW',
  ],
  padaria: [
    'WWWGWWWWGWWW',
    'WOOhhKKKKhbW',  // OO: fornos da padaria
    'WhhhhhhhhhhW',
    'WhhhhhhhhhhW',
    'WhToohhhTohW',
    'WhhhhhhhhhhW',
    'WPhhhhhhhhiW',
    'WWWWWEWWWWWW',
  ],
  catequese: [
    'WWWJJJJJWWWW',
    'WPhhhhhhhhbW',
    'WhToToToThhW',
    'WhhhhhhhhhhW',
    'WhToToToThhW',
    'WhhhhhhhhhhW',
    'WhhhhhhhhhiW',
    'WWWWWEWWWWWW',
  ],
  biblioteca: [
    'WWWWWWWWWWWW',
    'WbbbbhhbbbbW',
    'WhhhhhhhhhhW',
    'WhbbhTThbbhW',
    'WhhhhoohhhhW',
    'WsshhhhhhhPW',
    'WhhhhhhhhhiW',
    'WWWWWEWWWWWW',
  ],
  acolhida: [
    'WWWGWWWWGWWW',
    'WYYhYYhYYhPW',
    'WhhhhhhhhhhW',
    'WhhTTTThhhhW',
    'WhhoooohKOhW',  // KO: balcão e fogão
    'WsshhhhhhhhW',
    'WhhhhhhhhhiW',
    'WWWWWEWWWWWW',
  ],
  saude: [
    'WWWGWWWWGWWW',
    'WYYqYYqbbqPW',
    'WqqqqqqqqqqW',
    'WqKKKqqqqqqW',
    'WqqqqqqooqqW',
    'WssqqqqqqqqW',
    'WqqqqqqqqqiW',
    'WWWWWEWWWWWW',
  ],
  torre: [
    'wwwwwwww',
    'wmmmmmmw',
    'wmkmmkmw',
    'wmmmmmmw',
    'wmmmmmiw',
    'wwwEwwww',
  ],
  capela: [
    'wwwGwwwwGwww',
    'wPmmkmSmkmPw',
    'wmmmmAAmmmmw',
    'weeeeeeeeeew',
    'wffffccffffw',
    'wppppccppppw',
    'wffffccffffw',
    'wppppccppppw',
    'wffffccfffiw',
    'wwwwwEwwwwww',
  ],
  santuario: [
    'wwwGwwwGGwwwGwww',
    'wPmmmkmmSmmkmmPw',
    'wmmmmmmAAmmmmmmw',
    'weeeeeeeeeeeeeew',
    'wffffffccffffffw',
    'wppppppccppppppw',
    'wffffffccffffffw',
    'wppppppccppppppw',
    'wffffffccffffffw',
    'wppppppccppppppw',
    'wffffffccffffiPw',
    'wwwwwwwEwwwwwwww',
  ],
};
// Piso que fica por baixo dos móveis
const PISO = { casa: 'h', padaria: 'h', catequese: 'h', biblioteca: 'h', acolhida: 'h', saude: 'q', torre: 'm', capela: 'f', santuario: 'f' };

// Móveis da casa: cada um tem preço em tijolos e lugar fixo na planta (x, y, tile)
export const MOVEIS_CASA = {
  cama:      { nome: 'Cama', emoji: '🛏️', custo: 15, tiles: [[12, 1, 'Y'], [13, 1, 'Y']] },
  cozinha:   { nome: 'Cozinha (balcão e fogão)', emoji: '🍳', custo: 20, tiles: [[1, 1, 'K'], [2, 1, 'K'], [3, 1, 'O']] },
  mesa:      { nome: 'Mesa com cadeiras', emoji: '🪑', custo: 15, tiles: [[2, 4, 'T'], [3, 4, 'T'], [2, 5, 'o'], [3, 5, 'o']] },
  sofa:      { nome: 'Sofá', emoji: '🛋️', custo: 15, tiles: [[11, 6, 's'], [12, 6, 's']] },
  estante:   { nome: 'Estante de livros', emoji: '📚', custo: 10, tiles: [[6, 1, 'b'], [7, 1, 'b']] },
  oratorio:  { nome: 'Oratório com vela', emoji: '🕯️', custo: 12, tiles: [[9, 1, 'k']] },
  crucifixo: { nome: 'Crucifixo na parede', emoji: '✝️', custo: 8, tiles: [[8, 0, 'X']] },
  tapete:    { nome: 'Tapete', emoji: '🟥', custo: 8, tiles: [[6, 5, 'r'], [7, 5, 'r'], [8, 5, 'r'], [9, 5, 'r'], [6, 6, 'r'], [7, 6, 'r'], [8, 6, 'r'], [9, 6, 'r'], [6, 7, 'r'], [7, 7, 'r'], [8, 7, 'r'], [9, 7, 'r']] },
  plantas:   { nome: 'Vasos de plantas', emoji: '🪴', custo: 6, tiles: [[14, 4, 'P'], [1, 9, 'P'], [14, 1, 'P']] },
};

export const entraveis = type => !!PLANTAS[type];

const cache = new Map();
// moveis: lista de móveis comprados (só para a casa)
export function planta(type, moveis = []) {
  if (!PLANTAS[type]) return null;
  const lista = type === 'casa' ? Object.keys(MOVEIS_CASA).filter(m => moveis?.includes(m)) : [];
  const chave = type + ':' + lista.join(',');
  if (cache.has(chave)) return cache.get(chave);
  const grid = PLANTAS[type].map(r => r.split(''));
  for (const m of lista) for (const [x, y, t] of MOVEIS_CASA[m].tiles) grid[y][x] = t;
  for (let i = 0; i < grid.length; i++) grid[i] = grid[i].join('');
  const h = grid.length, w = grid[0].length;
  let porta = null;
  grid.forEach((row, y) => { const x = row.indexOf('E'); if (x >= 0) porta = { x, y }; });
  const p = {
    type, w, h, grid, porta, piso: PISO[type], chave,
    entrada: { x: porta.x, y: porta.y - 1 },     // onde a pessoa aparece ao entrar
    tile: (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 'W' : grid[y][x]),
  };
  p.walk = (x, y) => Number.isInteger(x) && Number.isInteger(y) && !SOLIDOS.has(p.tile(x, y));
  p.seat = (x, y) => ASSENTOS.has(p.tile(x, y));
  // banco de igreja: olha para o altar (cima); cadeira abaixo de mesa olha para cima; o resto, para baixo
  p.seatFacing = (x, y) => (p.tile(x, y) === 'p' ? 3 : p.tile(x, y) === 'o' && p.tile(x, y - 1) === 'T' ? 3 : 0);
  cache.set(chave, p);
  return p;
}

// Cena atual de um jogador: 'cidade' ou 'int:<lote>'
export const loteDaCena = cena => (cena?.startsWith('int:') ? cena.slice(4) : null);
