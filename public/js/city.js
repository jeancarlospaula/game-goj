// Cidade que cresce: catálogo, recompensas, títulos, medalhas e loja (compartilhado cliente/servidor)
// Filosofia: sozinho se ganha pouco; em comunidade se ganha muito.

// fases = fases concluídas pelo grupo para liberar; membros = membros ativos necessários
export const BUILDINGS = {
  casa:      { nome: 'Casa',                emoji: '🏠', custo: 60,  fases: 0,  membros: 1,  pessoal: true, desc: 'Sua casa no bairro, com o seu nome. O dono só pode pagar metade: o resto vem da ajuda dos irmãos.' },
  jardim:    { nome: 'Jardim de Maria',     emoji: '🌷', custo: 50,  fases: 0,  membros: 1,  desc: 'Canteiros floridos e um banquinho para rezar ao ar livre.' },
  poco:      { nome: 'Poço',                emoji: '🪣', custo: 40,  fases: 0,  membros: 1,  desc: '“Quem beber desta água que eu darei nunca mais terá sede.” (Jo 4,14)' },
  horta:     { nome: 'Horta Comunitária',   emoji: '🥬', custo: 80,  fases: 1,  membros: 2,  desc: 'Alimento para as famílias que a pastoral acompanha.' },
  fonte:     { nome: 'Fonte',               emoji: '⛲', custo: 100, fases: 2,  membros: 2,  desc: 'Uma fonte para lembrar a água do Batismo.' },
  padaria:   { nome: 'Padaria',             emoji: '🥖', custo: 150, fases: 3,  membros: 3,  desc: '“O pão nosso de cada dia nos dai hoje.”' },
  lago:      { nome: 'Lago da Pesca',       emoji: '🎣', custo: 180, fases: 3,  membros: 3,  desc: '“Vinde após mim, e eu vos farei pescadores de homens.” (Mt 4,19) Pesque e complete o álbum de peixes.' },
  coreto:    { nome: 'Coreto',              emoji: '🎶', custo: 180, fases: 4,  membros: 3,  desc: 'Para os louvores e as festas da comunidade.' },
  catequese: { nome: 'Sala de Catequese',   emoji: '📖', custo: 200, fases: 5,  membros: 4,  desc: 'Onde as crianças e os jovens aprendem a fé.' },
  biblioteca:{ nome: 'Biblioteca',          emoji: '📚', custo: 200, fases: 6,  membros: 4,  desc: 'Livros de espiritualidade e a vida dos santos para todos.' },
  acolhida:  { nome: 'Casa de Acolhida',    emoji: '🤝', custo: 220, fases: 6,  membros: 5,  desc: 'Para acolher quem precisa: “Era estrangeiro e me acolhestes.” (Mt 25,35)' },
  campinho:  { nome: 'Campinho',            emoji: '⚽', custo: 160, fases: 7,  membros: 5,  desc: 'Lugar dos jovens: esporte, amizade e encontro.' },
  saude:     { nome: 'Pastoral da Saúde',   emoji: '💚', custo: 240, fases: 9,  membros: 6,  desc: 'Visitas aos doentes e cuidado com quem sofre.' },
  roda:      { nome: 'Roda Gigante',        emoji: '🎡', custo: 300, fases: 8,  membros: 5,  desc: 'Uma volta lá no alto para ver toda a cidade que vocês construíram juntos. Cabe dois em cada cabine.' },
  torre:     { nome: 'Torre do Sino',       emoji: '🔔', custo: 260, fases: 8,  membros: 6,  desc: 'O sino que chama a comunidade para a oração.' },
  capela:    { nome: 'Capela de Adoração',  emoji: '⛪', custo: 320, fases: 10, membros: 8,  desc: 'Uma capelinha para a adoração ao Santíssimo.' },
  santuario: { nome: 'Santuário',           emoji: '🕍', custo: 600, fases: 20, membros: 10, desc: 'Um grande santuário de peregrinação: a obra de uma comunidade inteira.' },
};

export const RECOMPENSAS = {
  lectio: 2,              // primeira Lectio do dia
  terco: 2,               // primeiro Terço do dia
  quiz: 1,                // se acertar pelo menos quizMinAcertos (1ª tentativa)
  quizMinAcertos: 4,
  faseMembro: 1,          // ao concluir a fase: +1 por pessoa necessária na fase, para cada um que cumpriu
  diaPerfeito: 2,         // se o grupo inteiro cumprir no dia, o bônus da fase vale o dobro
  sequencia: [[7, 2], [3, 1.5]], // dias seguidos de fase concluída -> multiplicador do bônus
  festa: 2,               // multiplicador do bônus na festa do padroeiro
  lembrete: 2,            // quem lembrou, se o irmão cumprir as missões naquele dia
  lembretesPorDia: 2,
  chamarSumido: 3,        // chamar no WhatsApp quem sumiu: se voltar e cumprir as missões em até 2 dias
  chamarSumidoDias: 2,
  chamarSumidoIntervalo: 3, // dias até poder chamar a mesma pessoa de novo
  intencao: 1,            // rezar por uma intenção de outra pessoa
  intencoesPorDia: 5,
  convite: 15,            // para quem convidou e para o convidado, quando o convidado completa conviteDias
  conviteDias: 3,
  missa: 3,               // participar de uma missa inteira (1 por dia)
  missaDomingo: 2,        // multiplicador no domingo
  missaComunidadeMax: 3,  // +1 por outro membro na mesma missa, até 3
  missaComunhao: 1,
  novena: 2,              // Novena de Natal (15 a 23/12)
  viaSacra: 2,            // Via Sacra (sextas da Quaresma)
  parabens: 1,            // aniversariante recebe por felicitação (até 10)
  metaMes: 10,            // para cada membro ativo quando o grupo cumpre a meta do mês
  confissao: 1,           // confessionário: exame de consciência e ato de contrição (1 vez por dia)
  pescasPorDia: 8,        // lançamentos de anzol por pessoa por dia
  peixeDourado: 1,        // tijolos por peixe dourado (raro)
  pescaMilagrosa: 153,    // peixes do grupo no mês (Jo 21,11)
  pescaMilagrosaPremio: 5,// para cada membro ativo quando o grupo chega aos 153 peixes
};

// Peixes do lago (peso = chance relativa)
export const PEIXES = {
  lambari:  { nome: 'Lambari',        emoji: '🐟', peso: 40, cor: '#b8c4cc' },
  tilapia:  { nome: 'Tilápia',        emoji: '🐟', peso: 28, cor: '#8a9a7a' },
  tucunare: { nome: 'Tucunaré',       emoji: '🐠', peso: 15, cor: '#c9a83a' },
  pintado:  { nome: 'Pintado',        emoji: '🐟', peso: 12, cor: '#9a9488' },
  dourado:  { nome: 'Peixe dourado',  emoji: '✨', peso: 5,  cor: '#f2b632', raro: true },
};
export const RODA_VOLTA_MS = 40000; // duração de uma volta na roda gigante
export const RODA_CABINES = 8;
// Ângulo da roda num instante (igual para todos): a cabine i fica em angulo + i * 2π/8
export const anguloRoda = ms => (ms / RODA_VOLTA_MS) * Math.PI * 2;
// Cabine que está embaixo (onde se embarca) no instante `ms`
export function cabineDeBaixo(ms) {
  let melhor = 0, dist = 9;
  for (let i = 0; i < RODA_CABINES; i++) {
    const a = (((anguloRoda(ms) + (i * Math.PI * 2) / RODA_CABINES) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const d = Math.abs(a - Math.PI / 2);
    if (d < dist) { dist = d; melhor = i; }
  }
  return melhor;
}

export const MAX_OBRAS_POR_PESSOA = 2;
export const DONO_PAGA_MAX = 0.5;  // fração da casa que o próprio dono pode pagar
export const MUTIRAO_MIN = 3;      // a partir de 3 pessoas diferentes, cada tijolo vale 2 em obras comunitárias
export const DESCANSOS_POR_MES = 2;

// Escada das fases: quanto mais fases o grupo já concluiu, maior a parte do grupo que precisa cumprir as missões.
// [fases já concluídas, porcentagem do grupo]. Com 5 pessoas ou mais, nunca exige todo mundo (no máximo todos menos 1);
// quando todos cumprem, é um "dia perfeito" e o bônus dobra.
export const ESCADA_FASES = [[12, 0.9], [7, 0.8], [3, 0.7], [0, 0.6]];
export const DIAS_SUMIDO = 2; // quem não entra no jogo há 48h não conta no grupo até voltar
export const porcentagemDaFase = concluidas => ESCADA_FASES.find(([f]) => concluidas >= f)[1];
export function pessoasParaFase(concluidas, total) {
  if (total <= 0) return 0;
  let n = Math.ceil(total * porcentagemDaFase(concluidas) - 1e-9);
  if (total >= 5) n = Math.min(n, total - 1);
  return Math.max(1, Math.min(n, total));
}

export function multiplicadorSequencia(dias) {
  for (const [min, mult] of RECOMPENSAS.sequencia) if (dias >= min) return mult;
  return 1;
}

// Caminho pessoal, pelos dias com as missões cumpridas
export const TITULOS = [
  { dias: 0, nome: 'Peregrino', emoji: '🚶' },
  { dias: 3, nome: 'Discípulo', emoji: '📖' },
  { dias: 10, nome: 'Servo', emoji: '🤲' },
  { dias: 30, nome: 'Missionário', emoji: '🌍' },
  { dias: 100, nome: 'Apóstolo', emoji: '🔥' },
];
export function tituloDe(dias) {
  let t = TITULOS[0];
  for (const x of TITULOS) if (dias >= x.dias) t = x;
  const prox = TITULOS[TITULOS.indexOf(t) + 1] || null;
  return { ...t, proximo: prox };
}

export const MEDALHAS = [
  { id: 'semana', emoji: '🗓️', nome: 'Uma semana fiel', desc: '7 dias seguidos com as missões cumpridas' },
  { id: 'mes', emoji: '🏅', nome: 'Um mês de fidelidade', desc: '30 dias seguidos com as missões cumpridas' },
  { id: 'lectio30', emoji: '📜', nome: 'Amigo da Palavra', desc: '30 Lectio Divina' },
  { id: 'terco50', emoji: '📿', nome: 'Filho de Maria', desc: '50 terços rezados' },
  { id: 'quiz5', emoji: '🎓', nome: 'Estudioso', desc: '5 quizzes com nota máxima' },
  { id: 'missa10', emoji: '⛪', nome: 'Assíduo', desc: 'Participou de 10 missas' },
  { id: 'obras5', emoji: '🧱', nome: 'Mão na massa', desc: 'Ajudou a construir 5 obras diferentes' },
  { id: 'construtor', emoji: '🏗️', nome: 'Construtor', desc: 'Doou 200 tijolos' },
  { id: 'intercessor', emoji: '🙏', nome: 'Intercessor', desc: 'Rezou por 20 intenções dos irmãos' },
  { id: 'lembrete', emoji: '💛', nome: 'Anjo da guarda', desc: 'Lembrou 5 irmãos que acabaram cumprindo a missão' },
  { id: 'convite', emoji: '✉️', nome: 'Missionário', desc: 'Convidou alguém que se tornou fiel' },
  { id: 'novena', emoji: '⭐', nome: 'Novena completa', desc: 'Rezou os 9 dias da Novena de Natal' },
  { id: 'viasacra', emoji: '✝️', nome: 'Caminho da Cruz', desc: 'Rezou 5 Vias Sacras' },
];

// Loja: acessórios do personagem e decorações da casa (para gastar tijolos)
export const ACESSORIOS = {
  terco:   { nome: 'Terço no pescoço', custo: 10 },
  bone:    { nome: 'Boné', custo: 15 },
  veu:     { nome: 'Véu', custo: 15 },
  chapeu:  { nome: 'Chapéu de palha', custo: 20 },
  coroa:   { nome: 'Coroa de flores', custo: 25 },
};
export const DECORACOES = {
  cerca:   { nome: 'Cerca branca', custo: 10 },
  flores:  { nome: 'Canteiro de flores', custo: 15 },
  luzes:   { nome: 'Luzes coloridas', custo: 15 },
  arvore:  { nome: 'Árvore no quintal', custo: 20 },
};

// Pintura da casa: o dono escolhe a cor do telhado e a da parede (custa tijolos a cada vez que pinta)
export const CORES_CASA = {
  custo: 10,
  telhados: { vermelho: ['Vermelho', '#b5523b'], terracota: ['Terracota', '#c8743c'], azul: ['Azul', '#3f6fb5'], verde: ['Verde', '#4f8a3a'],
    roxo: ['Roxo', '#7a4a9a'], marrom: ['Marrom', '#7a5034'], cinza: ['Cinza', '#8a8a94'], preto: ['Preto', '#3a3a44'] },
  paredes: { creme: ['Creme', '#ecd3a4'], branco: ['Branco', '#f2efe8'], rosa: ['Rosa', '#f2c2c8'], azul: ['Azul-claro', '#bcd6ee'],
    verde: ['Verde-claro', '#cfe4b8'], amarelo: ['Amarelo', '#f4e08a'], lilas: ['Lilás', '#d8c8ee'], pessego: ['Pêssego', '#f4c8a0'] },
};

// Meta coletiva do mês (gira a cada mês)
export const TIPOS_META = ['tercos', 'lectios', 'missas', 'obras'];
export function metaDoMes(mes /* AAAA-MM */, ativos) {
  const n = Math.max(1, ativos);
  const idx = Number(mes.slice(5, 7)) % TIPOS_META.length;
  const tipo = TIPOS_META[idx];
  const alvo = { tercos: 12 * n, lectios: 12 * n, missas: 4 * n, obras: 2 + Math.floor(n / 3) }[tipo];
  const texto = { tercos: `Rezar ${alvo} terços juntos`, lectios: `Fazer ${alvo} Lectio Divina juntos`, missas: `Participar de ${alvo} missas juntos`, obras: `Terminar ${alvo} obras no bairro` }[tipo];
  return { tipo, alvo, texto };
}
