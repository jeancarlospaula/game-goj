// Voz: quem senta no mesmo banco, sofá ou mesa pode conversar pelo microfone.
// O áudio vai direto entre os aparelhos (WebRTC). O servidor só apresenta um ao outro; nada é gravado.

const $ = s => document.querySelector(s);
let app = null;
let grupo = { voz: false, membros: [], ice: [] };
let mic = null;              // MediaStream do microfone (só existe com a voz ligada)
let mudo = false;
let ligando = false;
const pares = new Map();     // uid -> { pc, audio, analisador }
let audioCtx = null;
const medidores = new Map(); // uid ('eu' para mim) -> AnalyserNode
export const falando = new Set(); // uids falando agora (para desenhar o ícone sobre o personagem)

export function iniciarVoz(a) {
  app = a;
  setInterval(medirFala, 150);
}

const podeUsarMicrofone = () => !!navigator.mediaDevices?.getUserMedia && window.isSecureContext;

export function onVozGrupo(m) {
  grupo = { voz: m.voz, membros: m.membros || [], ice: m.ice || grupo.ice, lugar: m.lugar || null };
  if (!grupo.voz) desligarTudo();
  else sincronizarPares();
  render();
}

export async function onRtc(m) {
  if (!mic) return;
  const par = pares.get(m.from) || criarPar(m.from);
  const pc = par.pc, d = m.data;
  try {
    if (d.sdp) {
      // colisão de ofertas: quem tem o id menor manda; o outro desiste da sua oferta
      const colisao = d.sdp.type === 'offer' && (par.fazendoOferta || pc.signalingState !== 'stable');
      if (colisao && app.me.id < m.from) return;
      await pc.setRemoteDescription(d.sdp);
      if (d.sdp.type === 'offer') {
        await pc.setLocalDescription();
        app.send({ t: 'rtc', to: m.from, data: { sdp: pc.localDescription } });
      }
    } else if (d.ice) {
      await pc.addIceCandidate(d.ice).catch(() => {});
    }
  } catch (e) { console.warn('voz: falha na negociação', e); }
}

// Liga ou desliga a minha voz (botão "Conversar")
async function ligar() {
  if (ligando) return;
  if (!podeUsarMicrofone()) {
    alert('O microfone só funciona quando o jogo está num endereço seguro (https://). Peça a quem cuida do jogo para publicá-lo com https.');
    return;
  }
  ligando = true; render();
  try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    mudo = false;
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    audioCtx.resume?.();
    medir('eu', mic);
    app.send({ t: 'voz', on: true });
  } catch (e) {
    mic = null;
    alert(e?.name === 'NotAllowedError'
      ? 'O navegador não deixou usar o microfone. Libere o microfone para este site nas configurações do navegador e tente de novo.'
      : 'Não consegui abrir o microfone deste aparelho.');
  } finally { ligando = false; render(); }
}

function desligar() {
  app.send({ t: 'voz', on: false });
  desligarTudo(); render();
}

function desligarTudo() {
  for (const uid of [...pares.keys()]) fecharPar(uid);
  if (mic) { mic.getTracks().forEach(t => t.stop()); mic = null; } // solta o microfone (some o aviso de gravação do aparelho)
  medidores.delete('eu');
  falando.clear();
}

function alternarMudo() {
  mudo = !mudo;
  mic?.getAudioTracks().forEach(t => { t.enabled = !mudo; });
  render();
}

// Abre conexão com quem está no grupo com a voz ligada; fecha com quem saiu
function sincronizarPares() {
  if (!mic) return;
  const ligados = new Set(grupo.membros.filter(m => m.voz).map(m => m.id));
  for (const uid of [...pares.keys()]) if (!ligados.has(uid)) fecharPar(uid);
  for (const uid of ligados) if (!pares.has(uid)) {
    criarPar(uid); // a oferta sai pelo onnegotiationneeded, só do lado com id menor
  }
}

function criarPar(uid) {
  const pc = new RTCPeerConnection({ iceServers: grupo.ice });
  const audio = new Audio(); audio.autoplay = true; audio.playsInline = true;
  const par = { pc, audio, fazendoOferta: false };
  pares.set(uid, par);
  mic.getTracks().forEach(t => pc.addTrack(t, mic));
  pc.onicecandidate = e => { if (e.candidate) app.send({ t: 'rtc', to: uid, data: { ice: e.candidate } }); };
  pc.ontrack = e => {
    const stream = e.streams[0] || new MediaStream([e.track]);
    audio.srcObject = stream;
    audio.play().catch(() => {});
    medir(uid, stream);
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed') pc.restartIce?.();
    render();
  };
  pc.onnegotiationneeded = () => { if (app.me.id < uid) negociar(uid, par); };
  return par;
}

async function negociar(uid, par) {
  if (par.fazendoOferta) return;
  try {
    par.fazendoOferta = true;
    await par.pc.setLocalDescription();
    app.send({ t: 'rtc', to: uid, data: { sdp: par.pc.localDescription } });
  } catch (e) { console.warn('voz: oferta falhou', e); }
  finally { par.fazendoOferta = false; }
}

function fecharPar(uid) {
  const par = pares.get(uid); if (!par) return;
  par.pc.close(); par.audio.srcObject = null;
  pares.delete(uid); medidores.delete(uid); falando.delete(uid);
}

// Quem está falando: mede o volume de cada voz
function medir(uid, stream) {
  if (!audioCtx) return;
  try {
    const src = audioCtx.createMediaStreamSource(stream);
    const an = audioCtx.createAnalyser(); an.fftSize = 512;
    src.connect(an);
    medidores.set(uid, an);
  } catch { /* sem medidor: só não mostra o ícone */ }
}
const buf = new Uint8Array(512);
function medirFala() {
  for (const [uid, an] of medidores) {
    an.getByteTimeDomainData(buf);
    let soma = 0; for (let i = 0; i < an.fftSize; i++) { const v = (buf[i] - 128) / 128; soma += v * v; }
    const alto = Math.sqrt(soma / an.fftSize) > 0.04 && !(uid === 'eu' && mudo);
    const id = uid === 'eu' ? app.me?.id : uid;
    if (alto) falando.add(id); else falando.delete(id);
  }
}

// Caixinha da conversa (aparece só sentado com mais alguém)
function render() {
  dispatchEvent(new CustomEvent('voz', { detail: !!mic })); // a música abaixa durante a conversa
  const el = $('#voz'); if (!el) return;
  const outros = grupo.membros;
  if (!outros.length && !mic) { el.hidden = true; return; }
  el.hidden = false;
  const nomes = l => l.map(m => m.name).join(', ');
  if (!mic) {
    const naConversa = outros.filter(m => m.voz);
    el.innerHTML = '';
    const p = document.createElement('div'); p.className = 'voz-txt';
    const onde = grupo.lugar === 'salao' ? '🏛️ No Salão com você' : '🪑 Aqui com você';
    p.textContent = naConversa.length ? `🎙️ ${nomes(naConversa)} está${naConversa.length > 1 ? 'ão' : ''} conversando por voz` : `${onde}: ${nomes(outros)}`;
    const b = document.createElement('button'); b.className = 'primary';
    b.textContent = ligando ? 'Abrindo o microfone…' : '🎙️ Conversar por voz'; b.disabled = ligando;
    b.onclick = ligar;
    el.append(p, b);
    return;
  }
  const naConversa = outros.filter(m => m.voz);
  const conectados = naConversa.filter(m => ['connected', 'completed'].includes(pares.get(m.id)?.pc.connectionState));
  el.innerHTML = '';
  const p = document.createElement('div'); p.className = 'voz-txt';
  p.textContent = !naConversa.length ? '🎙️ Microfone ligado. Esperando alguém entrar na conversa…'
    : conectados.length ? `🔴 Conversando com ${nomes(conectados)}` + (conectados.length < naConversa.length ? ' (conectando os outros…)' : '')
    : `⏳ Conectando com ${nomes(naConversa)}…`;
  const bm = document.createElement('button'); bm.textContent = mudo ? '🔇 Ligar som' : '🎤 Silenciar'; bm.onclick = alternarMudo;
  const bs = document.createElement('button'); bs.textContent = 'Sair da conversa'; bs.onclick = desligar;
  const acoes = document.createElement('div'); acoes.className = 'voz-acoes'; acoes.append(bm, bs);
  el.append(p, acoes);
}
