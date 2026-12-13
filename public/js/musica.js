// Música de fundo: melodias originais, tocadas pelo próprio navegador (Web Audio). Não há arquivo de áudio.
// - "bairro": melodia tranquila em Ré maior, compasso de 3 tempos.
// - "igreja": coral em estilo barroco (Sol maior, baixo caminhante), com som de órgão e eco de igreja;
//   toca dentro da Matriz, da Capela de Adoração e do Santuário.
// Começa no primeiro toque/tecla (regra dos navegadores), troca de música com fade e abaixa durante a conversa por voz.

const VOLUME = 0.11;
const freq = m => 440 * Math.pow(2, (m - 69) / 12);

// ------------------------------------------------------------------ músicas
// cada compasso: { acordes: [[notas MIDI, tempos]...], melodia: [[nota|null, tempos]...], baixo: [[nota, tempos]...] }
const ACORDES_BAIRRO = {
  D: [57, 62, 66], Bm: [54, 59, 62], G: [55, 59, 62], A: [57, 61, 64], Fsm: [57, 61, 66], Em: [55, 59, 64],
};
const RAIZ_BAIRRO = { D: 50, Bm: 47, G: 43, A: 45, Fsm: 42, Em: 40 };
const BAIRRO = {
  bpm: 76, tempos: 3, timbre: 'bairro',
  compassos: [
    ['D', [[66, 1], [69, 1], [74, 1]]], ['Bm', [[73, 2], [71, 1]]], ['G', [[71, 1], [69, 1], [67, 1]]], ['A', [[69, 3]]],
    ['D', [[66, 1], [69, 1], [71, 1]]], ['Fsm', [[73, 1.5], [69, 0.5], [66, 1]]], ['G', [[67, 1], [71, 1], [74, 1]]], ['A', [[73, 2], [null, 1]]],
    ['Bm', [[74, 1], [73, 1], [71, 1]]], ['G', [[71, 2], [67, 1]]], ['D', [[69, 1], [66, 1], [69, 1]]], ['A', [[64, 3]]],
    ['G', [[67, 1], [69, 1], [71, 1]]], ['D', [[69, 1], [66, 1], [62, 1]]], ['Em', [[64, 1], [67, 1], [66, 1]]], ['A', [[64, 2], [null, 1]]],
  ].map(([c, melodia]) => ({ acordes: [[ACORDES_BAIRRO[c], 3]], melodia, baixo: [[RAIZ_BAIRRO[c], 2], [RAIZ_BAIRRO[c] + 7, 1]] })),
};

// Coral barroco: soprano em semínimas, vozes internas sustentadas e baixo caminhante
const V = { G: [59, 62], D: [57, 66], Em: [59, 64], C: [60, 64], Am: [60, 64], Bm: [59, 66], D7: [60, 66] };
const IGREJA = {
  bpm: 58, tempos: 4, timbre: 'orgao',
  compassos: [
    { a: [['G', 4]],            s: [[74, 1], [71, 1], [72, 1], [74, 1]], b: [43, 47, 50, 47] },
    { a: [['D', 4]],            s: [[76, 1], [74, 1], [72, 1], [69, 1]], b: [42, 45, 50, 45] },
    { a: [['Em', 4]],           s: [[71, 2], [67, 1], [71, 1]],          b: [40, 43, 47, 43] },
    { a: [['C', 2], ['D', 2]],  s: [[72, 1], [76, 1], [74, 2]],          b: [48, 45, 50, 42] },
    { a: [['G', 4]],            s: [[74, 1], [79, 1], [78, 1], [76, 1]], b: [43, 50, 47, 43] },
    { a: [['Am', 2], ['D', 2]], s: [[76, 1], [72, 1], [74, 1], [78, 1]], b: [45, 48, 50, 42] },
    { a: [['G', 2], ['C', 2]],  s: [[79, 1], [74, 1], [76, 1], [72, 1]], b: [47, 43, 48, 45] },
    { a: [['D', 4]],            s: [[74, 3], [null, 1]],                 b: [50, 45, 42, 45] },
    { a: [['Em', 4]],           s: [[71, 1], [74, 1], [79, 1], [78, 1]], b: [40, 47, 43, 47] },
    { a: [['Bm', 4]],           s: [[78, 2], [74, 1], [71, 1]],          b: [47, 42, 47, 50] },
    { a: [['C', 4]],            s: [[76, 1], [72, 1], [67, 1], [72, 1]], b: [48, 43, 40, 43] },
    { a: [['G', 4]],            s: [[74, 2], [71, 1], [74, 1]],          b: [47, 43, 50, 47] },
    { a: [['Am', 4]],           s: [[72, 1], [76, 1], [72, 1], [69, 1]], b: [45, 52, 48, 45] },
    { a: [['D7', 4]],           s: [[78, 1], [72, 1], [74, 1], [66, 1]], b: [50, 48, 45, 42] },
    { a: [['G', 1], ['C', 1], ['D', 2]], s: [[67, 1], [76, 1], [74, 1], [78, 1]], b: [43, 48, 50, 50] },
    { a: [['G', 4]],            s: [[79, 4]],                            b: [43, 43, 43, 43], final: true },
  ].map(c => ({ acordes: c.a.map(([n, t]) => [V[n], t]), melodia: c.s, baixo: c.final ? [[43, 4]] : c.b.map(n => [n, 1]) })),
};
const MUSICAS = { bairro: BAIRRO, igreja: IGREJA };

// ------------------------------------------------------------------ motor
let ctx = null, saida = null, eco = null, ligada = localStorage.getItem('musica') !== '0', abafada = false;
let atual = 'bairro', desejada = 'bairro';
const faixas = new Map(); // nome -> { ganho, proximo, compasso, ativa }

// eco de igreja: resposta ao impulso gerada (ruído que some devagar)
function criarEco() {
  const seg = 3.2, taxa = ctx.sampleRate, buf = ctx.createBuffer(2, seg * taxa, taxa);
  for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6); }
  const conv = ctx.createConvolver(); conv.buffer = buf;
  const g = ctx.createGain(); g.gain.value = 0.55;
  conv.connect(g).connect(saida);
  return conv;
}

function nota(destino, m, inicio, dur, { tipo = 'triangle', vol = 0.5, ataque = 0.02, soltura = 0.35, sustenta = false } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.value = freq(m);
  g.gain.setValueAtTime(0, inicio);
  g.gain.linearRampToValueAtTime(vol, inicio + ataque);
  if (sustenta) g.gain.setValueAtTime(vol, inicio + dur);
  else g.gain.exponentialRampToValueAtTime(vol * 0.6, inicio + Math.max(ataque + 0.01, dur * 0.6));
  g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur + soltura);
  o.connect(g).connect(destino);
  o.start(inicio); o.stop(inicio + dur + soltura + 0.05);
}
// órgão: fundamental + oitava + quinta acima da oitava (registro de flauta), sem ataque de corda
function orgao(destino, m, inicio, dur, vol) {
  const op = { tipo: 'sine', ataque: 0.07, soltura: 0.18, sustenta: true };
  nota(destino, m, inicio, dur, { ...op, vol });
  nota(destino, m + 12, inicio, dur, { ...op, vol: vol * 0.45 });
  nota(destino, m + 19, inicio, dur, { ...op, vol: vol * 0.18 });
}

function agendarCompasso(nome, f, i, t0) {
  const mus = MUSICAS[nome], c = mus.compassos[i], bat = 60 / mus.bpm, dest = f.ganho;
  const toca = (m, t, dur, papel) => {
    if (mus.timbre === 'orgao') orgao(dest, m, t, dur, { acorde: 0.07, melodia: 0.2, baixo: 0.26 }[papel]);
    else if (papel === 'acorde') nota(dest, m, t, dur, { tipo: 'sine', vol: 0.09, ataque: 0.4, soltura: 0.6 });
    else if (papel === 'melodia') nota(dest, m, t, dur * 0.9, { tipo: 'triangle', vol: 0.32 });
    else nota(dest, m, t, dur, { tipo: 'sine', vol: 0.5, soltura: 0.5 });
  };
  let t = t0; for (const [notas, tempos] of c.acordes) { for (const m of notas) toca(m, t, bat * tempos, 'acorde'); t += bat * tempos; }
  t = t0; for (const [m, tempos] of c.melodia) { if (m != null) toca(m, t, bat * tempos * (mus.timbre === 'orgao' ? 0.97 : 1), 'melodia'); t += bat * tempos; }
  t = t0; for (const [m, tempos] of c.baixo) { toca(m, t, bat * tempos * (mus.timbre === 'orgao' ? 0.92 : 0.75), 'baixo'); t += bat * tempos; }
}

function faixa(nome) {
  if (!faixas.has(nome)) {
    const ganho = ctx.createGain(); ganho.gain.value = 0;
    ganho.connect(saida);
    if (MUSICAS[nome].timbre === 'orgao') ganho.connect(eco);
    faixas.set(nome, { ganho, proximo: 0, compasso: 0, ativa: false });
  }
  return faixas.get(nome);
}

function agendador() {
  for (const [nome, f] of faixas) {
    if (!f.ativa) continue;
    const mus = MUSICAS[nome], bat = 60 / mus.bpm;
    while (f.proximo < ctx.currentTime + 0.5) {
      agendarCompasso(nome, f, f.compasso, f.proximo);
      f.proximo += bat * mus.tempos;
      f.compasso = (f.compasso + 1) % mus.compassos.length;
      if (f.compasso === 0) f.proximo += bat * (mus.timbre === 'orgao' ? 2 : 1); // respiro entre as voltas
    }
  }
}

// troca de música: a nova começa do início e entra devagar; a antiga some e para de ser agendada
function trocar(nome) {
  atual = nome;
  const agora = ctx.currentTime;
  for (const [n, f] of faixas) {
    if (n === nome) continue;
    f.ganho.gain.cancelScheduledValues(agora); f.ganho.gain.setTargetAtTime(0, agora, 0.5);
    setTimeout(() => { if (atual !== n) f.ativa = false; }, 2500);
  }
  const f = faixa(nome);
  if (!f.ativa) { f.ativa = true; f.compasso = 0; f.proximo = agora + 0.6; }
  f.ganho.gain.cancelScheduledValues(agora); f.ganho.gain.setTargetAtTime(1, agora + 0.5, 0.6);
  agendador();
}

function volumeAlvo() { return ligada ? (abafada ? VOLUME * 0.25 : VOLUME) : 0; }
function aplicarVolume(seg = 0.6) {
  if (!saida) return;
  saida.gain.cancelScheduledValues(ctx.currentTime);
  saida.gain.setTargetAtTime(volumeAlvo(), ctx.currentTime, seg / 3);
}

function iniciar() {
  if (ctx || !ligada) return;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  saida = ctx.createGain(); saida.gain.value = 0; saida.connect(ctx.destination);
  eco = criarEco();
  setInterval(agendador, 100);
  trocar(desejada);
  aplicarVolume(2.5); // entra devagar
}

// Chamado pelo jogo quando a pessoa muda de lugar: 'bairro' ou 'igreja'
export function musicaDoLugar(nome) {
  if (!MUSICAS[nome] || nome === desejada) return;
  desejada = nome;
  if (ctx) trocar(nome);
}

export function iniciarMusica(botao) {
  const atualizarBotao = () => { botao.textContent = ligada ? '🔊' : '🔇'; botao.title = ligada ? 'Desligar a música' : 'Ligar a música'; };
  atualizarBotao();
  botao.onclick = e => {
    e.stopPropagation();
    ligada = !ligada;
    localStorage.setItem('musica', ligada ? '1' : '0');
    if (ligada && !ctx) iniciar();
    else if (ctx) {
      if (ligada) ctx.resume();
      aplicarVolume(0.4);
      if (!ligada) setTimeout(() => { if (!ligada) ctx.suspend(); }, 700); // desligada: para de gastar processamento
    }
    atualizarBotao();
  };
  // os navegadores só deixam tocar som depois de um toque ou tecla
  const primeiro = () => { iniciar(); if (ligada) ctx?.resume(); removeEventListener('pointerdown', primeiro); removeEventListener('keydown', primeiro); };
  addEventListener('pointerdown', primeiro);
  addEventListener('keydown', primeiro);
  // aba escondida: pausa (economiza bateria); conversa por voz: abaixa
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (ligada) ctx.resume(); });
  addEventListener('voz', e => { abafada = !!e.detail; aplicarVolume(); });
}

// para conferir em testes (console): estado do som
export const estadoMusica = () => ({
  ligada, abafada, musica: atual, contexto: ctx?.state || 'não iniciado', volume: saida ? +saida.gain.value.toFixed(3) : 0,
  faixas: Object.fromEntries([...faixas].map(([n, f]) => [n, { ativa: f.ativa, ganho: +f.ganho.gain.value.toFixed(2) }])),
});
