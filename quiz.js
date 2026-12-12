// Quiz diário sobre as leituras da liturgia.
// - Gerador automático (sem internet além da liturgia, sem chave): sempre disponível.
// - Gerador com IA (Claude): usado se ANTHROPIC_API_KEY estiver definida; se falhar, cai no automático.

// ------------------------------------------------------------------ utilidades
function rngFrom(seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (arr, r) => arr[Math.floor(r() * arr.length)];
function shuffle(arr, r) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const norm = s => s.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[̀-ͯ]/g, '');

const limpa = t => String(t || '')
  .replace(/(^|[\s"“(—–-])\d{1,3}(?=[A-Za-zÀ-ÿ"“'‘—–])/g, '$1')
  .replace(/\s+/g, ' ').trim();
const frases = t => limpa(t).split(/(?<=[.!?;])\s+/).map(s => s.trim()).filter(s => s.length >= 35 && s.length <= 230);

const STOP = new Set(('porque quando entao então para aquele aquela aqueles aquelas estava estavam disse disseram sobre entre tambem também assim ainda vossa vosso vossos vossas nossa nosso nossos nossas todos todas depois antes mesmo mesma outro outra outros outras sejam seria estes estas esses essas diante contra desde sereis serão sera será havia tinha tinham fazer feito pelos pelas deles delas dele dela minha minhas meus teus tuas vosso isto isso aquilo onde muito muitos muitas pouco quem qual quais tudo nada cada mais menos nunca sempre agora porém porem contudo pois logo seus suas então irmãos irmaos naquele naqueles naquela tempo vocês voces mesmos coisa coisas sendo estão estao será eles elas este esta esse essa todo toda').split(' ').map(norm));

function candidatos(sentence) {
  const words = sentence.match(/[A-Za-zÀ-ÿ]{5,}/g) || [];
  return words.filter((w, i) => i > 0 && !STOP.has(norm(w)));
}
const isCap = w => /^[A-ZÀ-Ý]/.test(w);

const BANCO_NOMES = ['Pedro', 'João', 'Jerusalém', 'Galileia', 'Moisés', 'Davi', 'Elias', 'Abraão', 'Israel', 'Nazaré', 'Isaías', 'Tiago', 'Samaria', 'Belém', 'Jacó'];
const BANCO_COMUNS = ['coração', 'caminho', 'templo', 'montanha', 'palavra', 'pastor', 'semente', 'cordeiro', 'discípulos', 'alegria', 'misericórdia', 'verdade', 'promessa', 'oração', 'deserto', 'vinha', 'perdão', 'esperança'];
const BANCO_REFROES = [
  'O Senhor é o meu pastor, nada me faltará.', 'Provai e vede quão suave é o Senhor!', 'A minha alma tem sede de Deus.',
  'O Senhor é minha luz e salvação.', 'Eu vos exalto, ó Senhor, pois me livrastes.', 'Bendize, ó minha alma, ao Senhor!',
  'Feliz o homem que teme o Senhor.', 'Aclamai o Senhor, ó terra inteira!', 'Vinde, exultemos de alegria no Senhor!',
  'O Senhor fez em mim maravilhas: santo é o seu nome.', 'Ó Senhor, eu confio em vós.', 'Lembrai-vos, Senhor, da vossa misericórdia.',
];
const BANCO_LIVROS = [
  'Livro do Profeta Isaías', 'Livro do Gênesis', 'Livro do Êxodo', 'Carta de São Paulo aos Romanos', 'Primeira Carta de São João',
  'Livro dos Atos dos Apóstolos', 'Livro do Profeta Jeremias', 'Carta aos Hebreus', 'Livro da Sabedoria', 'Carta de São Paulo aos Efésios',
  'Livro do Apocalipse de São João', 'Livro do Deuteronômio', 'Livro do Profeta Ezequiel', 'Carta de São Tiago', 'Primeiro Livro dos Reis',
];

function q(pergunta, correta, distratores, explicacao, r, citacao) {
  const opts = [correta, ...distratores.slice(0, 3)];
  if (new Set(opts.map(norm)).size < 4) return null;
  const ordem = shuffle(opts, r);
  return { pergunta, citacao: citacao || null, opcoes: ordem, correta: ordem.indexOf(correta), explicacao };
}

// ------------------------------------------------------------------ tipos de pergunta
function completeAFrase(leitura, fonte, pool, r, usadas) {
  const opcoesFrase = shuffle(frases(leitura?.texto), r).filter(s => !usadas.has(s));
  for (const s of opcoesFrase) {
    const cands = candidatos(s);
    if (!cands.length) continue;
    const nomes = cands.filter(isCap);
    const alvo = nomes.length ? pick(nomes, r) : [...cands].sort((a, b) => b.length - a.length)[Math.floor(r() * Math.min(3, cands.length))];
    const classe = isCap(alvo);
    const naFrase = new Set((s.match(/[A-Za-zÀ-ÿ]+/g) || []).map(norm));
    let dist = pool.filter(w => isCap(w) === classe && !naFrase.has(norm(w)) && norm(w) !== norm(alvo));
    dist = shuffle(dist, r).sort((a, b) => Math.abs(a.length - alvo.length) - Math.abs(b.length - alvo.length)).slice(0, 8);
    dist = shuffle(dist, r);
    const banco = shuffle((classe ? BANCO_NOMES : BANCO_COMUNS).filter(w => !naFrase.has(norm(w)) && norm(w) !== norm(alvo)), r);
    const finais = [...new Set([...dist, ...banco].map(w => w))].filter((w, i, a) => a.findIndex(x => norm(x) === norm(w)) === i).slice(0, 3);
    const lacuna = s.replace(new RegExp(`(^|[^A-Za-zÀ-ÿ])${alvo}(?![A-Za-zÀ-ÿ])`), `$1_____`);
    if (lacuna === s) continue;
    const pergunta = q(`Complete a frase ${fonte}:`, alvo, finais, `“${s}” (${leitura.referencia || ''})`, r, lacuna);
    if (pergunta) { usadas.add(s); return pergunta; }
  }
  return null;
}

function referenciaEvangelho(ev, r) {
  if (!ev?.referencia) return null;
  const m = ev.referencia.match(/^(\S+)\s+(\d+)/);
  const livros = ['Mt', 'Mc', 'Lc', 'Jo'];
  const livro = m ? m[1] : 'Lc';
  const cap = m ? Number(m[2]) : 5;
  const gerar = (lv) => {
    const c = Math.max(1, lv === livro ? cap + (r() > 0.5 ? 1 : -1) * (1 + Math.floor(r() * 5)) : 1 + Math.floor(r() * 20));
    const v = 1 + Math.floor(r() * 30);
    return `${lv} ${c}, ${v}-${v + 3 + Math.floor(r() * 10)}`;
  };
  const outros = shuffle(livros.filter(l => l !== livro), r);
  const dist = [gerar(livro), gerar(outros[0]), gerar(outros[1])];
  return q('Qual passagem do Evangelho foi proclamada hoje?', ev.referencia, dist, `O Evangelho de hoje é ${ev.referencia}.`, r);
}

function refraoSalmo(sl, r) {
  if (!sl?.refrao) return null;
  const correto = sl.refrao.trim();
  const dist = shuffle(BANCO_REFROES.filter(x => norm(x) !== norm(correto)), r);
  return q('Qual foi o refrão do Salmo de hoje?', correto, dist, `${sl.referencia}: “${correto}”`, r);
}

function livroPrimeiraLeitura(l1, r) {
  if (!l1?.titulo) return null;
  const livro = l1.titulo.replace(/^Leitura\s+d[oa]s?\s+/i, '').trim();
  if (!livro || livro === l1.titulo) return null;
  const dist = shuffle(BANCO_LIVROS.filter(x => norm(x) !== norm(livro)), r);
  return q('De qual livro é a primeira leitura de hoje?', livro, dist, `${l1.titulo} (${l1.referencia}).`, r);
}

function corLiturgica(lit, r) {
  const cores = ['Branco', 'Verde', 'Roxo', 'Vermelho', 'Rosa'];
  const cor = cores.find(c => norm(c) === norm(lit?.cor || ''));
  if (!cor) return null;
  return q('Qual é a cor litúrgica de hoje?', cor, shuffle(cores.filter(c => c !== cor), r), `Hoje celebramos: ${lit.liturgia} (cor ${cor.toLowerCase()}).`, r);
}

export function gerarQuizAutomatico(lit, data) {
  const r = rngFrom('quiz-' + data);
  const L = lit?.leituras || {};
  const ev = L.evangelho?.[0], l1 = L.primeiraLeitura?.[0], l2 = L.segundaLeitura?.[0], sl = L.salmo?.[0];
  const todos = [ev, l1, l2, sl].filter(Boolean).map(x => limpa(x.texto)).join(' ');
  // Palavras com maiúscula só entram se aparecem assim no meio da frase (nomes próprios)
  const nomesProprios = new Set();
  for (const s of todos.split(/(?<=[.!?;:“"—])\s+/)) (s.match(/[A-Za-zÀ-ÿ]+/g) || []).slice(1).forEach(w => { if (isCap(w)) nomesProprios.add(w); });
  const pool = [...new Set((todos.match(/[A-Za-zÀ-ÿ]{5,}/g) || []).filter(w => !STOP.has(norm(w)) && (!isCap(w) || nomesProprios.has(w))))];
  const usadas = new Set();
  const tentativas = [
    () => completeAFrase(ev, 'do Evangelho', pool, r, usadas),
    () => referenciaEvangelho(ev, r),
    () => completeAFrase(ev, 'do Evangelho', pool, r, usadas),
    () => livroPrimeiraLeitura(l1, r) || completeAFrase(l1, 'da primeira leitura', pool, r, usadas),
    () => refraoSalmo(sl, r),
  ];
  const reservas = [
    () => completeAFrase(l1, 'da primeira leitura', pool, r, usadas),
    () => completeAFrase(l2, 'da segunda leitura', pool, r, usadas),
    () => completeAFrase(ev, 'do Evangelho', pool, r, usadas),
    () => corLiturgica(lit, r),
  ];
  const out = [];
  for (const f of [...tentativas, ...reservas]) {
    if (out.length >= 5) break;
    const p = f();
    if (p) out.push(p);
  }
  return out.length ? { fonte: 'automatico', perguntas: out } : null;
}

// ------------------------------------------------------------------ com IA (opcional)
export function iaDisponivel() {
  return process.env.QUIZ_IA !== '0' && !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

export async function gerarQuizIA(lit, data) {
  const [{ default: Anthropic }, { z }, { betaZodOutputFormat }] = await Promise.all([
    import('@anthropic-ai/sdk'), import('zod'), import('@anthropic-ai/sdk/helpers/beta/zod'),
  ]);
  const L = lit?.leituras || {};
  const bloco = (nome, arr) => (arr || []).map(x => `### ${nome} (${x.referencia})\n${x.refrao ? 'Refrão: ' + x.refrao + '\n' : ''}${limpa(x.texto)}`).join('\n\n');
  const textos = [bloco('Primeira leitura', L.primeiraLeitura), bloco('Salmo', L.salmo), bloco('Segunda leitura', L.segundaLeitura), bloco('Evangelho', L.evangelho)]
    .filter(Boolean).join('\n\n');

  const Schema = z.object({
    perguntas: z.array(z.object({
      pergunta: z.string(),
      opcoes: z.array(z.string()),
      correta: z.number().int(),
      explicacao: z.string(),
    })),
  });

  const client = new Anthropic();
  const resp = await client.beta.messages.parse({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: betaZodOutputFormat(Schema) },
    system: 'Você prepara um quiz curto e acolhedor para um grupo de oração católico, em português do Brasil, a partir das leituras da missa do dia. As perguntas ajudam as pessoas a lembrar e entender o que leram na Lectio Divina; não são pegadinhas.',
    messages: [{
      role: 'user',
      content: `Liturgia de ${lit?.data || data}: ${lit?.liturgia || ''}.\n\n${textos}\n\n` +
        'Escreva exatamente 5 perguntas de múltipla escolha sobre estas leituras: pelo menos 3 sobre o Evangelho, e as outras sobre a primeira leitura, o salmo ou a segunda leitura. ' +
        'Pergunte sobre o que acontece no texto, quem diz o quê, e o sentido do que é dito. Cada resposta correta deve estar claramente no texto. ' +
        'Cada pergunta tem 4 opções curtas, uma só correta, e as erradas devem ser plausíveis. "correta" é o índice (0 a 3) da opção certa. ' +
        'Na explicação, cite o trecho ou versículo que confirma a resposta, em uma ou duas frases.',
    }],
  });
  if (resp.stop_reason === 'refusal') throw new Error('recusado');
  const out = resp.parsed_output;
  const r = rngFrom('ia-' + data);
  const perguntas = (out?.perguntas || [])
    .filter(p => p.opcoes?.length === 4 && p.correta >= 0 && p.correta < 4 && new Set(p.opcoes).size === 4)
    .slice(0, 5)
    .map(p => {
      const certa = p.opcoes[p.correta];
      const ordem = shuffle(p.opcoes, r);
      return { pergunta: p.pergunta, citacao: null, opcoes: ordem, correta: ordem.indexOf(certa), explicacao: p.explicacao };
    });
  if (perguntas.length < 5) throw new Error('resposta incompleta');
  return { fonte: 'ia', perguntas };
}
