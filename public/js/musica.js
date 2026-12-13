// Música de fundo: uma melodia original, tranquila, tocada pelo próprio navegador (Web Audio).
// Não há arquivo de áudio: as notas são geradas aqui. Começa no primeiro toque/tecla (regra dos navegadores)
// e fica mais baixa enquanto a pessoa conversa por voz.

const VOLUME = 0.11;
const BPM = 76;
const BATIDA = 60 / BPM;          // segundos por tempo (compasso de 3 tempos)
const COMPASSO = BATIDA * 3;

// Ré maior. Cada compasso: acorde (graus em MIDI) e melodia [nota MIDI ou null = pausa, duração em tempos]
const D4 = 62;
const ACORDES = {
  D: [50, 57, 62, 66], Bm: [47, 54, 59, 62], G: [43, 55, 59, 62], A: [45, 57, 61, 64],
  Fsm: [42, 57, 61, 66], Em: [40, 55, 59, 64],
};
const MUSICA = [
  ['D',   [[66, 1], [69, 1], [74, 1]]],
  ['Bm',  [[73, 2], [71, 1]]],
  ['G',   [[71, 1], [69, 1], [67, 1]]],
  ['A',   [[69, 3]]],
  ['D',   [[66, 1], [69, 1], [71, 1]]],
  ['Fsm', [[73, 1.5], [69, 0.5], [66, 1]]],
  ['G',   [[67, 1], [71, 1], [74, 1]]],
  ['A',   [[73, 2], [null, 1]]],
  ['Bm',  [[74, 1], [73, 1], [71, 1]]],
  ['G',   [[71, 2], [67, 1]]],
  ['D',   [[69, 1], [66, 1], [69, 1]]],
  ['A',   [[64, 3]]],
  ['G',   [[67, 1], [69, 1], [71, 1]]],
  ['D',   [[69, 1], [66, 1], [D4, 1]]],
  ['Em',  [[64, 1], [67, 1], [66, 1]]],
  ['A',   [[64, 2], [null, 1]]],
];
const freq = m => 440 * Math.pow(2, (m - 69) / 12);

let ctx = null, mestre = null, ligada = localStorage.getItem('musica') !== '0', abafada = false;
let proximo = 0, compasso = 0, timer = null;

function nota(m, inicio, dur, { tipo = 'triangle', vol = 0.5, ataque = 0.02, soltura = 0.35 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.value = freq(m);
  g.gain.setValueAtTime(0, inicio);
  g.gain.linearRampToValueAtTime(vol, inicio + ataque);
  g.gain.exponentialRampToValueAtTime(vol * 0.6, inicio + Math.max(ataque + 0.01, dur * 0.6));
  g.gain.exponentialRampToValueAtTime(0.0001, inicio + dur + soltura);
  o.connect(g).connect(mestre);
  o.start(inicio); o.stop(inicio + dur + soltura + 0.05);
}

function agendarCompasso(i, t0) {
  const [acorde, melodia] = MUSICA[i];
  const [baixo, ...pad] = ACORDES[acorde];
  nota(baixo, t0, BATIDA * 1.5, { tipo: 'sine', vol: 0.55, soltura: 0.5 });           // baixo no 1º tempo
  nota(baixo + 7, t0 + BATIDA * 2, BATIDA * 0.8, { tipo: 'sine', vol: 0.3 });       // quinta no 3º tempo
  for (const m of pad) nota(m, t0, COMPASSO, { tipo: 'sine', vol: 0.09, ataque: 0.4, soltura: 0.6 }); // acorde suave
  let t = t0;
  for (const [m, tempos] of melodia) {
    if (m != null) nota(m, t, BATIDA * tempos * 0.9, { tipo: 'triangle', vol: 0.32 });
    t += BATIDA * tempos;
  }
}

function agendador() {
  while (proximo < ctx.currentTime + 0.4) {
    agendarCompasso(compasso, proximo);
    proximo += COMPASSO;
    compasso = (compasso + 1) % MUSICA.length;
    if (compasso === 0) proximo += BATIDA; // respiro entre as voltas
  }
}

function volumeAlvo() { return ligada ? (abafada ? VOLUME * 0.25 : VOLUME) : 0; }
function aplicarVolume(seg = 0.6) {
  if (!mestre) return;
  mestre.gain.cancelScheduledValues(ctx.currentTime);
  mestre.gain.setTargetAtTime(volumeAlvo(), ctx.currentTime, seg / 3);
}

function iniciar() {
  if (ctx || !ligada) return;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  mestre = ctx.createGain(); mestre.gain.value = 0; mestre.connect(ctx.destination);
  proximo = ctx.currentTime + 0.1;
  timer = setInterval(agendador, 100);
  agendador();
  aplicarVolume(2.5); // entra devagar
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
export const estadoMusica = () => ({ ligada, abafada, contexto: ctx?.state || 'não iniciado', volume: mestre ? +mestre.gain.value.toFixed(3) : 0 });
