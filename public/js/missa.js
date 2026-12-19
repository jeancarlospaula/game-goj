// Missa encenada na Igreja Matriz: horários, roteiro (rito completo) e posição dos ministros a cada instante.
// Tudo é calculado a partir do relógio, então todos os jogadores veem a mesma missa ao mesmo tempo.

export const MISSA_HORAS = [6, 8, 10, 12, 14, 16, 18, 20, 22];
export const PREPARO = 5 * 60;   // ministros aparecem 5 min antes
export const DURACAO = 26 * 60;  // duração da celebração (s)

// Qual missa está acontecendo (ou prestes a começar) neste segundo do dia? t < 0 = preparação
export function missaNoMomento(segDoDia) {
  for (const h of MISSA_HORAS) {
    const t = segDoDia - h * 3600;
    if (t >= -PREPARO && t < DURACAO) return { hora: h, t };
  }
  return null;
}

export function proximaMissa(segDoDia) {
  return MISSA_HORAS.find(h => h * 3600 > segDoDia) ?? null;
}

// ------------------------------------------------------------------ textos
const limpa = t => String(t || '').replace(/(^|[\s"“(—–-])\d{1,3}(?=[A-Za-zÀ-ÿ"“'‘—–])/g, '$1').replace(/\s+/g, ' ').trim();
function trechos(texto, n = 2, max = 130) {
  const fr = limpa(texto).split(/(?<=[.!?;:])\s+/).filter(Boolean);
  const out = [];
  for (const f of fr) { out.push(f.length > max ? f.slice(0, max - 1).trimEnd() + '…' : f); if (out.length >= n) break; }
  return out;
}
const curto = (t, max = 150) => { const s = limpa(t); return s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s; };

// ------------------------------------------------------------------ roteiro
const cache = new Map();
export function roteiro(lit) {
  const key = lit?.data || 'sem-liturgia';
  if (cache.has(key)) return cache.get(key);
  const r = construir(lit);
  cache.set(key, r);
  return r;
}

function construir(lit) {
  const L = lit?.leituras || {};
  const l1 = L.primeiraLeitura?.[0], sl = L.salmo?.[0], l2 = L.segundaLeitura?.[0], ev = L.evangelho?.[0];
  const A = {};
  const fases = [];
  const ator = (id, nome, tipo, x, y) => { A[id] = { id, nome, tipo, kf: [{ t: -PREPARO, x, y, d: 0 }], falas: [], sentado: [{ t: -1e9, v: false }], obj: [{ t: -1e9, v: null }] }; };
  const ult = id => A[id].kf[A[id].kf.length - 1];
  const parar = (id, t, d) => { const k = ult(id); A[id].kf.push({ t: Math.max(t, k.t), x: k.x, y: k.y, d: d ?? k.d }); return Math.max(t, k.t); };
  // anda pelos pontos (s por tile); devolve quando chega
  const andar = (id, t, pontos, spt = 0.9) => {
    let k = ult(id); let tt = Math.max(t, k.t);
    if (tt > k.t) A[id].kf.push({ t: tt, x: k.x, y: k.y, d: k.d });
    for (const [x, y] of pontos) {
      k = ult(id);
      const dx = x - k.x, dy = y - k.y;
      const d = dx < 0 ? 1 : dx > 0 ? 2 : dy < 0 ? 3 : 0;
      tt += Math.hypot(dx, dy) * spt;
      A[id].kf.push({ t: tt, x, y, d });
    }
    return tt;
  };
  const diz = (id, t, texto, dur = 7) => { if (texto) A[id].falas.push({ t, dur, texto }); };
  const senta = (id, t, v = true) => A[id].sentado.push({ t, v });
  const segura = (id, t, v) => A[id].obj.push({ t, v });
  const fase = (t, id, titulo) => fases.push({ t, id, titulo });

  // Ministros se preparam num canto do presbitério (a sacristia fica atrás dele)
  // cada um tem o seu lugar no canto (ninguém fica em cima do outro); quem sai primeiro fica mais perto da passagem
  const SACRISTIA = { C1: [40, 7], A2: [39, 7], A1: [40, 6], C2: [39, 6], D: [40, 5], P: [39, 5] };
  ator('C1', 'Coroinha', 'coroinha', ...SACRISTIA.C1);
  ator('A2', 'Acólito', 'acolito', ...SACRISTIA.A2);
  ator('A1', 'Acólito', 'acolito', ...SACRISTIA.A1);
  ator('C2', 'Coroinha', 'coroinha', ...SACRISTIA.C2);
  ator('D', 'Diácono', 'diacono', ...SACRISTIA.D);
  ator('P', 'Padre', 'padre', ...SACRISTIA.P);

  // ---------- preparação (antes da hora): formam a procissão na porta da igreja
  const formacao = { C1: [29, 15], A2: [28, 16], A1: [29, 16], C2: [30, 16], D: [29, 17], P: [29, 18] }; // no fundo do corredor central
  Object.keys(formacao).forEach((id, i) => {
    const [fx, fy] = formacao[id];
    const t = andar(id, -PREPARO + 8 + i * 5, [[40, 9], [40, 17 + (fy > 17 ? 2 : 0)], [fx, 17 + (fy > 17 ? 2 : 0)], [fx, fy]], 0.6);
    parar(id, t, 3);
  });
  segura('C1', -60, 'turibulo'); segura('A1', -60, 'cruz'); segura('A2', -60, 'vela'); segura('C2', -60, 'vela'); segura('D', -60, 'livro');
  fase(-PREPARO, 'preparo', 'Os ministros estão se preparando');

  // ---------- RITOS INICIAIS
  fase(0, 'entrada', '♪ Canto de entrada · Procissão');
  let t;
  t = andar('C1', 0, [[29, 9], [26, 7], [21, 7], [21, 4]]); segura('C1', t, null); senta('C1', t + 1); parar('C1', t, 0);
  t = andar('A1', 0, [[29, 10], [31, 8], [37, 7], [37, 4]]); segura('A1', t, null); senta('A1', t + 1); parar('A1', t, 0);
  t = andar('A2', 0, [[28, 10], [26, 8], [20, 7], [20, 4]]); segura('A2', t, null); senta('A2', t + 1); parar('A2', t, 0);
  t = andar('C2', 0, [[30, 10], [32, 8], [38, 7], [38, 4]]); segura('C2', t, null); senta('C2', t + 1); parar('C2', t, 0);
  t = andar('D', 0, [[29, 11], [29, 8], [28, 7]]); t = parar('D', t + 2, 3);           // inclinação diante do altar (à esquerda do padre)
  t = andar('D', t, [[26, 6], [26, 4], [28, 4]]); parar('D', t, 0); diz('D', t, '✝', 3); segura('D', t + 1, null); // beija o altar e deixa o Evangeliário
  t = andar('D', t + 3, [[34, 4], [35, 4]]); parar('D', t, 0);
  t = andar('P', 0, [[29, 12], [30, 9], [30, 7]]); t = parar('P', t + 2, 3);
  t = andar('P', t, [[32, 6], [32, 4], [30, 4]]); parar('P', t, 0); diz('P', t, '✝', 3);
  t = andar('P', t + 3, [[34, 5], [36, 5]]); parar('P', t, 0);

  diz('P', 40, 'Em nome do Pai, e do Filho e do Espírito Santo.', 6);
  diz('C2', 46, 'Amém.', 3);
  diz('P', 50, 'A graça de nosso Senhor Jesus Cristo, o amor do Pai e a comunhão do Espírito Santo estejam convosco.', 8);
  diz('C1', 58, 'Bendito seja Deus, que nos reuniu no amor de Cristo.', 5);
  fase(64, 'penitencial', 'Ato penitencial');
  diz('P', 64, 'Irmãos e irmãs, reconheçamos as nossas culpas para celebrarmos dignamente os santos mistérios.', 9);
  diz('P', 80, 'Senhor, tende piedade de nós.', 5);
  diz('P', 88, 'Cristo, tende piedade de nós.', 5);
  diz('P', 96, 'Senhor, tende piedade de nós.', 5);
  fase(104, 'gloria', '♪ Glória a Deus nas alturas ♪');
  diz('C1', 106, '♪ Glória a Deus nas alturas, e paz na terra aos homens por Ele amados ♪', 9);
  diz('C2', 120, '♪ Senhor Deus, Rei dos céus, Deus Pai todo-poderoso ♪', 8);
  fase(135, 'coleta', 'Oração do dia');
  diz('P', 135, 'Oremos.', 4);
  diz('P', 142, curto(lit?.oracoes?.coleta) || 'Ó Deus, que nos reunis como vosso povo, concedei-nos viver segundo a vossa Palavra.', 12);
  diz('A1', 155, 'Amém.', 3);
  senta('P', 160); andar('P', 160, [[36, 4]], 0.5); senta('D', 160);

  // ---------- LITURGIA DA PALAVRA (um acólito faz as leituras no ambão)
  fase(165, 'leitura1', `Primeira leitura${l1?.referencia ? ' · ' + l1.referencia : ''}`);
  senta('A2', 164, false);
  t = andar('A2', 164, [[20, 5], [22, 5]], 0.7); parar('A2', t, 0);
  diz('A2', 172, l1?.titulo || 'Leitura da Palavra de Deus.', 6);
  const tr1 = trechos(l1?.texto);
  diz('A2', 182, tr1[0], 12); diz('A2', 200, tr1[1], 12);
  diz('A2', 238, 'Palavra do Senhor.', 5); diz('C1', 243, 'Graças a Deus.', 4);
  fase(250, 'salmo', `Salmo responsorial${sl?.referencia ? ' · ' + sl.referencia : ''}`);
  diz('A2', 252, sl?.refrao ? '℟. ' + sl.refrao : '℟. O Senhor é o meu pastor, nada me faltará.', 10);
  diz('C2', 268, sl?.refrao ? '♪ ' + sl.refrao + ' ♪' : '♪ O Senhor é o meu pastor ♪', 8);
  diz('A2', 282, trechos(sl?.texto, 1, 110)[0], 10);
  if (l2) {
    fase(300, 'leitura2', `Segunda leitura · ${l2.referencia}`);
    diz('A2', 302, l2.titulo, 6);
    diz('A2', 312, trechos(l2.texto, 1)[0], 12);
    diz('A2', 345, 'Palavra do Senhor.', 5); diz('C1', 350, 'Graças a Deus.', 4);
  }
  t = andar('A2', 358, [[20, 5], [20, 4]], 0.7); parar('A2', t, 0); senta('A2', t + 0.5);

  fase(370, 'aclamacao', '♪ Aclamação ao Evangelho: Aleluia! ♪');
  diz('C1', 371, '♪ Aleluia, aleluia, aleluia! ♪', 7); diz('C2', 372, '♪ Aleluia! ♪', 6);
  senta('D', 372, false);
  t = andar('D', 372, [[35, 5], [36, 5]], 0.7); parar('D', t, 3);
  diz('D', t, 'Dá-me a tua bênção.', 4); diz('P', t + 4, 'O Senhor esteja em teu coração e em teus lábios, para que possas anunciar dignamente o seu Evangelho.', 7);
  t = andar('D', t + 11, [[33, 4], [29, 4]], 0.7); segura('D', t, 'livro'); parar('D', t, 0);
  t = andar('D', t + 1, [[23, 4], [22, 5]], 0.8); parar('D', t, 0);
  const tEv = t;
  // ceroferários e turiferário acompanham o Evangeliário
  senta('A2', 378, false); segura('A2', 378, 'vela'); andar('A2', 378, [[21, 5], [21, 6]], 0.8); parar('A2', 385, 0);
  senta('C2', 376, false); segura('C2', 376, 'vela'); andar('C2', 376, [[38, 6], [24, 6], [23, 6]], 0.6); parar('C2', 392, 0);
  senta('C1', 380, false); segura('C1', 380, 'turibulo'); andar('C1', 380, [[20, 5], [20, 7], [23, 7]], 0.8);   // contorna o acólito que já está com a vela parar('C1', 390, 3);
  fase(tEv + 2, 'evangelho', `Evangelho${ev?.referencia ? ' · ' + ev.referencia : ''}`);
  diz('D', tEv + 2, 'O Senhor esteja convosco.', 4); diz('C2', tEv + 6, 'Ele está no meio de nós.', 4);
  diz('D', tEv + 11, ev?.titulo || 'Proclamação do Evangelho de Jesus Cristo.', 6); diz('C1', tEv + 17, 'Glória a vós, Senhor.', 4);
  const trE = trechos(ev?.texto, 3);
  diz('D', tEv + 24, trE[0], 13); diz('D', tEv + 42, trE[1], 13); diz('D', tEv + 60, trE[2], 13);
  diz('D', tEv + 82, 'Palavra da Salvação.', 5); diz('A2', tEv + 87, 'Glória a vós, Senhor.', 4);
  segura('D', tEv + 90, null);
  t = andar('D', tEv + 92, [[23, 4], [35, 4]], 0.6); parar('D', t, 0); senta('D', t + 0.5);
  t = andar('A2', tEv + 92, [[21, 5], [20, 4]], 0.7); segura('A2', t, null); senta('A2', t + 0.5); parar('A2', t, 0);
  t = andar('C2', tEv + 92, [[24, 6], [38, 6], [38, 4]], 0.6); segura('C2', t, null); senta('C2', t + 0.5); parar('C2', t, 0);
  t = andar('C1', tEv + 92, [[21, 7], [21, 4]], 0.7); segura('C1', t, null); senta('C1', t + 0.5); parar('C1', t, 0);

  // Homilia
  const tH = 520;
  fase(tH, 'homilia', 'Homilia');
  senta('P', tH - 6, false);
  t = andar('P', tH - 6, [[36, 5], [34, 6], [25, 6], [23, 5], [22, 5]], 0.35);   // contorna o altar pela frente parar('P', t, 0);
  const frase = trE[0] || 'a Palavra de Deus';
  diz('P', tH + 6, 'Queridos irmãos e irmãs, a Palavra de hoje fala ao nosso coração.', 9);
  diz('P', tH + 30, `Ouvimos: “${curto(frase, 110)}”`, 12);
  diz('P', tH + 70, 'Deus não se cansa de nos procurar. Ele nos chama a acolher sua Palavra e vivê-la no dia a dia.', 11);
  diz('P', tH + 110, 'Que a Lectio Divina e o Terço de cada dia nos ajudem a escutar a voz do Senhor.', 10);
  diz('P', tH + 150, 'E que, como Maria, saibamos guardar tudo isso no coração.', 9);
  t = andar('P', tH + 175, [[23, 5], [25, 6], [34, 6], [36, 5], [36, 4]], 0.35); parar('P', t, 0); senta('P', t + 0.5);

  // Creio e oração dos fiéis
  fase(730, 'creio', 'Profissão de fé · Creio');
  senta('P', 728, false); andar('P', 728, [[36, 5]], 0.5); senta('D', 728, false); senta('A1', 728, false); senta('A2', 728, false); senta('C1', 728, false); senta('C2', 728, false);
  diz('P', 732, 'Creio em Deus Pai todo-poderoso, criador do céu e da terra…', 10);
  diz('C1', 745, '…e em Jesus Cristo, seu único Filho, nosso Senhor…', 9);
  diz('C2', 760, '…creio no Espírito Santo, na santa Igreja Católica… Amém.', 9);
  fase(780, 'preces', 'Oração dos fiéis');
  t = andar('D', 778, [[35, 5], [34, 6], [25, 6], [23, 5], [22, 5]], 0.4); parar('D', t, 0);
  diz('P', 782, 'Irmãos e irmãs, elevemos a Deus as nossas preces.', 6);
  diz('D', 792, 'Pela santa Igreja, pelo Papa, pelos bispos e por todo o povo de Deus, rezemos ao Senhor.', 9);
  diz('A2', 803, 'Senhor, escutai a nossa prece.', 4);
  diz('D', 810, 'Por todos os grupos de oração e pelas famílias da nossa paróquia, rezemos ao Senhor.', 9);
  diz('C1', 821, 'Senhor, escutai a nossa prece.', 4);
  diz('D', 828, 'Pelos doentes e por todos os que sofrem, rezemos ao Senhor.', 8);
  diz('C2', 838, 'Senhor, escutai a nossa prece.', 4);
  diz('P', 846, 'Acolhei, ó Pai, as preces do vosso povo. Por Cristo, nosso Senhor.', 7);
  diz('A1', 853, 'Amém.', 3);

  // ---------- LITURGIA EUCARÍSTICA
  fase(860, 'ofertorio', 'Preparação das oferendas');
  t = andar('D', 858, [[23, 4], [28, 4]], 0.5); parar('D', t, 0);                     // à esquerda do padre
  t = andar('A1', 860, [[37, 6], [32, 6], [32, 5]], 0.6); segura('A1', 860, 'calice'); parar('A1', t, 1); segura('A1', t + 3, null);   // pela frente, sem passar pelo padre
  t = andar('P', 862, [[34, 5], [33, 4], [29, 4]], 0.6); parar('P', t, 0);
  t = andar('A1', 878, [[32, 5], [37, 5], [37, 4]], 0.6); parar('A1', t, 0);
  diz('P', 880, 'Bendito sejais, Senhor, Deus do universo, pelo pão que recebemos de vossa bondade…', 9);
  diz('C2', 890, 'Bendito seja Deus para sempre!', 4);
  segura('C1', 896, 'turibulo'); t = andar('C1', 896, [[21, 5], [26, 6], [27, 6]], 0.6); parar('C1', t, 3);
  diz('P', 912, 'Orai, irmãos e irmãs, para que o nosso sacrifício seja aceito por Deus Pai todo-poderoso.', 8);
  diz('A2', 921, 'Receba o Senhor por tuas mãos este sacrifício…', 6);
  t = andar('C1', 930, [[26, 6], [21, 5], [21, 4]], 0.6); segura('C1', t, null); parar('C1', t, 0);

  fase(950, 'eucaristica', 'Oração Eucarística');
  diz('P', 952, 'O Senhor esteja convosco.', 4); diz('C2', 956, 'Ele está no meio de nós.', 4);
  diz('P', 961, 'Corações ao alto.', 4); diz('C1', 965, 'O nosso coração está em Deus.', 4);
  diz('P', 970, 'Demos graças ao Senhor, nosso Deus.', 4); diz('A2', 974, 'É nosso dever e nossa salvação.', 4);
  fase(990, 'santo', '♪ Santo, Santo, Santo ♪');
  diz('C1', 992, '♪ Santo, Santo, Santo, Senhor Deus do universo! ♪', 8);
  // acólitos e coroinhas ajoelham diante do altar
  for (const [id, x, y] of [['A2', 27, 7], ['C2', 31, 7], ['C1', 28, 8], ['A1', 30, 8]]) {
    const tt = andar(id, 1002, [[x, y]], 0.7); parar(id, tt, 3); senta(id, tt + 0.3);
  }
  fase(1030, 'consagracao', 'Consagração');
  diz('P', 1032, 'Tomai, todos, e comei: isto é o meu Corpo, que será entregue por vós.', 9);
  segura('P', 1042, 'hostia'); diz('C1', 1044, '🔔', 3); segura('P', 1054, null);
  diz('P', 1058, 'Tomai, todos, e bebei: este é o cálice do meu Sangue…', 9);
  segura('P', 1068, 'calice'); diz('C1', 1070, '🔔', 3); segura('P', 1080, null);
  diz('P', 1086, 'Mistério da fé!', 4);
  diz('C2', 1091, 'Anunciamos, Senhor, a vossa morte e proclamamos a vossa ressurreição. Vinde, Senhor Jesus!', 8);
  diz('P', 1110, 'Por Cristo, com Cristo, em Cristo…', 7);
  diz('C1', 1121, 'Amém!', 4); diz('A2', 1121, 'Amém!', 4);

  fase(1130, 'painosso', 'Pai Nosso');
  for (const id of ['A1', 'A2', 'C1', 'C2']) senta(id, 1129, false);
  diz('P', 1132, 'Obedientes à palavra do Salvador, ousamos dizer:', 5);
  diz('A1', 1138, 'Pai nosso, que estais nos céus, santificado seja o vosso nome…', 9);
  diz('P', 1158, 'A paz do Senhor esteja sempre convosco.', 5);
  diz('D', 1164, 'Saudai-vos em Cristo Jesus.', 4);
  diz('C2', 1168, 'A paz de Cristo! 🕊️', 4); diz('C1', 1169, 'A paz de Cristo! 🕊️', 4);
  fase(1176, 'cordeiro', 'Cordeiro de Deus');
  diz('C1', 1178, '♪ Cordeiro de Deus, que tirais o pecado do mundo, tende piedade de nós ♪', 9);
  diz('P', 1192, 'Felizes os convidados para a Ceia do Senhor. Eis o Cordeiro de Deus…', 7);
  diz('A2', 1199, 'Senhor, eu não sou digno de que entreis em minha morada, mas dizei uma palavra e serei salvo.', 8);

  // Comunhão: padre e diácono descem até o corredor
  const tC = 1210;
  fase(tC, 'comunhao', 'Comunhão · aproxime-se do padre para a comunhão espiritual');
  // contornam o altar pela direita (não atravessam a mesa)
  t = andar('P', tC, [[32, 4], [32, 6], [29, 8], [29, 9]], 0.7); parar('P', t, 0); segura('P', t, 'hostia');
  t = andar('D', tC + 1, [[26, 4], [26, 6], [30, 8], [30, 9]], 0.7); parar('D', t, 0);   // o diácono vai pelo outro lado
  for (const [id, x, y] of [['A2', 20, 4], ['C2', 38, 4], ['C1', 21, 4], ['A1', 37, 4]]) {
    const tt = andar(id, tC + 2, [[x, 7], [x, y]], 0.6); parar(id, tt, 0); senta(id, tt + 0.5);
  }
  diz('C2', tC + 30, '♪ Eu sou o pão vivo descido do céu ♪', 8);
  segura('P', tC + 160, null);
  t = andar('P', tC + 162, [[29, 6], [32, 6], [36, 5]], 0.6); parar('P', t, 0);
  t = andar('D', tC + 162, [[30, 6], [34, 5], [35, 4]], 0.6); parar('D', t, 0); senta('D', t + 0.5);
  diz('P', 1390, 'Oremos.', 4);
  diz('P', 1396, curto(lit?.oracoes?.comunhao) || 'Senhor, que esta comunhão nos fortaleça no vosso amor.', 11);
  diz('A1', 1408, 'Amém.', 3);

  // ---------- RITOS FINAIS
  fase(1414, 'bencao', 'Bênção final');
  for (const id of ['A1', 'A2', 'C1', 'C2', 'D']) senta(id, 1413, false);
  diz('P', 1416, 'O Senhor esteja convosco.', 4); diz('C2', 1420, 'Ele está no meio de nós.', 4);
  diz('P', 1426, 'Abençoe-vos Deus todo-poderoso, Pai, e Filho ✠ e Espírito Santo.', 7);
  diz('C1', 1433, 'Amém.', 3);
  diz('D', 1438, 'Ide em paz, e o Senhor vos acompanhe.', 6);
  diz('A2', 1444, 'Graças a Deus!', 4); diz('C2', 1444, 'Graças a Deus!', 4);

  fase(1452, 'saida', '♪ Canto final · Procissão de saída');
  t = andar('P', 1452, [[34, 5], [32, 6], [32, 4], [30, 4]], 0.6); parar('P', t, 0); diz('P', t, '✝', 3);
  t = andar('D', 1452, [[34, 4], [28, 4]], 0.6); parar('D', t, 0); diz('D', t, '✝', 3);
  segura('C1', 1458, 'turibulo'); segura('A1', 1458, 'cruz'); segura('A2', 1458, 'vela'); segura('C2', 1458, 'vela');
  // formação da saída com 2 tiles entre as fileiras (os personagens têm 2 tiles de altura: com 1 só, um cobre o outro)
  const linha = { C1: [29, 7], A2: [28, 9], A1: [29, 9], C2: [30, 9], D: [29, 11], P: [29, 13] };
  andar('C1', 1458, [[21, 7], [29, 7]], 0.6);
  andar('A1', 1458, [[37, 7], [31, 8], [29, 9]], 0.5);
  andar('A2', 1458, [[20, 7], [26, 8], [28, 9]], 0.6);
  andar('C2', 1458, [[38, 7], [32, 8], [30, 9]], 0.5);
  andar('D', 1470, [[26, 4], [26, 6], [27, 7], [27, 11], [29, 11]], 0.6);   // pela lateral: não atravessa a fila
  andar('P', 1472, [[32, 6], [31, 7], [31, 13], [29, 13]], 0.6);
  // Saída em fila indiana pelo corredor central e pela lateral até a sacristia: cada um entra no corredor
  // (em x = 29, na altura do padre) quando o da frente já está 1,6 tile adiante, então ninguém anda dentro do outro.
  const tSai = 1490, sptSai = 0.8, espaco = 2.2, ordemSai = ['P', 'D', 'A1', 'A2', 'C2', 'C1'];
  // na volta, quem chega primeiro vai para o fundo do canto (quem vem depois não precisa passar por ele)
  const FIM_SAIDA = { P: [39, 5], D: [40, 5], A1: [40, 6], A2: [39, 6], C2: [39, 7], C1: [40, 7] };
  const yJunta = linha.P[1];
  ordemSai.forEach((id, k) => {
    const [lx, ly] = linha[id];
    const ateJuntar = Math.abs(lx - 29) + (yJunta - ly);                    // passos até o ponto onde todos se juntam
    const inicio = tSai + k * espaco * sptSai - ateJuntar * sptSai;
    const tt = andar(id, inicio, [[29, ly], [29, 17], [40, 17], [40, 9], [40, 8], FIM_SAIDA[id]], sptSai); // descem o corredor e voltam, cada um ao seu lugar
    parar(id, tt, 0);
  });

  for (const a of Object.values(A)) {
    a.falas.sort((x, y) => x.t - y.t);
    a.sentado.sort((x, y) => x.t - y.t);
    a.obj.sort((x, y) => x.t - y.t);
  }
  fases.sort((a, b) => a.t - b.t);

  // Respostas do povo: momentos em que quem está na igreja pode responder (contam para a participação)
  const respostas = [];
  for (const a of Object.values(A)) {
    if (a.tipo === 'padre' || a.tipo === 'diacono') continue;
    for (const f of a.falas) {
      const txt = f.texto.replace(/[♪!.]/g, '').trim();
      if (RESPOSTAS_DO_POVO.has(txt) && !(f.t >= 300 && f.t < 360)) respostas.push({ t: f.t, texto: f.texto.replace(/[♪]/g, '').trim() });
    }
  }
  respostas.sort((a, b) => a.t - b.t);
  const unicas = respostas.filter((r, i) => i === 0 || r.t - respostas[i - 1].t > 2); // duas vozes ao mesmo tempo = uma resposta
  return { atores: Object.values(A), fases, respostas: unicas, comunhao: [tC, tC + 160] };
}

const RESPOSTAS_DO_POVO = new Set([
  'Amém', 'Graças a Deus', 'Ele está no meio de nós', 'Glória a vós, Senhor', 'Senhor, escutai a nossa prece',
  'Bendito seja Deus para sempre', 'O nosso coração está em Deus', 'É nosso dever e nossa salvação', 'A paz de Cristo 🕊️',
  'Bendito seja Deus, que nos reuniu no amor de Cristo',
]);

// Respostas e janela da comunhão (independem da liturgia do dia; o servidor usa para conferir a participação)
export function momentosDaMissa() {
  const r = roteiro(null);
  return { respostas: r.respostas, comunhao: r.comunhao };
}

// ------------------------------------------------------------------ estado num instante
function ultimoAte(lista, t) {
  let v = lista[0]?.v;
  for (const e of lista) { if (e.t <= t) v = e.v; else break; }
  return v;
}

export function faseAtual(r, t) {
  let f = r.fases[0];
  for (const x of r.fases) { if (x.t <= t) f = x; else break; }
  return f;
}

export function atoresNoMomento(r, t) {
  return r.atores.map(a => {
    const kf = a.kf;
    let i = 0;
    while (i < kf.length - 1 && kf[i + 1].t <= t) i++;
    const k = kf[i], n = kf[i + 1];
    let x = k.x, y = k.y, d = k.d, moving = false;
    if (n && t > k.t && (n.x !== k.x || n.y !== k.y)) {
      const p = (t - k.t) / (n.t - k.t);
      x = k.x + (n.x - k.x) * p; y = k.y + (n.y - k.y) * p; d = n.d; moving = true;
    }
    const fala = a.falas.find(f => t >= f.t && t < f.t + f.dur);
    return {
      id: 'npc-' + a.id, nome: a.nome, tipo: a.tipo, x, y, d, moving,
      sentado: !moving && !!ultimoAte(a.sentado, t), objeto: ultimoAte(a.obj, t), fala: fala?.texto || null,
    };
  });
}
