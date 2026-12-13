// Calendário litúrgico: tempos do ano, Novena de Natal e Via Sacra (compartilhado cliente/servidor)

const D = (y, m, d) => new Date(Date.UTC(y, m - 1, d));
const iso = dt => dt.toISOString().slice(0, 10);
const addDias = (dt, n) => new Date(dt.getTime() + n * 86400000);
const deIso = s => { const [y, m, d] = s.split('-').map(Number); return D(y, m, d); };

// Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher)
export function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return D(ano, mes, dia);
}

// 1º domingo do Advento: 4 domingos antes do Natal
function inicioAdvento(ano) {
  const natal = D(ano, 12, 25);
  const wd = natal.getUTCDay();
  const quartoDomingo = addDias(natal, -(wd === 0 ? 7 : wd));
  return addDias(quartoDomingo, -21);
}
// No Brasil, a Epifania é celebrada no domingo entre 2 e 8 de janeiro
function epifania(ano) {
  for (let d = 2; d <= 8; d++) if (D(ano, 1, d).getUTCDay() === 0) return D(ano, 1, d);
  return D(ano, 1, 6);
}
function batismoDoSenhor(ano) {
  const ep = epifania(ano);
  return ep.getUTCDate() >= 7 ? addDias(ep, 1) : addDias(ep, 7); // segunda-feira seguinte se a Epifania cair dia 7 ou 8
}

export function tempoLiturgico(data) {
  const dt = deIso(data), ano = dt.getUTCFullYear();
  const P = pascoa(ano);
  const cinzas = addDias(P, -46), ramos = addDias(P, -7), quintaSanta = addDias(P, -3), pentecostes = addDias(P, 49);
  const adv = inicioAdvento(ano), natal = D(ano, 12, 25);
  const res = { id: 'comum', nome: 'Tempo Comum', emoji: '🌿' };
  if (dt >= adv && dt < natal) {
    const semana = Math.min(4, Math.floor((dt - adv) / (7 * 86400000)) + 1);
    Object.assign(res, { id: 'advento', nome: `Advento · ${semana}ª semana`, emoji: '🕯️', semana, velas: semana });
  } else if (dt >= natal || dt <= batismoDoSenhor(ano)) {
    // os Reis Magos chegam na Epifania (em janeiro)
    const reis = dt < natal && dt >= epifania(ano);
    Object.assign(res, { id: 'natal', nome: 'Tempo do Natal', emoji: '⭐', reis, natalDia: iso(dt) === iso(natal) });
  } else if (dt >= cinzas && dt < ramos) {
    Object.assign(res, { id: 'quaresma', nome: 'Quaresma', emoji: '✝️', cinzas: iso(dt) === iso(cinzas) });
  } else if (dt >= ramos && dt < P) {
    Object.assign(res, { id: 'semanaSanta', nome: dt >= quintaSanta ? 'Tríduo Pascal' : 'Semana Santa', emoji: '✝️', sextaSanta: iso(dt) === iso(addDias(P, -2)) });
  } else if (dt >= P && dt <= pentecostes) {
    Object.assign(res, { id: 'pascoa', nome: iso(dt) === iso(pentecostes) ? 'Pentecostes' : 'Tempo Pascal', emoji: iso(dt) === iso(pentecostes) ? '🔥' : '🌸', pentecostes: iso(dt) === iso(pentecostes) });
  }
  // Novena de Natal: 9 dias terminando no dia 23 (15 a 23 de dezembro)
  const mes = dt.getUTCMonth() + 1, dia = dt.getUTCDate();
  if (mes === 12 && dia >= NOVENA_INICIO && dia <= NOVENA_INICIO + 8) res.novena = dia - NOVENA_INICIO + 1;
  // Enfeites de Natal na cidade (luzes, árvore): de 1º de dezembro até o fim do Tempo do Natal
  res.enfeitesNatal = mes === 12 || res.id === 'natal';
  res.sexta = dt.getUTCDay() === 5;
  res.domingo = dt.getUTCDay() === 0;
  res.viaSacra = (res.id === 'quaresma' && res.sexta) || (res.id === 'semanaSanta' && res.sexta);
  res.mes = MESES_TEMATICOS[mes] || null;
  return res;
}

export const MESES_TEMATICOS = {
  5: { nome: 'Mês de Maria', emoji: '🌹' },
  8: { nome: 'Mês Vocacional', emoji: '🙌' },
  9: { nome: 'Mês da Bíblia', emoji: '📖' },
  10: { nome: 'Mês das Missões e do Rosário', emoji: '🌍' },
};

// Epifania de um ano (para saber quando os Reis Magos chegam ao presépio)
export function diaDosReis(data) {
  const dt = deIso(data);
  const ano = dt.getUTCMonth() === 11 ? dt.getUTCFullYear() + 1 : dt.getUTCFullYear();
  return iso(epifania(ano));
}
export { iso as dataIso, addDias, deIso };

// ------------------------------------------------------------------ Novena de Natal
export const NOVENA_INICIO = 15; // 1º dia da novena (dezembro); termina 8 dias depois, no dia 23
export const PECAS_PRESEPIO = ['Lanterna do estábulo', 'Boi', 'Burrinho', 'Ovelhas', 'Pastores', 'Anjo', 'São José', 'Nossa Senhora', 'Estrela'];

export const NOVENA = [
  { titulo: 'A esperança do povo de Deus', ref: 'Is 9,1-6', texto: 'O povo que andava nas trevas viu uma grande luz. Durante séculos, Israel esperou o Salvador prometido. Também nós esperamos: o que o meu coração espera de Deus neste Natal?' },
  { titulo: 'O sim de Maria', ref: 'Lc 1,26-38', texto: 'O anjo anuncia e Maria responde: “Eis aqui a serva do Senhor”. Um sim simples mudou a história. A que Deus está me pedindo um sim hoje?' },
  { titulo: 'Maria visita Isabel', ref: 'Lc 1,39-45', texto: 'Maria parte apressadamente para servir. Quem carrega Jesus leva alegria aos outros. Quem eu posso visitar ou ajudar nestes dias?' },
  { titulo: 'O silêncio de José', ref: 'Mt 1,18-24', texto: 'José escuta em silêncio e obedece com coragem. Ele protege Maria e o Menino. Peçamos a graça de confiar em Deus mesmo quando não entendemos tudo.' },
  { titulo: 'A caminho de Belém', ref: 'Lc 2,1-5', texto: 'Maria e José fazem uma longa viagem. Deus caminha com quem está a caminho. Coloquemos nas mãos de Deus as nossas viagens e cansaços.' },
  { titulo: 'Não havia lugar', ref: 'Lc 2,6-7', texto: 'Não havia lugar na hospedaria. Jesus nasce entre os pobres. Há lugar para Jesus na minha casa, na minha agenda, no meu coração?' },
  { titulo: 'Os pastores', ref: 'Lc 2,8-14', texto: 'Os primeiros a receber a notícia foram os pastores, gente simples. Deus se revela aos humildes. Que eu tenha um coração simples para acolher a Boa Notícia.' },
  { titulo: 'O Príncipe da Paz', ref: 'Is 9,5', texto: 'Um menino nos foi dado: Conselheiro admirável, Príncipe da paz. Rezemos pela paz nas famílias, no nosso grupo e no mundo.' },
  { titulo: 'Vem, Senhor Jesus!', ref: 'Ap 22,20', texto: 'O Natal está chegando! Preparamos a casa, a ceia, os presentes. Que o mais importante esteja pronto: um coração que diz “Vem, Senhor Jesus!”.' },
];
export const ORACAO_NOVENA = 'Menino Jesus, que vindes ao mundo para nos salvar, preparai o nosso coração para vos receber. Por intercessão de Maria e de São José, abençoai as nossas famílias e o nosso grupo de oração, e fazei que o vosso amor nasça em nós neste Natal. Amém.';

// ------------------------------------------------------------------ Via Sacra
export const ESTACOES = [
  'Jesus é condenado à morte', 'Jesus carrega a cruz', 'Jesus cai pela primeira vez', 'Jesus encontra sua Mãe',
  'Simão Cireneu ajuda Jesus a carregar a cruz', 'Verônica enxuga o rosto de Jesus', 'Jesus cai pela segunda vez',
  'Jesus consola as mulheres de Jerusalém', 'Jesus cai pela terceira vez', 'Jesus é despojado de suas vestes',
  'Jesus é pregado na cruz', 'Jesus morre na cruz', 'Jesus é descido da cruz', 'Jesus é sepultado',
];
export const MEDITACAO_ESTACAO = [
  'Jesus aceita em silêncio uma condenação injusta. Rezemos por todos os que sofrem injustiças.',
  'Jesus abraça a cruz por amor a nós. Que eu saiba carregar com paciência as minhas cruzes de cada dia.',
  'O peso é grande e Jesus cai. Nas minhas quedas, Ele me ensina a levantar.',
  'O olhar de Maria encontra o do Filho. Mãe, fica perto de nós nas horas difíceis.',
  'Um homem é obrigado a ajudar e acaba amparando o Salvador. Quem precisa da minha ajuda hoje?',
  'Um gesto pequeno de carinho no meio da dor. Que eu não passe indiferente diante de quem sofre.',
  'Jesus cai de novo, mas não desiste. Peçamos perseverança no caminho do bem.',
  'Mesmo sofrendo, Jesus consola. Ensina-nos, Senhor, a pensar mais nos outros do que em nós.',
  'A terceira queda mostra o limite das forças. Senhor, sustenta os que estão desanimados.',
  'Tiram tudo de Jesus. Que eu me desapegue do que me afasta de Deus.',
  'As mãos que curavam são pregadas na cruz. Obrigado, Jesus, por tanto amor.',
  '“Pai, em tuas mãos entrego o meu espírito.” Jesus dá a vida por nós. Silêncio e adoração.',
  'Maria recebe o Filho nos braços. Consolai, Senhor, as mães que choram seus filhos.',
  'Jesus é colocado no sepulcro, mas a história não termina aqui: a Páscoa vem!',
];
export const ORACAO_ESTACAO = '℣. Nós vos adoramos, Senhor Jesus Cristo, e vos bendizemos.\n℟. Porque pela vossa santa cruz remistes o mundo.';
