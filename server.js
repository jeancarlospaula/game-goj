// Servos (jornada de oração em comunidade): servidor multiplayer
// - Serve os arquivos do jogo (pasta public/)
// - WebSocket para posições, chat, missões, fases, cidade, missa e comunidade
// - Persistência em data/db.json, ou no Postgres se houver DATABASE_URL (armazem.js)

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import webpush from 'web-push';
import { SPAWN, isWalkable, isSeat, seatFacing, lotById, lotLiberado, areaAt, tileAt, portaEm, caminhavelCidade } from './public/js/map.js';
import { planta, entraveis, loteDaCena, MOVEIS_CASA } from './public/js/interiores.js';
import {
  BUILDINGS, RECOMPENSAS, MAX_OBRAS_POR_PESSOA, DONO_PAGA_MAX, MUTIRAO_MIN, DESCANSOS_POR_MES, pessoasParaFase, porcentagemDaFase, DIAS_SUMIDO,
  multiplicadorSequencia, tituloDe, MEDALHAS, ACESSORIOS, DECORACOES, metaDoMes,
  PEIXES, RODA_VOLTA_MS, cabineDeBaixo, CORES_CASA,
} from './public/js/city.js';
import { tempoLiturgico, addDias, deIso, dataIso, NOVENA_INICIO } from './public/js/calendario.js';
import { missaNoMomento, momentosDaMissa, DURACAO } from './public/js/missa.js';
import { gerarQuizAutomatico, gerarQuizIA, iaDisponivel } from './quiz.js';
import { criarArmazem } from './armazem.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const TZ = process.env.GAME_TZ || 'America/Sao_Paulo';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const PUBLIC_DIR = path.join(__dirname, 'public');
const LITURGIA_API = 'https://liturgia.up.railway.app/v2/';
// A entrada no jogo é só pelo Google: crie um "ID do cliente OAuth" (aplicativo da Web) e coloque em GOOGLE_CLIENT_ID (.env).
const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
// Se QUIZ_OBRIGATORIO=0, o quiz vale tijolos mas não é exigido para concluir a fase.
const QUIZ_OBRIGATORIO = process.env.QUIZ_OBRIGATORIO !== '0';

// ---------------------------------------------------------------- datas
function today() {
  if (process.env.DATA_TESTE) return process.env.DATA_TESTE; // só para desenvolvimento
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
const fmtHora = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
// Relógio de teste (só para desenvolvimento): HORA_TESTE=9.95 VEL_TESTE=30 npm start
const HORA_TESTE = process.env.HORA_TESTE ? Number(process.env.HORA_TESTE) : null;
const VEL_TESTE = Number(process.env.VEL_TESTE) || 1;
const inicioServidor = Date.now();
function segundosDoDia() {
  if (HORA_TESTE !== null) return (HORA_TESTE * 3600 + ((Date.now() - inicioServidor) / 1000) * VEL_TESTE) % 86400;
  const [h, m, s] = fmtHora.format(new Date()).split(':').map(Number);
  return h * 3600 + m * 60 + s;
}
const ontem = d => dataIso(addDias(deIso(d), -1));
const diasAtras = (d, n) => Array.from({ length: n }, (_, i) => dataIso(addDias(deIso(d), -i)));
const dataDe = ms => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));

// ---------------------------------------------------------------- banco
let db = {
  users: {}, sessions: {}, progress: {}, completed: [], mural: {}, buildings: {}, quiz: {},
  descanso: {}, lembretes: {}, intencoes: [], rezasDia: {}, parabens: {}, novena: {}, missaRecompensa: {},
  metas: {}, config: {}, pesca: {}, pescaMes: {}, confissao: {},
  chat: [], chatSeq: 0,
  ranking: {}, // { semana: { 'AAAA-MM-DD' (domingo): { uid: { n, at } } }, mes: { 'AAAA-MM': {...} } }
  chamadas: {}, // uid de quem sumiu -> [{ de: uid, at: ms }] (chamado no WhatsApp)
  fasesDia: {}, // data -> { precisa, total, bonus, pagos: [uid], perfeito }
  push: {}, // uid -> inscrições de notificação (Web Push) de cada aparelho
};
// Se não conseguir ler os dados, o servidor NÃO sobe: começar vazio apagaria tudo na primeira gravação
const armazem = await criarArmazem({ dataDir: DATA_DIR, databaseUrl: (process.env.DATABASE_URL || '').trim() }).catch(e => {
  console.error('❌ Não consegui conectar ao banco de dados:', e.message || e.code || String(e), '(confira DATABASE_URL)'); process.exit(1);
});
// Deploy sem perder nada: o Render liga o servidor novo antes de desligar o antigo. O novo só lê os dados
// depois que o antigo gravou tudo e largou o comando; enquanto isso, responde "atualizando" e os jogadores reconectam sozinhos.
const INSTANCIA = `${process.env.RENDER_INSTANCE_ID || process.env.HOSTNAME || 'srv'}-${process.pid}-${crypto.randomBytes(3).toString('hex')}`;
const PAGINA_ATUALIZANDO = '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="3"><meta name="viewport" content="width=device-width">' +
  '<title>Atualizando…</title><body style="font-family:system-ui;background:#2b1d12;color:#ffe9b0;display:grid;place-items:center;height:100vh;margin:0;text-align:center">' +
  '<div><p style="font-size:40px;margin:0">🙏</p><p>Atualizando o jogo…<br>Volta sozinho em alguns segundos.</p></div>';
async function esperarServidorAnterior() {
  let outro = await armazem.outroVivo(INSTANCIA, 30);
  if (!outro) return;
  console.log(`  ⏳ O servidor anterior ainda está no comando: esperando ele gravar e sair…`);
  const temp = http.createServer((req, res) => {
    if (req.url.startsWith('/healthz')) { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{"ok":true,"aguardando":true}'); }
    res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8', 'Retry-After': '3', 'Cache-Control': 'no-store' });
    res.end(PAGINA_ATUALIZANDO);
  });
  temp.on('upgrade', (req, socket) => socket.destroy()); // WebSocket: recusa; o jogo tenta de novo sozinho
  await new Promise((ok, erro) => temp.once('error', erro).listen(PORT, '0.0.0.0', ok));
  const limite = Date.now() + 90_000;
  while (outro && Date.now() < limite) {
    await new Promise(r => setTimeout(r, 1000));
    outro = await armazem.outroVivo(INSTANCIA, 30).catch(() => outro);
  }
  if (outro) console.warn('  ⚠️  O servidor anterior não saiu em 90 s: assumindo mesmo assim (as gravações dele passam a ser recusadas).');
  temp.closeAllConnections();
  await new Promise(r => temp.close(r));
}
try {
  await esperarServidorAnterior();
  const salvo = await armazem.carregar();
  await armazem.assumir(INSTANCIA);
  if (salvo) db = { ...db, ...salvo };
  console.log(`  💾 Dados em ${armazem.nome}${salvo ? '' : ' (vazio: começando do zero)'}`);
} catch (e) {
  console.error('❌ Não consegui ler os dados do jogo:', e.message); process.exit(1);
}

// Gravação: espera um instante para juntar várias mudanças; nunca duas gravações ao mesmo tempo; se falhar, tenta de novo
let saveTimer = null, gravando = null, pendente = false;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(gravarAgora, 400);
}
function gravarAgora() {
  clearTimeout(saveTimer); saveTimer = null;
  if (gravando) { pendente = true; return gravando; }
  gravando = (async () => {
    do {
      pendente = false;
      try { await armazem.gravar(db, INSTANCIA); }
      catch (e) {
        if (e.code === 'NAO_SOU_DONO') { console.error('❌ Um servidor mais novo assumiu os dados: este para de gravar e sai.'); process.exit(1); }
        console.error('Falha ao gravar os dados (tento de novo em 5 s):', e.message); pendente = true; await new Promise(r => setTimeout(r, 5000)); }
    } while (pendente);
  })().finally(() => { gravando = null; });
  return gravando;
}
// De 12 em 12 horas, uma consulta leve mantém o banco acordado mesmo se ninguém jogar por dias
setInterval(() => armazem.tocar().catch(e => console.error('Falha ao tocar o banco:', e.message)), 12 * 3600 * 1000).unref();
// Batimento: a cada 10 s avisa que este servidor está no comando (o servidor de um próximo deploy espera por isso)
setInterval(async () => {
  try {
    if (await armazem.batimento(INSTANCIA)) return;
    if (await armazem.outroVivo(INSTANCIA, 30)) { console.error('❌ Outro servidor assumiu os dados: este sai.'); process.exit(1); }
    await armazem.assumir(INSTANCIA); // banco ainda sem a linha (nada gravado) ou comando largado: assume
  } catch (e) { console.error('Falha no batimento do banco:', e.message); }
}, 10_000).unref();
// Ao desligar (ex.: nova versão no Render), grava o que estiver pendente, larga o comando e sai
let saindo = false;
for (const sinal of ['SIGTERM', 'SIGINT']) process.on(sinal, async () => {
  if (saindo) return; saindo = true;
  setTimeout(() => process.exit(1), 9000).unref();
  if (saveTimer || gravando) await gravarAgora();
  await armazem.liberar(INSTANCIA).catch(e => console.error('Falha ao largar o comando:', e.message));
  await armazem.fechar().catch(() => {});
  process.exit(0);
});

const newId = () => crypto.randomBytes(8).toString('hex');
const norm = s => String(s || '').trim().replace(/\s+/g, ' ');
const keyName = s => norm(s).toLocaleLowerCase('pt-BR');
function novoCodigo() {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c;
  do { c = Array.from({ length: 6 }, () => letras[crypto.randomInt(letras.length)]).join(''); }
  while (Object.values(db.users).some(u => u.codigo === c));
  return c;
}
// completa campos novos em contas antigas
function migrarUsuario(u) {
  u.codigo ||= novoCodigo();
  u.stats ||= {};
  u.itens ||= [];
  u.album ||= {};
  u.medalhas ||= [];
  u.avisos ||= [];
  u.bricks ||= 0;
}
Object.values(db.users).forEach(migrarUsuario);

function findUserByName(name) {
  const k = keyName(name);
  return Object.values(db.users).find(u => keyName(u.name) === k);
}

function sanitizeAvatar(a = {}, u) {
  const pick = (v, max) => (Number.isInteger(v) && v >= 0 && v < max ? v : 0);
  const av = { skin: pick(a.skin, 6), hair: pick(a.hair, 8), style: pick(a.style, 8), shirt: pick(a.shirt, 10), pants: pick(a.pants, 5), roupa: pick(a.roupa, 4) };
  if (u?.avatar?.acc && u.itens?.includes(u.avatar.acc)) av.acc = u.avatar.acc;
  return av;
}

// ---------------------------------------------------------------- login com Google
// Confere o "ID token" que o botão do Google entrega: assinatura (chaves públicas do Google), emissor, destinatário e validade.
let chavesGoogle = { keys: null, ate: 0 };
async function buscarChavesGoogle(forcar = false) {
  if (process.env.GOOGLE_CERTS_FILE) return JSON.parse(fs.readFileSync(process.env.GOOGLE_CERTS_FILE, 'utf8')).keys; // só para testes
  if (!forcar && chavesGoogle.keys && Date.now() < chavesGoogle.ate) return chavesGoogle.keys;
  const res = await fetch('https://www.googleapis.com/oauth2/v3/certs', { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error('não consegui buscar as chaves do Google');
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') || '')?.[1]) || 3600;
  chavesGoogle = { keys: (await res.json()).keys, ate: Date.now() + maxAge * 1000 };
  return chavesGoogle.keys;
}
const b64url = str => Buffer.from(String(str).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
async function verificarTokenGoogle(token) {
  if (!GOOGLE_CLIENT_ID) throw new Error('O login com Google não está configurado neste servidor.');
  const partes = String(token || '').split('.');
  if (partes.length !== 3) throw new Error('Token inválido.');
  let header, dados;
  try { header = JSON.parse(b64url(partes[0])); dados = JSON.parse(b64url(partes[1])); } catch { throw new Error('Token inválido.'); }
  if (header.alg !== 'RS256') throw new Error('Token inválido.');
  let jwk = (await buscarChavesGoogle()).find(k => k.kid === header.kid);
  if (!jwk) jwk = (await buscarChavesGoogle(true)).find(k => k.kid === header.kid); // o Google troca as chaves de tempos em tempos
  if (!jwk) throw new Error('Token inválido.');
  const ok = crypto.verify('RSA-SHA256', Buffer.from(`${partes[0]}.${partes[1]}`), crypto.createPublicKey({ key: jwk, format: 'jwk' }), b64url(partes[2]));
  if (!ok) throw new Error('Assinatura inválida.');
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(dados.iss)) throw new Error('Emissor inválido.');
  if (dados.aud !== GOOGLE_CLIENT_ID) throw new Error('Este login não é deste jogo.');
  if (!dados.exp || dados.exp * 1000 < Date.now() - 60000) throw new Error('O login expirou. Tente de novo.');
  if (dados.email_verified === false) throw new Error('O e-mail dessa conta Google não está verificado.');
  return dados;
}
const cadastrosGoogle = new Map(); // ticket -> { sub, email, nome, ate } (aguardando a pessoa escolher nome e personagem)

// ---------------------------------------------------------------- cenas: a cidade e os interiores das construções
function plantaDaCena(cena) {
  const lotId = loteDaCena(cena);
  if (!lotId) return null;
  const b = db.buildings[lotId];
  return b?.done ? planta(b.type, b.moveis) : null;
}
// presépio montado na praça (recalculado a cada 10 s: conta as rezas da novena)
let presepioCache = { em: 0, v: null };
const presepioAgora = () => { const t = Date.now(); if (t - presepioCache.em > 10000) presepioCache = { em: t, v: presepio(today()) }; return presepioCache.v; };
const caminhavelEm = (cena, x, y) => (cena === 'cidade' ? caminhavelCidade(x, y, db.buildings, presepioAgora()) : !!plantaDaCena(cena)?.walk(x, y));
const assentoEm = (cena, x, y) => (cena === 'cidade' ? isSeat(x, y) : !!plantaDaCena(cena)?.seat(x, y));
const direcaoAssentoEm = (cena, x, y) => (cena === 'cidade' ? seatFacing(x, y) : plantaDaCena(cena)?.seatFacing(x, y) ?? 0);
// ---------------------------------------------------------------- voz: quem senta no mesmo banco, sofá ou mesa conversa pelo microfone
// O áudio vai direto de um aparelho para o outro (WebRTC); o servidor só apresenta um ao outro e não ouve nada.
// Banco de igreja (p) fica de fora. Cadeira só conta se estiver encostada numa mesa.
const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];
if (process.env.TURN_URL) ICE_SERVERS.push({ urls: process.env.TURN_URL, username: process.env.TURN_USER || '', credential: process.env.TURN_PASS || '' });
function grupoDeVoz(cena, x0, y0) {
  const tile = cena === 'cidade' ? tileAt : plantaDaCena(cena)?.tile;
  if (!tile) return null;
  const t0 = tile(x0, y0);
  if (!'nso'.includes(t0) || t0 === '') return null;
  // de um assento anda para assentos iguais; cadeiras e mesas se ligam (a cadeira precisa chegar a uma mesa)
  const passa = (de, para) => (de === 'o' || de === 'T' ? para === 'T' || para === 'o' : para === de);
  const vistos = new Set([x0 + ',' + y0]), fila = [[x0, y0]];
  let chave = x0 + ',' + y0, temMesa = false;
  while (fila.length && vistos.size < 80) {
    const [x, y] = fila.shift(), t = tile(x, y);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny, nt = tile(nx, ny);
      if (vistos.has(k) || !passa(t, nt)) continue;
      vistos.add(k); fila.push([nx, ny]);
      if (nt === 'T') temMesa = true;
      if (ny < +chave.split(',')[1] || (ny === +chave.split(',')[1] && nx < +chave.split(',')[0])) chave = k;
    }
  }
  if (t0 === 'o' && !temMesa) return null;
  return cena + '|' + chave;
}
const noSalao = c => (c.cena || 'cidade') === 'cidade' && areaAt(c.x, c.y).id === 'salao';
// Recalcula os grupos e avisa só quem mudou
function atualizarVoz() {
  const grupos = new Map();
  for (const [ws, c] of conns) {
    // sentado no mesmo móvel, na mesma cabine da roda gigante ou no mesmo píer do lago
    c.grupoVoz = !c.uid ? null
      : noSalao(c) ? 'sala|salao'                       // dentro do Salão Paroquial: todos conversam, sentados ou não
      : c.sit ? grupoDeVoz(c.cena || 'cidade', c.x, c.y)
      : c.atividade?.tipo === 'roda' ? `roda|${c.atividade.lotId}|${c.atividade.cabine}`
      : c.atividade?.tipo === 'pesca' ? `pesca|${c.atividade.lotId}` : null;
    if (!c.grupoVoz) { c.voz = false; continue; }
    if (!grupos.has(c.grupoVoz)) grupos.set(c.grupoVoz, []);
    grupos.get(c.grupoVoz).push([ws, c]);
  }
  for (const [ws, c] of conns) {
    if (!c.uid) continue;
    const outros = c.grupoVoz ? grupos.get(c.grupoVoz).filter(([, o]) => o !== c).map(([, o]) => ({ id: o.uid, name: db.users[o.uid]?.name, voz: !!o.voz })) : [];
    const msg = { t: 'vozGrupo', voz: !!c.voz, membros: outros, lugar: c.grupoVoz === 'sala|salao' ? 'salao' : null };
    const txt = JSON.stringify(msg);
    if (txt !== c.ultimoVoz) { c.ultimoVoz = txt; send(ws, { ...msg, ice: ICE_SERVERS }); }
  }
}
// ---------------------------------------------------------------- roda gigante e lago da pesca
const pertoDoLote = (c, lot) => c.cena === 'cidade' && c.x >= lot.x - 1 && c.x <= lot.x + lot.w && c.y >= lot.y - 1 && c.y <= lot.y + lot.h;
function definirAtividade(ws, c, at) {
  clearTimeout(c.fimAtividade);
  if (!c.atividade && !at) return;
  c.atividade = at;
  c.pesca = null;
  if (at?.tipo === 'roda') c.fimAtividade = setTimeout(() => { if (conns.get(ws) === c) definirAtividade(ws, c, null); }, at.inicio + RODA_VOLTA_MS - Date.now() + 500);
  broadcast({ t: 'atividade', id: c.uid, at });
  atualizarVoz();
}
function sortearPeixe() {
  const lista = Object.entries(PEIXES), total = lista.reduce((s, [, p]) => s + p.peso, 0);
  let r = crypto.randomInt(total);
  for (const [id, p] of lista) { if (r < p.peso) return id; r -= p.peso; }
  return lista[0][0];
}
const naIgrejaDaCidade = c => c.cena === 'cidade' && areaAt(c.x, c.y).id === 'igreja';
// Lugar livre mais próximo de (x0, y0) na cena: ninguém aparece em cima de outra pessoa,
// e nunca no tapete da porta de um interior (pisar nele faz sair)
function lugarLivre(cena, x0, y0, quemVai) {
  const pl = cena === 'cidade' ? null : plantaDaCena(cena);
  const ocupado = (x, y) => { for (const o of conns.values()) if (o !== quemVai && o.uid && o.cena === cena && o.x === x && o.y === y) return true; return false; };
  const serve = (x, y) => caminhavelEm(cena, x, y) && !(pl && pl.tile(x, y) === 'E') && !ocupado(x, y);
  if (serve(x0, y0)) return { x: x0, y: y0 };
  const visto = new Set([`${x0},${y0}`]), fila = [[x0, y0]];
  while (fila.length && visto.size < 400) {
    const [x, y] = fila.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [-1, -1], [1, 1], [-1, 1]]) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (visto.has(k) || !caminhavelEm(cena, nx, ny)) continue;
      visto.add(k);
      if (serve(nx, ny)) return { x: nx, y: ny };
      fila.push([nx, ny]);
    }
  }
  return { x: x0, y: y0 };
}

// Onde a pessoa aparece ao sair de uma construção: na calçada, em frente à porta
function frenteDoLote(lot) {
  for (const [x, y] of [[lot.x + 1, lot.y + lot.h], [lot.x + 2, lot.y + lot.h], [lot.x - 1, lot.y + 1], [lot.x + lot.w, lot.y + 1]]) if (isWalkable(x, y)) return { x, y };
  return { ...SPAWN };
}

// ---------------------------------------------------------------- regras da comunidade
const conns = new Map();     // ws -> { uid, x, y, d, sit }
const online = new Map();    // uid -> ws

function dayProgress(date) { return db.progress[date] || (db.progress[date] = {}); }
const missoesCompletas = p => !!(p?.lectio && p?.terco && (!QUIZ_OBRIGATORIO || p?.quiz));
const ativos = () => Object.values(db.users).filter(u => u.active !== false);
const descansando = (date, uid) => !!db.descanso[date]?.includes(uid);
// quem não entra no jogo há DIAS_SUMIDO dias (48h) não conta para a fase até voltar (não trava o grupo)
const sumido = u => !online.has(u.id) && Date.now() - (u.ultimoAcesso || 0) > DIAS_SUMIDO * 86400000;
// o grupo do dia: ativos, sem descanso e sem estar sumido (quem já cumpriu hoje sempre conta)
const obrigatorios = date => ativos().filter(u => !descansando(date, u.id) && (!sumido(u) || missoesCompletas(db.progress[date]?.[u.id])));
// a fase de hoje: quantos precisam cumprir (escada de porcentagens) e quantos já cumpriram
function faseDoDia(t = today()) {
  const grupo = obrigatorios(t);
  const prog = db.progress[t] || {};
  const anteriores = db.completed.filter(d => d < t).length;
  const cumpriram = grupo.filter(u => missoesCompletas(prog[u.id])).length;
  return { grupo, total: grupo.length, cumpriram, precisa: pessoasParaFase(anteriores, grupo.length), pct: porcentagemDaFase(anteriores) };
}
const festaHoje = date => { const p = db.config.padroeiro; return !!(p?.dia && p?.mes && date.slice(5) === `${String(p.mes).padStart(2, '0')}-${String(p.dia).padStart(2, '0')}`); };

function userTotals() {
  const totals = {};
  for (const day of Object.values(db.progress)) {
    for (const [uid, p] of Object.entries(day)) if (missoesCompletas(p)) totals[uid] = (totals[uid] || 0) + 1;
  }
  return totals;
}

// dias seguidos com a fase concluída, terminando em `date`
function sequenciaAte(date) {
  const feitos = new Set(db.completed);
  let n = 0, d = date;
  while (feitos.has(d)) { n++; d = ontem(d); }
  return n;
}
function sequenciaAtual(date) { return db.completed.includes(date) ? sequenciaAte(date) : sequenciaAte(ontem(date)); }

// dias seguidos da pessoa (missões cumpridas ou dia de descanso)
function sequenciaPessoal(uid, date) {
  const ok = d => missoesCompletas(db.progress[d]?.[uid]) || descansando(d, uid);
  let d = ok(date) ? date : ontem(date), n = 0;
  while (ok(d) && n < 1000) { n++; d = ontem(d); }
  return n;
}

function award(uid, n, { ranking = true } = {}) {
  const u = db.users[uid];
  if (!u || !(n > 0)) return;
  u.bricks = (u.bricks || 0) + Math.round(n);
  if (ranking) registrarGanho(uid, Math.round(n));
}

// ---------------------------------------------------------------- ranking de tijolos (semana e mês)
// Conta os tijolos ganhos (não as devoluções). Empate: fica na frente quem chegou primeiro ao total.
const domingoDe = t => { const d = new Date(t + 'T12:00:00Z'); return new Date(d.getTime() - d.getUTCDay() * 86400000).toISOString().slice(0, 10); };
const chavesRanking = (t = today()) => ({ semana: domingoDe(t), mes: t.slice(0, 7) });
function registrarGanho(uid, n) {
  const agora = Date.now();
  for (const [tipo, chave] of Object.entries(chavesRanking())) {
    const tab = db.ranking[tipo] ||= {};
    const r = (tab[chave] ||= {})[uid] ||= { n: 0, at: agora };
    r.n += n; r.at = agora; // "at" = quando chegou ao total atual
    for (const velho of Object.keys(tab).sort().slice(0, -3)) delete tab[velho]; // guarda só os últimos períodos
  }
}
function listaRanking(tipo, chave) {
  return Object.entries(db.ranking[tipo]?.[chave] || {}).filter(([id]) => db.users[id])
    .map(([id, r]) => ({ id, n: r.n, at: r.at })).sort((a, b) => b.n - a.n || a.at - b.at);
}
// Carga inicial (uma vez): o ranking começou depois do jogo, então a semana e o mês em que ele foi criado
// começam com tudo o que cada um já juntou: tijolos de agora + o que já gastou (obras, loja, decoração, móveis).
// Empate: quem entrou no jogo primeiro fica na frente.
function semearRanking() {
  if (db.config.rankingSemeado) return;
  const gasto = {};
  const soma = (uid, n) => { if (uid && n > 0) gasto[uid] = (gasto[uid] || 0) + n; };
  for (const b of Object.values(db.buildings)) {
    for (const [uid, ct] of Object.entries(b.contributors || {})) soma(uid, ct.amount || 0);
    for (const it of b.decor || []) soma(b.ownerId, DECORACOES[it]?.custo || 0);
    for (const it of b.moveis || []) soma(b.ownerId, MOVEIS_CASA[it]?.custo || 0); // quem deu de presente não fica registrado: conta para o dono
  }
  const k = chavesRanking();
  for (const u of Object.values(db.users)) {
    for (const it of u.itens || []) soma(u.id, ACESSORIOS[it]?.custo || 0);
    const total = (u.bricks || 0) + (gasto[u.id] || 0);
    if (total <= 0) continue;
    for (const [tipo, chave] of Object.entries(k)) {
      const per = (db.ranking[tipo] ||= {})[chave] ||= {};
      per[u.id] = { n: total, at: u.createdAt || 0 }; // os tijolos ganhos desde a atualização já estão em u.bricks
    }
  }
  db.config.rankingSemeado = { em: Date.now(), semana: k.semana, mes: k.mes };
  save();
  console.log('  🏆 Ranking começou com os tijolos de cada um até agora.');
}
semearRanking();

// "Visto por último" de quem ainda não tem: um horário aleatório entre 12h e 14h atrás
const vistoAleatorio = () => Date.now() - Math.round((12 + Math.random() * 2) * 3600000);
// Migração da escada das fases (uma vez): os dias concluídos antes da escada (todos cumpriram) contam como dias perfeitos.
if (!db.config.escadaFases) {
  for (const u of Object.values(db.users)) if (!u.ultimoAcesso) u.ultimoAcesso = vistoAleatorio();
  for (const d of db.completed) db.fasesDia[d] ||= { antiga: true, perfeito: true, pagos: [] };
  db.config.escadaFases = Date.now();
  save();
}
// Correção (uma vez): a primeira versão da migração acima pôs "agora" em quem não tinha último acesso.
// Quem ficou com esse horário e não entrou desde então recebe o horário aleatório de 12h a 14h atrás.
if (!db.config.vistoAleatorio) {
  const marco = db.config.escadaFases;
  for (const u of Object.values(db.users)) {
    if (!u.ultimoAcesso || (marco && u.ultimoAcesso <= marco && marco - u.ultimoAcesso < 5000)) u.ultimoAcesso = vistoAleatorio();
  }
  db.config.vistoAleatorio = Date.now();
  save();
}

function rankingAtual() {
  const k = chavesRanking(), t = today();
  const semanaPassada = dataIso(addDias(deIso(k.semana), -7));
  const mesPassado = dataIso(addDias(deIso(t.slice(0, 8) + '01'), -1)).slice(0, 7);
  return {
    semana: listaRanking('semana', k.semana), mes: listaRanking('mes', k.mes), inicioSemana: k.semana, mesAtual: k.mes,
    semanaPassada: listaRanking('semana', semanaPassada).slice(0, 3), mesPassado: listaRanking('mes', mesPassado).slice(0, 3),
  };
}

function notificar(uid, text) {
  const ws = online.get(uid);
  if (ws) send(ws, { t: 'toast', text });
  else {
    const u = db.users[uid]; if (u) { u.avisos.push(text); u.avisos = u.avisos.slice(-10); }
    enviarPush(uid, text); // fora do jogo: avisa no celular (se a pessoa ativou)
  }
}

// ---------------------------------------------------------------- notificações no celular (Web Push)
// Chaves VAPID nas variáveis de ambiente (gere com: npx web-push generate-vapid-keys)
const VAPID_PUBLIC_KEY = (process.env.VAPID_PUBLIC_KEY || '').trim();
const VAPID_PRIVATE_KEY = (process.env.VAPID_PRIVATE_KEY || '').trim();
const PUSH_ATIVO = !!(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY);
if (PUSH_ATIVO) webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'https://game.gojcoracaodemaria.com', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
const PUSH_POR_PESSOA = 5; // aparelhos
async function enviarPush(uid, texto) {
  const lista = PUSH_ATIVO && db.push[uid];
  if (!lista?.length) return;
  const corpo = JSON.stringify({ title: 'Servos', body: texto, tag: 'servos-' + Date.now() });
  await Promise.all(lista.map(async sub => {
    try { await webpush.sendNotification(sub, corpo, { TTL: 12 * 3600 }); }
    catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) { // aparelho desinscrito: esquece
        db.push[uid] = (db.push[uid] || []).filter(x => x.endpoint !== sub.endpoint);
        if (!db.push[uid].length) delete db.push[uid];
        save();
      } else console.warn('push falhou:', e.statusCode || e.message);
    }
  }));
}
function inscricaoValida(sub) {
  return sub && typeof sub.endpoint === 'string' && /^https:\/\//.test(sub.endpoint) && sub.endpoint.length < 1000
    && typeof sub.keys?.p256dh === 'string' && typeof sub.keys?.auth === 'string' && sub.keys.p256dh.length < 200 && sub.keys.auth.length < 100;
}

// ---------------------------------------------------------------- estatísticas, medalhas e álbum
function estatisticas(uid) {
  let lectios = 0, tercos = 0, quizPerfeito = 0, viaSacra = 0;
  const novenaPorAno = {};
  for (const [date, day] of Object.entries(db.progress)) {
    const p = day[uid]; if (!p) continue;
    if (p.lectio) lectios++;
    if (p.terco) tercos++;
    if (p.quiz?.score === 5) quizPerfeito++;
    if (p.viaSacra) viaSacra++;
    if (p.novena) { const ano = date.slice(0, 4); novenaPorAno[ano] = (novenaPorAno[ano] || 0) + 1; }
  }
  let obras = 0, doados = 0;
  for (const b of Object.values(db.buildings)) { const c = b.contributors?.[uid]; if (c) { obras++; doados += c.amount; } }
  const u = db.users[uid];
  return {
    lectios, tercos, quizPerfeito, viaSacra, novena: Math.max(0, ...Object.values(novenaPorAno)),
    obras, doados, missas: u.stats.missas || 0, intencoes: u.stats.intencoes || 0,
    lembretesOk: u.stats.lembretesOk || 0, convites: u.stats.convites || 0,
    sequencia: sequenciaPessoal(uid, today()),
  };
}
function medalhasGanhas(st) {
  const ok = {
    semana: st.sequencia >= 7, mes: st.sequencia >= 30, lectio30: st.lectios >= 30, terco50: st.tercos >= 50,
    quiz5: st.quizPerfeito >= 5, missa10: st.missas >= 10, obras5: st.obras >= 5, construtor: st.doados >= 200,
    intercessor: st.intencoes >= 20, lembrete: st.lembretesOk >= 5, convite: st.convites >= 1, novena: st.novena >= 9, viasacra: st.viaSacra >= 5,
  };
  return MEDALHAS.filter(m => ok[m.id]).map(m => m.id);
}
function checarMedalhas(uid) {
  const u = db.users[uid]; if (!u) return;
  const novas = medalhasGanhas(estatisticas(uid)).filter(id => !u.medalhas.includes(id));
  for (const id of novas) {
    u.medalhas.push(id);
    const m = MEDALHAS.find(x => x.id === id);
    broadcast({ t: 'toast', text: `${m.emoji} ${u.name} ganhou a medalha “${m.nome}”!` });
  }
  if (novas.length) save();
}

// ---------------------------------------------------------------- fase do dia
function aoCumprirMissoes(uid) {
  const t = today();
  const p = db.progress[t]?.[uid];
  if (!missoesCompletas(p) || p.cumpriu) return;
  p.cumpriu = true;
  const u = db.users[uid];
  // quem lembrou ganha
  for (const de of db.lembretes[t]?.[uid] || []) {
    award(de, RECOMPENSAS.lembrete);
    const q = db.users[de];
    if (q) { q.stats.lembretesOk = (q.stats.lembretesOk || 0) + 1; notificar(de, `💛 ${u.name} cumpriu a missão depois do seu lembrete: +${RECOMPENSAS.lembrete} 🧱`); checarMedalhas(de); }
  }
  // quem chamou no WhatsApp ganha, se a pessoa voltou e cumpriu dentro do prazo
  const prazo = Date.now() - RECOMPENSAS.chamarSumidoDias * 86400000;
  const chamaram = (db.chamadas[uid] || []).filter(c => c.at >= prazo);
  for (const de of new Set(chamaram.map(c => c.de))) {
    const q = db.users[de]; if (!q) continue;
    award(de, RECOMPENSAS.chamarSumido);
    notificar(de, `📲 ${u.name} voltou e cumpriu a missão depois que você chamou no WhatsApp: +${RECOMPENSAS.chamarSumido} 🧱`);
  }
  delete db.chamadas[uid];
  // álbum do dia
  getLiturgia().then(lit => {
    u.album[t] = { titulo: lit?.liturgia || 'Dia de oração', cor: lit?.cor || null, ref: lit?.leituras?.evangelho?.[0]?.referencia || null };
    save();
  }).catch(() => { u.album[t] = { titulo: 'Dia de oração' }; save(); });
  // convite: quando o convidado completa os primeiros dias, os dois ganham
  if (u.invitedBy && !u.conviteOk && (userTotals()[uid] || 0) >= RECOMPENSAS.conviteDias) {
    const quem = db.users[u.invitedBy];
    u.conviteOk = true;
    award(uid, RECOMPENSAS.convite);
    if (quem) {
      award(quem.id, RECOMPENSAS.convite);
      quem.stats.convites = (quem.stats.convites || 0) + 1;
      notificar(quem.id, `✉️ ${u.name}, que você convidou, já é fiel há ${RECOMPENSAS.conviteDias} dias: +${RECOMPENSAS.convite} 🧱 para cada um!`);
      checarMedalhas(quem.id);
    }
    notificar(uid, `✉️ Você completou ${RECOMPENSAS.conviteDias} dias! Você e quem te convidou ganharam +${RECOMPENSAS.convite} 🧱`);
  }
  checarMedalhas(uid);
  save();
}

// Fase: passa quando a parte do grupo pedida pela escada cumpre as missões. Quem cumprir depois, no mesmo dia,
// também ganha o bônus. Se o grupo inteiro cumprir, é dia perfeito: o bônus dobra para todos que cumpriram.
function checkPhase() {
  const t = today();
  const f = faseDoDia(t);
  if (!f.total) return false;
  const prog = db.progress[t] || {};
  let dia = db.fasesDia[t];
  let nova = false;
  if (!db.completed.includes(t)) {
    if (f.cumpriram < f.precisa) return false;
    db.completed.push(t);
    const seq = sequenciaAte(t);
    const mult = multiplicadorSequencia(seq) * (festaHoje(t) ? RECOMPENSAS.festa : 1);
    dia = db.fasesDia[t] = { precisa: f.precisa, total: f.total, bonus: Math.round(f.precisa * RECOMPENSAS.faseMembro * mult), mult, seq, pagos: [], perfeito: false };
    nova = true;
  }
  if (!dia) return false; // dia concluído antes da escada (já foi pago)
  // bônus para quem cumpriu (na hora da fase ou depois)
  const cumpriram = Object.values(db.users).filter(u => missoesCompletas(prog[u.id]));
  for (const u of cumpriram) if (!dia.pagos.includes(u.id)) {
    dia.pagos.push(u.id);
    award(u.id, dia.bonus);
    if (!nova) notificar(u.id, `🌸 A fase de hoje já tinha passado, e você também ganhou o bônus: +${dia.bonus} 🧱`);
  }
  const perfeitoAgora = !dia.perfeito && f.cumpriram === f.total;
  if (perfeitoAgora) {
    dia.perfeito = true;
    const extra = Math.round(dia.bonus * (RECOMPENSAS.diaPerfeito - 1));
    for (const id of dia.pagos) award(id, extra);
    dia.extraPerfeito = extra;
  }
  save();
  const phase = db.completed.filter(d => d < t).length + 1;
  if (nova) {
    broadcast({ t: 'celebrate', phase, bonus: dia.bonus, seq: dia.seq, mult: dia.mult, membros: f.cumpriram, precisa: f.precisa, total: f.total, perfeito: dia.perfeito, extra: dia.extraPerfeito || 0 });
    checkMeta();
  } else if (perfeitoAgora) {
    broadcast({ t: 'perfeito', phase, extra: dia.extraPerfeito, total: f.total });
  }
  return nova || perfeitoAgora;
}

// ---------------------------------------------------------------- meta do mês e presépio
function progressoMeta(mes, tipo) {
  let n = 0;
  if (tipo === 'tercos' || tipo === 'lectios') {
    const campo = tipo === 'tercos' ? 'terco' : 'lectio';
    for (const [date, day] of Object.entries(db.progress)) if (date.startsWith(mes)) for (const p of Object.values(day)) if (p[campo]) n++;
  } else if (tipo === 'missas') {
    for (const [date, day] of Object.entries(db.missaRecompensa)) if (date.startsWith(mes)) n += Object.keys(day).length;
  } else if (tipo === 'obras') {
    for (const b of Object.values(db.buildings)) if (b.done && b.completedAt && dataDe(b.completedAt).startsWith(mes)) n++;
  }
  return n;
}
function metaAtual() {
  const mes = today().slice(0, 7);
  const m = metaDoMes(mes, ativos().length);
  return { ...m, mes, progresso: progressoMeta(mes, m.tipo), concluida: db.metas[mes]?.concluida || null };
}
function checkMeta() {
  const m = metaAtual();
  if (m.concluida || m.progresso < m.alvo) return;
  db.metas[m.mes] = { concluida: today(), texto: m.texto };
  for (const u of ativos()) award(u.id, RECOMPENSAS.metaMes);
  save();
  broadcast({ t: 'meta', texto: m.texto, bonus: RECOMPENSAS.metaMes });
}

function anoDaNovena(date) { return date.slice(5, 7) === '01' ? String(Number(date.slice(0, 4)) - 1) : date.slice(0, 4); }
function presepio(date) {
  const lit = tempoLiturgico(date);
  const ano = anoDaNovena(date);
  const mes = date.slice(5, 7);
  const dia = Number(date.slice(8)), ateReis = mes === '01' && dia <= 6;
  // fica na praça o Advento inteiro e o Natal até o dia de Santos Reis (6 de janeiro), já com todas as figuras;
  // o Menino chega no Natal e os Reis Magos no dia 6. A novena é uma missão à parte (dá tijolos), não monta o presépio.
  if (lit.id !== 'advento' && !(lit.id === 'natal' && (mes === '12' || ateReis))) return null;
  return { pecas: 9, menino: lit.id === 'natal', reis: !!lit.reis || (ateReis && dia === 6), antesDaNovena: lit.id === 'advento' && (mes !== '12' || dia < NOVENA_INICIO), hoje: lit.novena ? (db.novena[ano]?.[lit.novena]?.length || 0) : null };
}

function resumoSemana(date) {
  const dias = diasAtras(date, 7);
  let tercos = 0, lectios = 0, quizzes = 0, missas = 0;
  for (const d of dias) {
    for (const p of Object.values(db.progress[d] || {})) { if (p.terco) tercos++; if (p.lectio) lectios++; if (p.quiz) quizzes++; }
    missas += Object.keys(db.missaRecompensa[d] || {}).length;
  }
  const fases = db.completed.filter(d => dias.includes(d)).length;
  const obras = Object.values(db.buildings).filter(b => b.done && b.completedAt && dias.includes(dataDe(b.completedAt))).length;
  const intencoes = db.intencoes.filter(i => dias.includes(i.date)).length;
  return { tercos, lectios, quizzes, missas, fases, obras, intencoes };
}

function buildState() {
  const t = today();
  const prog = db.progress[t] || {};
  const totals = userTotals();
  const niver = t.slice(5);
  const members = Object.values(db.users)
    .sort((a, b) => a.createdAt - b.createdAt)
    .map(u => ({
      id: u.id, name: u.name, avatar: u.avatar, isAdmin: !!u.isAdmin,
      active: u.active !== false, online: online.has(u.id),
      lectio: !!prog[u.id]?.lectio, terco: !!prog[u.id]?.terco, quiz: prog[u.id]?.quiz ? prog[u.id].quiz.score : null,
      novena: !!prog[u.id]?.novena, viaSacra: !!prog[u.id]?.viaSacra,
      done: missoesCompletas(prog[u.id]), total: totals[u.id] || 0, bricks: u.bricks || 0,
      titulo: tituloDe(totals[u.id] || 0), descansando: descansando(t, u.id),
      aniversarioHoje: u.aniversario === niver, parabens: (db.parabens[t]?.[u.id] || []).length,
      ultimoAcesso: u.ultimoAcesso || null, avisos: !!db.push[u.id]?.length,
      sumido: sumido(u) && !missoesCompletas(prog[u.id]),
      chamadoPor: sumido(u) ? (db.chamadas[u.id] || []).filter(c => Date.now() - c.at < RECOMPENSAS.chamarSumidoIntervalo * 86400000).map(c => c.de) : [],
    }));
  const fd = faseDoDia(t);
  const completed = [...db.completed].sort();
  const muralSemana = diasAtras(t, 7).flatMap(d => (db.mural[d] || []).map(e => ({ ...e, data: d })));
  return {
    today: t,
    phase: completed.filter(d => d < t).length + 1,
    todayComplete: completed.includes(t),
    completedCount: completed.length,
    history: completed.slice(-60),
    perfeitos: completed.slice(-60).filter(d => db.fasesDia[d]?.perfeito),
    diasPerfeitos: completed.filter(d => db.fasesDia[d]?.perfeito).length,
    faseHoje: { precisa: fd.precisa, total: fd.total, cumpriram: fd.cumpriram, pct: fd.pct, perfeito: !!db.fasesDia[t]?.perfeito, bonus: db.fasesDia[t]?.bonus ?? null },
    members,
    ranking: rankingAtual(),
    mural: db.mural[t] || [],
    muralSemana: muralSemana.slice(0, 60),
    buildings: db.buildings,
    quizObrigatorio: QUIZ_OBRIGATORIO,
    sequencia: sequenciaAtual(t),
    meta: metaAtual(),
    presepio: presepio(t),
    festa: festaHoje(t),
    padroeiro: db.config.padroeiro || null,
    resumoSemana: resumoSemana(t),
    lembretes: db.lembretes[t] || {},
    parabensDe: db.parabens[t] || {},
    intencoesRecentes: db.intencoes.filter(i => diasAtras(t, 14).includes(i.date)).length,
    pescaMes: db.pescaMes[t.slice(0, 7)]?.n || 0,
    tz: TZ,
    now: Date.now(), // relógio oficial: missa e dia/noite iguais para todos
  };
}

// ---------------------------------------------------------------- rede
function send(ws, msg) { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); }
function broadcast(msg, except) {
  const s = JSON.stringify(msg);
  for (const ws of conns.keys()) if (ws !== except && ws.readyState === 1) ws.send(s);
}
// Histórico do bate-papo: guarda os últimos 7 dias (no máximo 300 mensagens) e entrega as últimas 150 a quem entra
const CHAT_DIAS = 7, CHAT_MAX = 300, CHAT_ENVIA = 150;
function podarChat() {
  const limite = Date.now() - CHAT_DIAS * 86400000;
  db.chat = db.chat.filter(x => x.ts >= limite).slice(-CHAT_MAX);
}
const historicoChat = () => { podarChat(); return db.chat.slice(-CHAT_ENVIA).map(x => ({ n: x.n, id: x.uid, name: x.name, text: x.text, ts: x.ts })); };

function broadcastState() { broadcast({ t: 'state', state: buildState() }); }

function publicPlayer(ws) {
  const c = conns.get(ws); const u = db.users[c.uid];
  return { id: u.id, name: u.name, avatar: u.avatar, x: c.x, y: c.y, d: c.d, s: c.sit ? 1 : 0, cena: c.cena || 'cidade', at: c.atividade || null };
}

function enterGame(ws, user, token) {
  const old = online.get(user.id);
  if (old && old !== ws) { send(old, { t: 'kicked', msg: 'Você entrou em outra janela.' }); old.close(); dropConn(old); }

  const base = isWalkable(user.x, user.y) ? { x: user.x, y: user.y } : SPAWN;
  const { x, y } = lugarLivre('cidade', base.x, base.y, null);
  conns.set(ws, { uid: user.id, x, y, d: user.d || 0, cena: 'cidade' });
  user.ultimoAcesso = Date.now(); save(); // quando entrou
  online.set(user.id, ws);
  checkPhase(); // alguém pode ter ficado sumido desde a última checagem: o grupo do dia diminuiu

  const players = [...conns.keys()].filter(w => w !== ws && conns.get(w)?.uid).map(publicPlayer);
  const avisos = user.avisos.splice(0);
  send(ws, { t: 'welcome', token, me: { id: user.id, name: user.name, avatar: user.avatar, isAdmin: !!user.isAdmin, x, y, d: user.d || 0 }, players, state: buildState(), avisos, chat: historicoChat(), push: PUSH_ATIVO ? VAPID_PUBLIC_KEY : null });
  broadcast({ t: 'join', player: publicPlayer(ws) }, ws);
  broadcastState();
  atualizarVoz(); // pode ter entrado já dentro do Salão
  if (user.isAdmin) enviarDispositivos(ws);
}

// lista "último dispositivo de cada um" só para quem é da coordenação (não vai no estado que todos recebem)
function listaDispositivos() {
  const l = {};
  for (const u of Object.values(db.users)) if (u.dispositivo) l[u.id] = u.dispositivo;
  return l;
}
function enviarDispositivos(alvo = null) {
  const msg = { t: 'dispositivos', lista: listaDispositivos() };
  for (const [w, c] of conns) if ((!alvo || w === alvo) && c?.uid && db.users[c.uid]?.isAdmin) send(w, msg);
}

function dropConn(ws) {
  const c = conns.get(ws);
  conns.delete(ws);
  if (c?.uid && online.get(c.uid) === ws) {
    online.delete(c.uid);
    const u = db.users[c.uid];
    if (u) {
      if (c.cena && c.cena !== 'cidade') { const f = frenteDoLote(lotById(loteDaCena(c.cena)) || {}); u.x = f.x; u.y = f.y; } // dentro de uma construção: volta na frente dela
      else { u.x = c.sit ? c.standX : c.x; u.y = c.sit ? c.standY : c.y; }
      u.d = c.d; u.ultimoAcesso = Date.now(); save(); // quando saiu do jogo
    }
    broadcast({ t: 'leave', id: c.uid });
    broadcastState();
  }
  atualizarVoz();
}

function createSession(uid) {
  const token = crypto.randomBytes(24).toString('hex');
  db.sessions[token] = { uid, at: Date.now() };
  save();
  return token;
}

// Data de nascimento: AAAA-MM-DD, entre 1900 e hoje. Devolve a mensagem de erro, ou null se estiver certa.
function erroNascimento(data) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(data || ''))) return 'Informe a sua data de nascimento.';
  const [y, mo, d] = data.split('-').map(Number);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return 'Data de nascimento inválida.';
  if (y < 1900 || data > today()) return 'Data de nascimento inválida.';
  return null;
}
function definirNascimento(u, data) {
  u.nascimento = data;               // privado: só a própria pessoa vê o ano
  u.aniversario = data.slice(5);     // MM-DD: é o que o grupo vê (para os parabéns)
}

// Cria uma conta. Devolve o usuário, ou null se houve erro (já avisado).
function criarConta(ws, { name: nome, avatar, convite, googleSub, googleEmail, nascimento }) {
  const name = norm(nome).slice(0, 20);
  if (name.length < 2) { send(ws, { t: 'authError', msg: 'Escolha um nome com pelo menos 2 letras.' }); return null; }
  const errNasc = erroNascimento(nascimento);
  if (errNasc) { send(ws, { t: 'authError', msg: errNasc }); return null; }
  if (findUserByName(name)) { send(ws, { t: 'authError', msg: 'Já existe alguém com esse nome. Escolha outro.' }); return null; }
  const codigo = norm(convite).toUpperCase();
  const convidou = codigo ? Object.values(db.users).find(u => u.codigo === codigo) : null;
  if (codigo && !convidou) { send(ws, { t: 'authError', msg: 'Código de convite não encontrado. Confira com quem te convidou (ou deixe em branco).' }); return null; }
  const isFirst = Object.keys(db.users).length === 0;
  const u = {
    id: newId(), name, avatar: sanitizeAvatar(avatar),
    isAdmin: isFirst, active: true, createdAt: Date.now(), x: SPAWN.x, y: SPAWN.y, d: 0,
    invitedBy: convidou?.id || null,
  };
  u.googleSub = googleSub; u.googleEmail = googleEmail || null;
  definirNascimento(u, nascimento);
  migrarUsuario(u);
  db.users[u.id] = u;
  save();
  broadcast({ t: 'toast', text: `${u.name} entrou para o grupo${convidou ? ` a convite de ${convidou.name}` : ''}! Seja bem-vindo(a) 🙌` });
  enterGame(ws, u, createSession(u.id));
  return u;
}

const NOME_TROCAS = 2, NOME_JANELA_DIAS = 14;
// quantas trocas de nome a pessoa já fez na janela, e quando libera a próxima
function trocasNome(u) {
  const janela = NOME_JANELA_DIAS * 86400000, agora = Date.now();
  u.trocasNome = (u.trocasNome || []).filter(t => agora - t < janela);
  return { usadas: u.trocasNome.length, max: NOME_TROCAS, dias: NOME_JANELA_DIAS, liberaEm: u.trocasNome.length >= NOME_TROCAS ? u.trocasNome[0] + janela : null };
}

const quem = ws => { const c = conns.get(ws); return c?.uid ? db.users[c.uid] : null; };
const erro = (ws, msg) => send(ws, { t: 'toast', text: '⚠️ ' + msg });

const handlers = {
  auth(ws, m) {
    const s = db.sessions[m.token];
    const u = s && db.users[s.uid];
    if (!u) return send(ws, { t: 'authError', msg: '' });
    enterGame(ws, u, m.token);
  },

  // ---------- login com Google
  async google(ws, m) {
    let dados;
    try { dados = await verificarTokenGoogle(m.credential); } catch (e) { return send(ws, { t: 'authError', msg: e.message }); }
    const u = Object.values(db.users).find(x => x.googleSub === dados.sub);
    if (u) { u.googleEmail = dados.email || u.googleEmail; save(); return enterGame(ws, u, createSession(u.id)); }
    for (const [k, v] of cadastrosGoogle) if (v.ate < Date.now()) cadastrosGoogle.delete(k);
    const ticket = crypto.randomBytes(18).toString('hex');
    cadastrosGoogle.set(ticket, { sub: dados.sub, email: dados.email || null, ate: Date.now() + 15 * 60000 });
    send(ws, { t: 'googleNovo', ticket, nome: norm(dados.given_name || dados.name || '').slice(0, 20) });
  },

  googleCadastro(ws, m) {
    const pend = cadastrosGoogle.get(m.ticket);
    if (!pend || pend.ate < Date.now()) return send(ws, { t: 'authError', msg: 'O login com Google expirou. Clique de novo em “Continuar com o Google”.' });
    if (Object.values(db.users).some(x => x.googleSub === pend.sub)) return send(ws, { t: 'authError', msg: 'Essa conta Google já está no jogo. Entre pelo botão do Google.' });
    const u = criarConta(ws, { ...m, googleSub: pend.sub, googleEmail: pend.email });
    if (u) cadastrosGoogle.delete(m.ticket);
  },

  // dispositivo usado nesta entrada (o jogo informa ao entrar): só para auditoria, visto só pela coordenação
  dispositivo(ws, m) {
    const u = quem(ws); if (!u) return;
    const nome = String(m.nome || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 80);
    if (!nome) return;
    u.dispositivo = { nome, em: Date.now() };
    save();
    enviarDispositivos();
  },

  logout(ws, m) {
    if (m.token) { delete db.sessions[m.token]; save(); }
    ws.close();
  },

  move(ws, m) {
    const c = conns.get(ws); if (!c?.uid) return;
    const x = m.x | 0, y = m.y | 0;
    if (!caminhavelEm(c.cena, x, y) || Math.abs(x - c.x) + Math.abs(y - c.y) > 3) return;
    const levantou = c.sit, estavaNoSalao = noSalao(c);
    if (c.atividade) definirAtividade(ws, c, null); // andou: desce da roda / larga a vara
    c.x = x; c.y = y; c.d = (m.d | 0) & 3; c.sit = false;
    broadcast({ t: 'move', id: c.uid, x: c.x, y: c.y, d: c.d, s: 0 }, ws);
    if (levantou || estavaNoSalao !== noSalao(c)) atualizarVoz(); // levantou, entrou ou saiu do Salão
  },

  // portas da Igreja, do Salão e do Centro de Pastoral: só pelo botão (Entrar / Sair), estando na porta ou do lado dela
  usarPorta(ws, m) {
    const c = conns.get(ws); if (!c?.uid || (c.cena || 'cidade') !== 'cidade') return;
    const x = m.x | 0, y = m.y | 0, porta = portaEm(x, y);
    if (!porta || Math.abs(x - c.x) + Math.abs(y - c.y) > 1) return;
    const estavaNoSalao = noSalao(c);
    if (c.atividade) definirAtividade(ws, c, null);
    c.x = porta.x; c.y = porta.y; c.d = porta.d; c.sit = false;
    send(ws, { t: 'porta', x: c.x, y: c.y, d: c.d });
    broadcast({ t: 'move', id: c.uid, x: c.x, y: c.y, d: c.d, s: 0, tp: true }, ws);
    if (estavaNoSalao !== noSalao(c)) atualizarVoz();
  },

  sit(ws, m) {
    const c = conns.get(ws); if (!c?.uid) return;
    const x = m.x | 0, y = m.y | 0;
    const negar = () => send(ws, { t: 'sitDenied', x: c.x, y: c.y });
    if (!assentoEm(c.cena, x, y) || Math.abs(x - c.x) > 1 || Math.abs(y - c.y) > 1) return negar();
    for (const o of conns.values()) if (o !== c && o.sit && o.cena === c.cena && o.x === x && o.y === y) return negar();
    if (c.atividade) definirAtividade(ws, c, null);
    if (!c.sit) { c.standX = c.x; c.standY = c.y; }
    c.x = x; c.y = y; c.d = direcaoAssentoEm(c.cena, x, y); c.sit = true;
    broadcast({ t: 'move', id: c.uid, x, y, d: c.d, s: 1 }, ws);
    atualizarVoz();
  },

  // roda gigante ('roda'), lago ('pesca') ou nada (null)
  atividade(ws, m) {
    const c = conns.get(ws); if (!c?.uid) return;
    if (!m.tipo) return definirAtividade(ws, c, null);
    const lot = lotById(m.lotId), b = lot && db.buildings[lot.id];
    const tipoObra = { roda: 'roda', pesca: 'lago' }[m.tipo];
    if (!tipoObra || !b?.done || b.type !== tipoObra || !pertoDoLote(c, lot) || c.sit) return;
    if (m.tipo === 'pesca') return definirAtividade(ws, c, { tipo: 'pesca', lotId: lot.id });
    // roda: duas pessoas por cabine; quem chega até 12 s depois de alguém sozinho vai junto com ele
    const agora = Date.now();
    const sozinho = [...conns.values()].find(o => o !== c && o.atividade?.tipo === 'roda' && o.atividade.lotId === lot.id && agora - o.atividade.inicio < 12000
      && [...conns.values()].filter(x => x.atividade?.tipo === 'roda' && x.atividade.lotId === lot.id && x.atividade.cabine === o.atividade.cabine).length === 1);
    const at = sozinho ? { ...sozinho.atividade } : { tipo: 'roda', lotId: lot.id, cabine: cabineDeBaixo(agora), inicio: agora };
    definirAtividade(ws, c, at);
  },

  // pesca: o servidor sorteia quando o peixe morde; quem puxa na hora certa pesca
  pescaLancar(ws) {
    const c = conns.get(ws), u = quem(ws); if (!u || c.atividade?.tipo !== 'pesca') return;
    const t = today(), dia = db.pesca[t] || (db.pesca[t] = {});
    if ((dia[u.id] || 0) >= RECOMPENSAS.pescasPorDia) return send(ws, { t: 'pescaResultado', fim: true, restam: 0 });
    dia[u.id] = (dia[u.id] || 0) + 1;
    for (const d of Object.keys(db.pesca).sort().slice(0, -3)) delete db.pesca[d];
    save();
    const espera = 2500 + crypto.randomInt(5000);
    c.pesca = { mordida: Date.now() + espera };
    send(ws, { t: 'pescaLancada', espera, restam: RECOMPENSAS.pescasPorDia - dia[u.id] });
  },
  pescaPuxar(ws) {
    const c = conns.get(ws), u = quem(ws); if (!u || !c.pesca) return;
    const dt = Date.now() - c.pesca.mordida;
    c.pesca = null;
    const restam = RECOMPENSAS.pescasPorDia - (db.pesca[today()]?.[u.id] || 0);
    if (dt < -150) return send(ws, { t: 'pescaResultado', cedo: true, restam });
    if (dt > 1900) return send(ws, { t: 'pescaResultado', tarde: true, restam });
    const peixe = sortearPeixe();
    u.peixes ||= {}; u.peixes[peixe] = (u.peixes[peixe] || 0) + 1;
    const tijolos = PEIXES[peixe].raro ? RECOMPENSAS.peixeDourado : 0;
    award(u.id, tijolos);
    const mes = today().slice(0, 7), pm = db.pescaMes[mes] || (db.pescaMes[mes] = { n: 0, premiado: false });
    pm.n++;
    for (const k of Object.keys(db.pescaMes).sort().slice(0, -3)) delete db.pescaMes[k];
    if (!pm.premiado && pm.n >= RECOMPENSAS.pescaMilagrosa) {
      pm.premiado = true;
      for (const a of ativos()) award(a.id, RECOMPENSAS.pescaMilagrosaPremio);
      broadcast({ t: 'toast', text: `🐟 Pesca milagrosa! O grupo pescou ${RECOMPENSAS.pescaMilagrosa} peixes este mês. +${RECOMPENSAS.pescaMilagrosaPremio} 🧱 para cada um!` });
    }
    if (PEIXES[peixe].raro) broadcast({ t: 'toast', text: `✨ ${u.name} pescou um peixe dourado!` }, ws);
    save();
    send(ws, { t: 'pescaResultado', peixe, tijolos, restam, album: u.peixes, mes: pm.n });
    broadcastState();
  },
  // confessionário: preparação (exame de consciência e ato de contrição); +1 tijolo, uma vez por dia.
  // Fica só entre a pessoa e o servidor: ninguém mais sabe quem passou por lá.
  confissaoInfo(ws) {
    const u = quem(ws); if (!u) return;
    send(ws, { t: 'confissaoInfo', feita: !!db.confissao[today()]?.includes(u.id) });
  },
  confissao(ws) {
    const c = conns.get(ws), u = quem(ws); if (!u || !naIgrejaDaCidade(c)) return;
    const t = today(), lista = db.confissao[t] || (db.confissao[t] = []);
    if (lista.includes(u.id)) return send(ws, { t: 'confissaoInfo', feita: true });
    lista.push(u.id);
    for (const d of Object.keys(db.confissao).sort().slice(0, -3)) delete db.confissao[d];
    award(u.id, RECOMPENSAS.confissao);
    save();
    send(ws, { t: 'confissaoOk', feita: true, tijolos: RECOMPENSAS.confissao });
    broadcastState();
  },
  pescaInfo(ws) {
    const u = quem(ws); if (!u) return;
    send(ws, { t: 'pescaInfo', album: u.peixes || {}, restam: RECOMPENSAS.pescasPorDia - (db.pesca[today()]?.[u.id] || 0), mes: db.pescaMes[today().slice(0, 7)]?.n || 0 });
  },

  // liga/desliga a própria voz (só vale sentado num lugar de conversa)
  voz(ws, m) {
    const c = conns.get(ws); if (!c?.uid) return;
    c.voz = !!m.on && !!c.grupoVoz;
    atualizarVoz();
  },
  // sinalização do WebRTC: só entre duas pessoas do mesmo grupo, ambas com a voz ligada
  rtc(ws, m) {
    const c = conns.get(ws); if (!c?.uid || !c.voz || !c.grupoVoz) return;
    const alvo = online.get(m.to), o = alvo && conns.get(alvo);
    if (!o?.voz || o.grupoVoz !== c.grupoVoz) return;
    const data = m.data && typeof m.data === 'object' ? m.data : null;
    if (data) send(alvo, { t: 'rtc', from: c.uid, data });
  },

  entrar(ws, m) {
    const c = conns.get(ws); if (!c?.uid || c.cena !== 'cidade') return;
    const lot = lotById(m.lotId); const b = lot && db.buildings[lot.id];
    if (!b?.done || !entraveis(b.type)) return;
    // precisa estar encostado na construção
    const perto = c.x >= lot.x - 1 && c.x <= lot.x + lot.w && c.y >= lot.y - 1 && c.y <= lot.y + lot.h;
    if (!perto) return;
    const pl = planta(b.type, b.moveis);
    const cena = 'int:' + lot.id, lugar = lugarLivre(cena, pl.entrada.x, pl.entrada.y, c);
    if (c.atividade) definirAtividade(ws, c, null);
    Object.assign(c, { cena, x: lugar.x, y: lugar.y, d: 3, sit: false });
    broadcast({ t: 'cena', id: c.uid, cena: c.cena, x: c.x, y: c.y, d: c.d });
    atualizarVoz();
  },

  sair(ws) {
    const c = conns.get(ws); if (!c?.uid || c.cena === 'cidade') return;
    const f = frenteDoLote(lotById(loteDaCena(c.cena)) || {});
    const lugar = lugarLivre('cidade', f.x, f.y, c);
    Object.assign(c, { cena: 'cidade', x: lugar.x, y: lugar.y, d: 0, sit: false });
    broadcast({ t: 'cena', id: c.uid, cena: 'cidade', x: c.x, y: c.y, d: 0 });
    atualizarVoz();
  },

  chat(ws, m) {
    const c = conns.get(ws); if (!c?.uid) return;
    const now = Date.now();
    if (now - (c.lastChat || 0) < 600) return;
    c.lastChat = now;
    const text = norm(m.text).slice(0, 200);
    if (!text) return;
    const msg = { n: ++db.chatSeq, uid: c.uid, name: db.users[c.uid].name, text, ts: now };
    db.chat.push(msg);
    podarChat();
    save();
    broadcast({ t: 'chat', id: c.uid, ...msg });
  },

  // coordenação apaga uma mensagem do histórico (some para todos)
  chatApagar(ws, m) {
    const u = quem(ws); if (!u?.isAdmin) return;
    const i = db.chat.findIndex(x => x.n === m.n); if (i < 0) return;
    db.chat.splice(i, 1);
    save();
    broadcast({ t: 'chatApagado', n: m.n });
  },

  // ---------- notificações no celular
  pushInscrever(ws, m) {
    const u = quem(ws); if (!u || !PUSH_ATIVO) return;
    if (!inscricaoValida(m.sub)) return;
    const sub = { endpoint: m.sub.endpoint, keys: { p256dh: m.sub.keys.p256dh, auth: m.sub.keys.auth } };
    // o mesmo aparelho não fica com duas pessoas
    for (const [id, l] of Object.entries(db.push)) { db.push[id] = l.filter(x => x.endpoint !== sub.endpoint); if (!db.push[id].length) delete db.push[id]; }
    db.push[u.id] = [...(db.push[u.id] || []), sub].slice(-PUSH_POR_PESSOA);
    save();
    if (m.teste) enviarPush(u.id, '🔔 Pronto! Você vai receber aqui os lembretes dos irmãos.');
  },
  pushCancelar(ws, m) {
    const u = quem(ws); if (!u || !db.push[u.id]) return;
    db.push[u.id] = db.push[u.id].filter(x => x.endpoint !== m.endpoint);
    if (!db.push[u.id].length) delete db.push[u.id];
    save();
  },

  // Trocar o nome: no máximo NOME_TROCAS vezes a cada NOME_JANELA_DIAS dias (o grupo precisa reconhecer quem é quem)
  renomear(ws, m) {
    const u = quem(ws); if (!u) return;
    const name = norm(m.name).slice(0, 20);
    if (name.length < 2) return erro(ws, 'Escolha um nome com pelo menos 2 letras.');
    if (name === u.name) return erro(ws, 'Esse já é o seu nome.');
    const outro = findUserByName(name);
    if (outro && outro.id !== u.id) return erro(ws, 'Já existe alguém com esse nome. Escolha outro.');
    const trocas = trocasNome(u);
    if (trocas.usadas >= NOME_TROCAS) return erro(ws, `Você já trocou o nome ${NOME_TROCAS} vezes nos últimos ${NOME_JANELA_DIAS} dias. Poderá trocar de novo a partir de ${new Date(trocas.liberaEm).toLocaleDateString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit' })}.`);
    const antigo = u.name;
    u.name = name;
    u.trocasNome = [...(u.trocasNome || []), Date.now()];
    // o nome também fica guardado em obras, intenções, mural e chat
    for (const b of Object.values(db.buildings)) {
      if (b.ownerId === u.id) b.ownerName = name;
      if (b.startedBy === u.id) b.startedByName = name;
      if (b.contributors?.[u.id]) b.contributors[u.id].name = name;
    }
    for (const i of db.intencoes) if (i.uid === u.id) i.name = name;
    for (const lista of Object.values(db.mural)) for (const e of lista) if (e.uid === u.id) e.name = name;
    for (const c of db.chat) if (c.uid === u.id) c.name = name;
    save();
    broadcast({ t: 'renomeado', id: u.id, name });
    broadcast({ t: 'toast', text: `✏️ ${antigo} agora se chama ${name}.` });
    broadcastState();
    handlers.perfilGet(ws);
  },

  avatar(ws, m) {
    const u = quem(ws); if (!u) return;
    u.avatar = sanitizeAvatar(m.avatar, u);
    save();
    broadcast({ t: 'avatar', id: u.id, avatar: u.avatar });
    broadcastState();
  },

  // ---------- missões do dia
  lectio(ws, m) {
    const u = quem(ws); if (!u) return;
    const t = today();
    const p = dayProgress(t)[u.id] ||= {};
    const first = !p.lectio;
    const ref = norm(m.ref).slice(0, 40) || null; // outra passagem escolhida pela pessoa (ou o Evangelho do dia)
    p.lectio = { at: Date.now(), ...(ref ? { ref } : {}) };
    if (first) award(u.id, RECOMPENSAS.lectio);
    // A oração pessoal (oratio) NÃO é enviada nem salva. Só a palavra, se a pessoa quiser compartilhar.
    const palavra = norm(m.palavra).slice(0, 160);
    if (m.share && palavra) {
      const list = db.mural[t] ||= [];
      const i = list.findIndex(e => e.uid === u.id);
      const entry = { uid: u.id, name: u.name, palavra, at: Date.now(), ...(ref ? { ref } : {}) };
      if (i >= 0) list[i] = entry; else list.push(entry);
    }
    save();
    if (first) broadcast({ t: 'toast', text: `${u.name} fez a Lectio Divina de hoje ✨` });
    aoCumprirMissoes(u.id); checkPhase(); checkMeta();
    broadcastState();
  },

  terco(ws) {
    const u = quem(ws); if (!u) return;
    const p = dayProgress(today())[u.id] ||= {};
    const first = !p.terco;
    p.terco = { at: Date.now() };
    if (first) award(u.id, RECOMPENSAS.terco);
    save();
    if (first) broadcast({ t: 'toast', text: `${u.name} rezou o Terço de hoje 📿` });
    aoCumprirMissoes(u.id); checkPhase(); checkMeta();
    broadcastState();
  },

  async quizGet(ws) {
    const u = quem(ws); if (!u) return;
    const t = today();
    try {
      const qz = await getQuiz(t);
      const feito = db.progress[t]?.[u.id]?.quiz;
      send(ws, {
        t: 'quiz', date: t, fonte: qz.fonte, minAcertos: RECOMPENSAS.quizMinAcertos, premio: RECOMPENSAS.quiz,
        perguntas: qz.perguntas.map(({ pergunta, citacao, opcoes }) => ({ pergunta, citacao, opcoes })),
        resultado: feito ? resultadoQuiz(qz, feito.answers) : null,
      });
    } catch (e) {
      console.error('Quiz:', e.message);
      send(ws, { t: 'quiz', erro: 'Não consegui preparar o quiz agora. Tente de novo em alguns minutos.' });
    }
  },

  async quizSubmit(ws, m) {
    const u = quem(ws); if (!u) return;
    const t = today();
    const qz = db.quiz[t];
    if (!qz || !Array.isArray(m.answers) || m.answers.length !== qz.perguntas.length) return;
    const p = dayProgress(t)[u.id] ||= {};
    if (p.quiz) return send(ws, { t: 'quizResult', ...resultadoQuiz(qz, p.quiz.answers), repetido: true });
    const answers = m.answers.map(a => (Number.isInteger(a) ? a : -1));
    const res = resultadoQuiz(qz, answers);
    p.quiz = { at: Date.now(), answers, score: res.acertos };
    const ganhos = res.acertos >= RECOMPENSAS.quizMinAcertos ? RECOMPENSAS.quiz : 0;
    award(u.id, ganhos);
    save();
    send(ws, { t: 'quizResult', ...res, ganhos, minAcertos: RECOMPENSAS.quizMinAcertos });
    broadcast({ t: 'toast', text: `${u.name} fez o Quiz do dia: ${res.acertos} de ${res.total} ✏️` });
    aoCumprirMissoes(u.id); checkPhase();
    broadcastState();
  },

  // ---------- tempos litúrgicos
  novena(ws) {
    const u = quem(ws); if (!u) return;
    const t = today();
    const dia = tempoLiturgico(t).novena;
    if (!dia) return erro(ws, `A Novena de Natal é rezada de ${NOVENA_INICIO} a ${NOVENA_INICIO + 8} de dezembro.`);
    const p = dayProgress(t)[u.id] ||= {};
    if (p.novena) return;
    p.novena = { at: Date.now() };
    award(u.id, RECOMPENSAS.novena);
    const ano = anoDaNovena(t);
    const lista = ((db.novena[ano] ||= {})[dia] ||= []);
    if (!lista.includes(u.id)) lista.push(u.id);
    save();
    broadcast({ t: 'toast', text: `⭐ ${u.name} rezou o ${dia}º dia da Novena de Natal` });
    checarMedalhas(u.id);
    broadcastState();
  },

  viaSacra(ws) {
    const u = quem(ws); if (!u) return;
    const t = today();
    if (!tempoLiturgico(t).viaSacra) return erro(ws, 'A Via Sacra é rezada nas sextas-feiras da Quaresma.');
    const p = dayProgress(t)[u.id] ||= {};
    if (p.viaSacra) return;
    p.viaSacra = { at: Date.now() };
    award(u.id, RECOMPENSAS.viaSacra);
    save();
    broadcast({ t: 'toast', text: `✝️ ${u.name} rezou a Via Sacra` });
    checarMedalhas(u.id);
    broadcastState();
  },

  // ---------- comunidade
  descanso(ws, m) {
    const u = quem(ws); if (!u) return;
    const t = today();
    const lista = db.descanso[t] ||= [];
    if (m.ativar) {
      if (lista.includes(u.id)) return;
      if (missoesCompletas(db.progress[t]?.[u.id])) return erro(ws, 'Você já cumpriu as missões de hoje!');
      const mes = t.slice(0, 7);
      const usados = Object.entries(db.descanso).filter(([d, l]) => d.startsWith(mes) && l.includes(u.id)).length;
      if (usados >= DESCANSOS_POR_MES) return erro(ws, `Você já usou os ${DESCANSOS_POR_MES} dias de descanso deste mês.`);
      lista.push(u.id);
      broadcast({ t: 'toast', text: `😴 ${u.name} tirou o dia de hoje para descansar. A fase não depende dele(a) hoje.` });
    } else {
      db.descanso[t] = lista.filter(id => id !== u.id);
    }
    save();
    checkPhase();
    broadcastState();
    handlers.perfilGet(ws);
  },

  lembrar(ws, m) {
    const u = quem(ws); if (!u) return;
    const t = today();
    const alvo = db.users[m.userId];
    if (!alvo || alvo.id === u.id || alvo.active === false) return;
    if (missoesCompletas(db.progress[t]?.[alvo.id]) || descansando(t, alvo.id)) return erro(ws, `${alvo.name} não precisa de lembrete hoje.`);
    const dia = db.lembretes[t] ||= {};
    const enviados = Object.values(dia).filter(l => l.includes(u.id)).length;
    if ((dia[alvo.id] || []).includes(u.id)) return erro(ws, `Você já lembrou ${alvo.name} hoje.`);
    if (enviados >= RECOMPENSAS.lembretesPorDia) return erro(ws, `Você já enviou os ${RECOMPENSAS.lembretesPorDia} lembretes de hoje.`);
    (dia[alvo.id] ||= []).push(u.id);
    save();
    notificar(alvo.id, `💛 ${u.name} lembrou de você: ainda dá tempo de rezar hoje! Estamos juntos.`);
    send(ws, { t: 'toast', text: `💛 Lembrete enviado para ${alvo.name}. Se cumprir a missão hoje, você ganha +${RECOMPENSAS.lembrete} 🧱` });
    broadcastState();
  },

  // chamar no WhatsApp quem sumiu (o cliente abre o WhatsApp; aqui só registra para a recompensa)
  chamarSumido(ws, m) {
    const u = quem(ws); if (!u) return;
    const alvo = db.users[m.userId];
    if (!alvo || alvo.id === u.id || alvo.active === false) return;
    if (!sumido(alvo)) return erro(ws, `${alvo.name} tem entrado no jogo. Use o 💛 Lembrar.`);
    const lista = db.chamadas[alvo.id] ||= [];
    const minha = lista.find(c => c.de === u.id);
    if (minha && Date.now() - minha.at < RECOMPENSAS.chamarSumidoIntervalo * 86400000) return; // já chamou há pouco: só reabre o WhatsApp, sem nova chamada
    db.chamadas[alvo.id] = [...lista.filter(c => c.de !== u.id), { de: u.id, at: Date.now() }];
    save();
    send(ws, { t: 'toast', text: `📲 Se ${alvo.name} voltar e cumprir as missões em até ${RECOMPENSAS.chamarSumidoDias} dias, você ganha +${RECOMPENSAS.chamarSumido} 🧱` });
    broadcastState();
  },

  intencao(ws, m) {
    const u = quem(ws); if (!u) return;
    const t = today();
    const texto = norm(m.texto).slice(0, 220);
    if (texto.length < 3) return erro(ws, 'Escreva a sua intenção.');
    if (db.intencoes.some(i => i.uid === u.id && i.date === t)) return erro(ws, 'Você já deixou uma intenção hoje. Amanhã pode deixar outra.');
    db.intencoes.push({ id: newId(), uid: u.id, name: u.name, anon: !!m.anon, texto, date: t, at: Date.now(), rezaram: [] });
    const limite = diasAtras(t, 60);
    db.intencoes = db.intencoes.filter(i => limite.includes(i.date));
    save();
    broadcast({ t: 'toast', text: `📖 ${m.anon ? 'Alguém' : u.name} deixou uma intenção no Livro de Intenções. Vamos rezar?` });
    handlers.intencoesGet(ws);
    broadcastState();
  },

  intencoesGet(ws) {
    const u = quem(ws); if (!u) return;
    const t = today();
    const dias = diasAtras(t, 14);
    const lista = db.intencoes.filter(i => dias.includes(i.date)).sort((a, b) => b.at - a.at).map(i => ({
      id: i.id, quem: i.anon ? 'Anônimo' : i.name, texto: i.texto, date: i.date, rezaram: i.rezaram.length,
      euRezei: i.rezaram.includes(u.id), minha: i.uid === u.id,
      nomes: i.uid === u.id ? i.rezaram.map(id => db.users[id]?.name).filter(Boolean) : undefined,
    }));
    const rezasHoje = db.rezasDia[t]?.[u.id] || 0;
    send(ws, { t: 'intencoes', lista, rezasHoje, limite: RECOMPENSAS.intencoesPorDia, premio: RECOMPENSAS.intencao });
  },

  rezarIntencao(ws, m) {
    const u = quem(ws); if (!u) return;
    const i = db.intencoes.find(x => x.id === m.id);
    if (!i || i.uid === u.id || i.rezaram.includes(u.id)) return;
    i.rezaram.push(u.id);
    const t = today();
    const dia = db.rezasDia[t] ||= {};
    for (const d of Object.keys(db.rezasDia)) if (d !== t) delete db.rezasDia[d];
    u.stats.intencoes = (u.stats.intencoes || 0) + 1;
    if ((dia[u.id] || 0) < RECOMPENSAS.intencoesPorDia) { dia[u.id] = (dia[u.id] || 0) + 1; award(u.id, RECOMPENSAS.intencao); }
    save();
    notificar(i.uid, `🙏 ${u.name} rezou pela sua intenção.`);
    checarMedalhas(u.id);
    handlers.intencoesGet(ws);
    broadcastState();
  },

  nascimento(ws, m) {
    const u = quem(ws); if (!u) return;
    const e = erroNascimento(m.data);
    if (e) return erro(ws, e);
    definirNascimento(u, m.data);
    save();
    send(ws, { t: 'toast', text: '🎂 Data de nascimento salva! No seu aniversário, o grupo vai ficar sabendo.' });
    broadcastState();
    handlers.perfilGet(ws);
  },

  parabens(ws, m) {
    const u = quem(ws); if (!u) return;
    const t = today();
    const alvo = db.users[m.userId];
    if (!alvo || alvo.id === u.id || alvo.aniversario !== t.slice(5)) return;
    const lista = ((db.parabens[t] ||= {})[alvo.id] ||= []);
    if (lista.includes(u.id)) return;
    lista.push(u.id);
    if (lista.length <= 10) award(alvo.id, RECOMPENSAS.parabens);
    save();
    notificar(alvo.id, `🎂 ${u.name} te deu parabéns! Feliz aniversário!`);
    broadcast({ t: 'toast', text: `🎉 ${u.name} deu parabéns para ${alvo.name}!` });
    broadcastState();
  },

  // ---------- missa (o servidor confere presença, respostas e comunhão)
  missaResposta(ws, m) {
    const c = conns.get(ws); if (!c?.uid || !missaTrack) return;
    const r = MOMENTOS.respostas[m.idx | 0];
    const agora = missaNoMomento(segundosDoDia());
    if (!r || !agora || Math.abs(agora.t - r.t) > 15 || !naIgrejaDaCidade(c)) return;
    (missaTrack.respostas[c.uid] ||= new Set()).add(m.idx | 0);
    send(ws, { t: 'missaRespOk', idx: m.idx | 0 });
  },

  missaComunhao(ws) {
    const c = conns.get(ws); if (!c?.uid || !missaTrack) return;
    const agora = missaNoMomento(segundosDoDia());
    if (!agora || agora.t < MOMENTOS.comunhao[0] || agora.t > MOMENTOS.comunhao[1] || !naIgrejaDaCidade(c)) return;
    missaTrack.comunhao.add(c.uid);
  },

  // ---------- cidade
  build(ws, m) {
    const u = quem(ws); if (!u) return;
    const lot = lotById(m.lotId);
    const def = BUILDINGS[m.type];
    if (!lot || !def) return;
    if (db.buildings[lot.id]) return erro(ws, 'Esse lote já está ocupado.');
    const lib = lotLiberado(lot, db.completed.length, db.buildings);
    if (!lib.ok) return erro(ws, lib.motivo);
    if (db.completed.length < def.fases) return erro(ws, 'Essa construção ainda não foi liberada.');
    if (ativos().length < (def.membros || 1)) return erro(ws, `Essa construção precisa de pelo menos ${def.membros} membros ativos no grupo. Convide mais gente!`);
    const minhas = Object.values(db.buildings);
    if (def.pessoal && minhas.some(b => b.type === m.type && b.ownerId === u.id)) return erro(ws, 'Você já tem uma casa no bairro.');
    if (minhas.filter(b => !b.done && b.startedBy === u.id).length >= MAX_OBRAS_POR_PESSOA) return erro(ws, `Termine suas obras em andamento antes de começar outra (máximo ${MAX_OBRAS_POR_PESSOA}).`);
    db.buildings[lot.id] = {
      type: m.type, cost: def.custo, progress: 0, done: false,
      startedBy: u.id, startedByName: u.name, startedAt: Date.now(),
      ownerId: def.pessoal ? u.id : null, ownerName: def.pessoal ? u.name : null, shirt: u.avatar?.shirt ?? 0,
      contributors: {}, decor: [],
    };
    save();
    broadcast({ t: 'toast', text: `🏗️ ${u.name} começou a obra: ${def.pessoal ? 'a casa de ' + u.name : def.nome}. Venham ajudar!` });
    broadcastState();
  },

  contribute(ws, m) {
    const u = quem(ws); if (!u) return;
    const b = db.buildings[m.lotId];
    if (!b || b.done) return;
    const def = BUILDINGS[b.type];
    if ((u.bricks || 0) <= 0) return erro(ws, 'Você está sem tijolos. Cumpra as missões, vá à missa e reze pelas intenções para ganhar mais!');
    let pode = Math.min(m.amount | 0, u.bricks || 0);
    // o dono só pode pagar metade da própria casa
    if (def.pessoal && b.ownerId === u.id) {
      const jaPagou = b.contributors[u.id]?.amount || 0;
      pode = Math.min(pode, Math.floor(b.cost * DONO_PAGA_MAX) - jaPagou);
      if (pode <= 0) return erro(ws, 'Você já pagou a sua metade da casa. Agora os irmãos podem ajudar a terminar!');
    }
    // mutirão: a partir de 3 pessoas diferentes, cada tijolo vale 2 (obras comunitárias)
    const pessoas = new Set([...Object.keys(b.contributors), u.id]).size;
    const mutirao = !def.pessoal && pessoas >= MUTIRAO_MIN;
    const fator = mutirao ? 2 : 1;
    const falta = b.cost - b.progress;
    const pagar = Math.min(pode, Math.ceil(falta / fator));
    if (pagar <= 0) return;
    u.bricks -= pagar;
    b.progress = Math.min(b.cost, b.progress + pagar * fator);
    const ct = b.contributors[u.id] ||= { name: u.name, amount: 0 };
    ct.amount += pagar; ct.name = u.name;
    const nome = def.pessoal ? `a casa de ${b.ownerName}` : def.nome;
    if (b.progress >= b.cost) {
      b.done = true; b.completedAt = Date.now();
      const nomes = Object.values(b.contributors).map(x => x.name);
      broadcast({ t: 'built', lotId: m.lotId, text: `${def.emoji} Ficou pronta: ${nome}! Obra de ${nomes.join(', ')}. 🙌` });
      checkMeta();
    } else if (b.startedBy !== u.id || mutirao) {
      broadcast({ t: 'toast', text: `🧱 ${u.name} doou ${pagar} tijolos para ${nome}${mutirao ? ' (mutirão: valeram ' + pagar * 2 + '!)' : ''}` });
    }
    save();
    for (const id of Object.keys(b.contributors)) checarMedalhas(id);
    broadcastState();
  },

  cancelBuild(ws, m) {
    const u = quem(ws); if (!u) return;
    const b = db.buildings[m.lotId];
    if (!b || b.done || (b.startedBy !== u.id && !u.isAdmin)) return;
    // cada um recebe de volta exatamente o que doou (devolução não conta no ranking)
    const def = BUILDINGS[b.type], nome = def.pessoal ? `a casa de ${b.ownerName}` : def.nome;
    const doadores = Object.entries(b.contributors).filter(([, ct]) => ct.amount > 0);
    for (const [uid, ct] of doadores) {
      award(uid, ct.amount, { ranking: false });
      if (uid !== u.id) notificar(uid, `🏗️ ${u.name} cancelou a obra: ${nome}. Os ${ct.amount} tijolos que você doou voltaram para você.`);
    }
    delete db.buildings[m.lotId];
    save();
    const meus = b.contributors[u.id]?.amount || 0, outros = doadores.filter(([uid]) => uid !== u.id).length;
    send(ws, { t: 'toast', text: `Obra cancelada.${meus ? ` Seus ${meus} tijolos voltaram para você.` : ''}${outros ? ` Os tijolos dos irmãos voltaram para quem doou (${outros} ${outros === 1 ? 'pessoa' : 'pessoas'}).` : ''}` });
    broadcastState();
  },

  // ---------- loja
  comprar(ws, m) {
    const u = quem(ws); if (!u) return;
    if (m.tipo === 'acessorio') {
      const it = ACESSORIOS[m.item];
      if (!it || u.itens.includes(m.item)) return;
      if ((u.bricks || 0) < it.custo) return erro(ws, `Faltam ${it.custo - u.bricks} tijolos.`);
      u.bricks -= it.custo; u.itens.push(m.item);
      u.avatar = { ...u.avatar, acc: m.item };
      broadcast({ t: 'avatar', id: u.id, avatar: u.avatar });
    } else if (m.tipo === 'movel') {
      // móveis da casa: o dono compra, ou um irmão dá de presente
      const it = MOVEIS_CASA[m.item];
      const b = db.buildings[m.lotId];
      if (!it || !b?.done || b.type !== 'casa') return;
      b.moveis ||= [];
      if (b.moveis.includes(m.item)) return erro(ws, 'Essa casa já tem esse móvel.');
      if ((u.bricks || 0) < it.custo) return erro(ws, `Faltam ${it.custo - (u.bricks || 0)} tijolos.`);
      u.bricks -= it.custo; b.moveis.push(m.item);
      const presente = b.ownerId !== u.id;
      if (presente) {
        (b.contributors[u.id] ||= { name: u.name, amount: 0 }).name = u.name;
        notificar(b.ownerId, `🎁 ${u.name} te deu de presente: ${it.nome} para a sua casa!`);
        broadcast({ t: 'toast', text: `🎁 ${u.name} deu ${it.emoji} ${it.nome} de presente para a casa de ${b.ownerName}` });
      }
      // quem estiver parado onde o móvel entrou vai para perto da porta
      const pl = planta('casa', b.moveis), cena = 'int:' + m.lotId;
      for (const c of conns.values()) {
        if (c.cena === cena && !c.sit && !pl.walk(c.x, c.y)) {
          Object.assign(c, lugarLivre(cena, pl.entrada.x, pl.entrada.y, c));
          broadcast({ t: 'cena', id: c.uid, cena, x: c.x, y: c.y, d: c.d });
        }
      }
    } else if (m.tipo === 'decoracao') {
      const it = DECORACOES[m.item];
      const b = db.buildings[m.lotId];
      if (!it || !b?.done || b.ownerId !== u.id) return;
      b.decor ||= [];
      if (b.decor.includes(m.item)) return;
      if ((u.bricks || 0) < it.custo) return erro(ws, `Faltam ${it.custo - u.bricks} tijolos.`);
      u.bricks -= it.custo; b.decor.push(m.item);
    } else if (m.tipo === 'pintura') {
      // pintar a casa: só o dono; telhado e parede de uma lista fixa de cores
      const b = db.buildings[m.lotId];
      if (!b?.done || b.type !== 'casa' || b.ownerId !== u.id) return;
      if (!CORES_CASA.telhados[m.telhado] || !CORES_CASA.paredes[m.parede]) return;
      if (b.cor?.telhado === m.telhado && b.cor?.parede === m.parede) return erro(ws, 'A casa já está com essas cores.');
      if ((u.bricks || 0) < CORES_CASA.custo) return erro(ws, `Faltam ${CORES_CASA.custo - (u.bricks || 0)} tijolos.`);
      u.bricks -= CORES_CASA.custo; b.cor = { telhado: m.telhado, parede: m.parede };
      send(ws, { t: 'toast', text: `🖌️ Casa pintada: telhado ${CORES_CASA.telhados[m.telhado][0].toLowerCase()} e parede ${CORES_CASA.paredes[m.parede][0].toLowerCase()}!` });
    } else return;
    save();
    broadcastState();
    handlers.perfilGet(ws);
  },

  equipar(ws, m) {
    const u = quem(ws); if (!u) return;
    if (m.item && !u.itens.includes(m.item)) return;
    u.avatar = { ...u.avatar, acc: m.item || undefined };
    if (!m.item) delete u.avatar.acc;
    save();
    broadcast({ t: 'avatar', id: u.id, avatar: u.avatar });
    broadcastState();
    handlers.perfilGet(ws);
  },

  // ---------- perfil
  perfilGet(ws) {
    const u = quem(ws); if (!u) return;
    const t = today();
    const totals = userTotals();
    const st = estatisticas(u.id);
    const mes = t.slice(0, 7);
    send(ws, {
      t: 'perfil',
      codigo: u.codigo, bricks: u.bricks, totalDias: totals[u.id] || 0, titulo: tituloDe(totals[u.id] || 0),
      stats: st, medalhas: u.medalhas,
      album: Object.entries(u.album).sort((a, b) => b[0].localeCompare(a[0])).map(([data, a]) => ({ data, ...a })),
      itens: u.itens, acc: u.avatar?.acc || null, aniversario: u.aniversario || null, nascimento: u.nascimento || null,
      descansosUsados: Object.entries(db.descanso).filter(([d, l]) => d.startsWith(mes) && l.includes(u.id)).length,
      descansandoHoje: descansando(t, u.id), cumpriuHoje: missoesCompletas(db.progress[t]?.[u.id]),
      convidados: Object.values(db.users).filter(x => x.invitedBy === u.id).map(x => ({ name: x.name, dias: totals[x.id] || 0, ok: !!x.conviteOk })),
      minhaCasa: Object.entries(db.buildings).find(([, b]) => b.ownerId === u.id && b.done)?.[0] || null,
      googleEmail: u.googleEmail || null,
      peixes: u.peixes || {},
      nome: u.name, trocasNome: trocasNome(u),
    });
  },

  admin(ws, m) {
    const me = quem(ws); if (!me?.isAdmin) return;
    if (m.action === 'padroeiro') {
      const nome = norm(m.nome).slice(0, 60), dia = m.dia | 0, mes = m.mes | 0;
      if (!nome || dia < 1 || dia > 31 || mes < 1 || mes > 12) return erro(ws, 'Preencha o nome e a data da festa.');
      db.config.padroeiro = { nome, dia, mes };
      save(); broadcastState();
      return send(ws, { t: 'toast', text: `🎊 Festa de ${nome} marcada para ${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}.` });
    }
    if (m.action === 'pushTeste') { // coordenação: manda um aviso de teste para o celular de um irmão
      const alvo = db.users[m.userId]; if (!alvo) return;
      if (!PUSH_ATIVO) return erro(ws, 'Os avisos no celular ainda não estão configurados no servidor (chaves VAPID).');
      const n = db.push[alvo.id]?.length || 0;
      if (!n) return erro(ws, `${alvo.name} ainda não ativou os avisos no celular.`);
      enviarPush(alvo.id, `🔔 Aviso de teste de ${me.name}: se você está vendo isto, os lembretes vão chegar aqui. 🙏`);
      return send(ws, { t: 'toast', text: `🔔 Aviso de teste enviado para ${alvo.name} (${n} ${n === 1 ? 'aparelho' : 'aparelhos'}).` });
    }
    const target = db.users[m.userId];
    if (!target) return;
    if (m.action === 'toggleActive') {
      target.active = target.active === false;
    } else if (m.action === 'toggleAdmin' && target.id !== me.id) {
      target.isAdmin = !target.isAdmin;
    } else if (m.action === 'remove' && target.id !== me.id) {
      const tws = online.get(target.id);
      if (tws) { send(tws, { t: 'kicked', msg: 'Sua conta foi removida pela coordenação.' }); tws.close(); dropConn(tws); }
      for (const [tok, s] of Object.entries(db.sessions)) if (s.uid === target.id) delete db.sessions[tok];
      delete db.users[target.id];
      delete db.push[target.id];
    } else return;
    save();
    checkPhase();
    broadcastState();
  },
};

// ---------------------------------------------------------------- missa: acompanhamento e tijolos
const MOMENTOS = momentosDaMissa();
const RESPOSTAS_MINIMAS = Math.ceil(MOMENTOS.respostas.length / 3);
let missaTrack = null;

function acompanharMissa() {
  const m = missaNoMomento(segundosDoDia());
  const date = today();
  if (m && m.t >= 0 && m.t < DURACAO) {
    const chave = `${date}-${m.hora}`;
    if (missaTrack && missaTrack.chave !== chave) { finalizarMissa(missaTrack); missaTrack = null; }
    missaTrack ||= { chave, date, hora: m.hora, amostras: 0, presenca: {}, respostas: {}, comunhao: new Set() };
    missaTrack.amostras++;
    for (const c of conns.values()) if (c.uid && naIgrejaDaCidade(c)) missaTrack.presenca[c.uid] = (missaTrack.presenca[c.uid] || 0) + 1;
  } else if (missaTrack) {
    finalizarMissa(missaTrack);
    missaTrack = null;
  }
}

function finalizarMissa(mt) {
  if (!mt.amostras) return;
  const presentes = Object.entries(mt.presenca).filter(([, n]) => n >= mt.amostras * 0.7).map(([uid]) => uid);
  const participaram = presentes.filter(uid => (mt.respostas[uid]?.size || 0) >= RESPOSTAS_MINIMAS);
  const domingo = tempoLiturgico(mt.date).domingo;
  const rec = db.missaRecompensa[mt.date] ||= {};
  for (const uid of presentes) {
    const u = db.users[uid]; if (!u) continue;
    if (!participaram.includes(uid)) { notificar(uid, `⛪ Que bom que você esteve na Missa das ${mt.hora}h! Na próxima, responda às aclamações (botão “Responder”) para ganhar tijolos.`); continue; }
    if (rec[uid]) { notificar(uid, `⛪ Obrigado por participar da Missa das ${mt.hora}h! (Os tijolos da missa contam uma vez por dia.)`); continue; }
    const comunidade = Math.min(RECOMPENSAS.missaComunidadeMax, participaram.length - 1);
    const ganho = RECOMPENSAS.missa * (domingo ? RECOMPENSAS.missaDomingo : 1) + comunidade + (mt.comunhao.has(uid) ? RECOMPENSAS.missaComunhao : 0);
    award(uid, ganho);
    rec[uid] = { hora: mt.hora, ganho };
    u.stats.missas = (u.stats.missas || 0) + 1;
    notificar(uid, `⛪ Você participou da Missa das ${mt.hora}h${domingo ? ' (domingo!)' : ''}: +${ganho} 🧱${comunidade ? ` (com ${comunidade} irmão${comunidade > 1 ? 's' : ''})` : ''}`);
    checarMedalhas(uid);
  }
  save();
  checkMeta();
  broadcastState();
}

// ---------------------------------------------------------------- liturgia
let liturgiaCache = { date: null, data: null };
async function getLiturgia() {
  const t = today();
  if (liturgiaCache.date === t && liturgiaCache.data) return liturgiaCache.data;
  const [ano, mes, dia] = t.split('-');
  const res = await fetch(`${LITURGIA_API}?dia=${dia}&mes=${mes}&ano=${ano}`, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  liturgiaCache = { date: t, data };
  return data;
}

// ---------------------------------------------------------------- quiz
const quizPending = new Map();
function getQuiz(t) {
  if (db.quiz[t]) return Promise.resolve(db.quiz[t]);
  if (quizPending.has(t)) return quizPending.get(t);
  const job = (async () => {
    const lit = await getLiturgia();
    let qz = null;
    if (iaDisponivel()) {
      try { qz = await gerarQuizIA(lit, t); } catch (e) { console.error('Quiz com IA falhou, usando o automático:', e.message); }
    }
    qz ||= gerarQuizAutomatico(lit, t);
    if (!qz) throw new Error('sem perguntas');
    db.quiz[t] = { ...qz, criado: Date.now() };
    for (const d of Object.keys(db.quiz).sort().slice(0, -14)) delete db.quiz[d];
    save();
    return db.quiz[t];
  })().finally(() => quizPending.delete(t));
  quizPending.set(t, job);
  return job;
}

function resultadoQuiz(qz, answers) {
  const itens = qz.perguntas.map((p, i) => ({ correta: p.correta, escolhida: answers[i], explicacao: p.explicacao }));
  return { itens, acertos: itens.filter(x => x.correta === x.escolhida).length, total: itens.length };
}

// ---------------------------------------------------------------- http
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp',
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  // health check: o Render e o monitor externo batem aqui (resposta leve, sem tocar nos dados)
  if (url.pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ ok: true, online: online.size, uptime: Math.round(process.uptime()) }));
  }
  if (url.pathname === '/api/config') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
    return res.end(JSON.stringify({ googleClientId: GOOGLE_CLIENT_ID || null }));
  }
  if (url.pathname === '/api/liturgia') {
    try {
      const data = await getLiturgia();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(data));
    } catch (e) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Não foi possível buscar a liturgia agora.' }));
    }
    return;
  }
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  if (p === '/conheca' || p === '/conheca/') p = '/conheca.html'; // página de divulgação
  const file = path.normalize(path.join(PUBLIC_DIR, p));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) { res.writeHead(403); return res.end(); }
  // etiqueta de versão (tamanho + data do arquivo): o navegador confere e, se nada mudou, não baixa de novo (304)
  fs.stat(file, (errS, st) => {
    if (errS || !st.isFile()) { res.writeHead(404); return res.end('Não encontrado'); }
    const etag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, { ETag: etag, 'Cache-Control': 'no-cache' }); return res.end(); }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); return res.end('Não encontrado'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: etag, 'Content-Length': buf.length });
      res.end(buf);
    });
  });
});

const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 });
wss.on('connection', ws => {
  conns.set(ws, {});
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    const h = handlers[m?.t];
    if (!h) return;
    Promise.resolve().then(() => h(ws, m)).catch(e => console.error('Erro ao tratar', m.t, e));
  });
  ws.on('close', () => dropConn(ws));
});

// Conexões vivas, virada do dia e missa
let lastDay = today();
setInterval(() => {
  for (const ws of conns.keys()) {
    if (!ws.isAlive) { ws.terminate(); dropConn(ws); continue; }
    ws.isAlive = false; ws.ping();
  }
  const t = today();
  if (t !== lastDay) { lastDay = t; broadcast({ t: 'newDay' }); broadcastState(); }
}, 20000);
setInterval(acompanharMissa, Math.max(200, 10000 / VEL_TESTE));

// ---------------------------------------------------------------- avisos diários no celular
// 19h55: a missa das 20h vai começar (para todos). 15h: quem ainda não cumpriu as missões do dia.
// Quem está no jogo recebe um aviso na tela; quem está fora recebe a notificação (se ativou os avisos).
// Cada aviso sai uma vez por dia, só dentro da sua janela (se o servidor reiniciar depois, não manda atrasado).
const AVISOS_DIARIOS = [
  { id: 'missa20', inicio: 19 * 3600 + 55 * 60, fim: 20 * 3600 + 10 * 60 },
  { id: 'tarde', inicio: 15 * 3600, fim: 15 * 3600 + 30 * 60 },
];
function avisar(uid, texto) {
  const ws = online.get(uid);
  if (ws) send(ws, { t: 'toast', text: texto });
  else enviarPush(uid, texto);
}
function textoMissoesFaltando(p) {
  const falta = [!p?.lectio && 'Lectio Divina', !p?.terco && 'Santo Terço', QUIZ_OBRIGATORIO && !p?.quiz && 'Quiz'].filter(Boolean);
  return falta.length > 1 ? `${falta.slice(0, -1).join(', ')} e ${falta.at(-1)}` : falta[0];
}
function avisosDiarios() {
  const t = today(), seg = segundosDoDia();
  const enviados = db.config.avisosDiarios ||= {};
  for (const a of AVISOS_DIARIOS) {
    if (seg < a.inicio || seg >= a.fim || enviados[a.id] === t) continue;
    enviados[a.id] = t; save();
    if (a.id === 'missa20') {
      for (const u of ativos()) avisar(u.id, '⛪ A missa das 20h vai começar na Igreja Matriz. Entre no jogo e participe: vale tijolos!');
    } else {
      const f = faseDoDia(t);
      const prog = db.progress[t] || {};
      const fase = db.completed.includes(t) ? 'A fase de hoje já passou: cumpra e ganhe o bônus também.'
        : `A fase precisa de ${f.precisa} irmãos e ${f.cumpriram} já cumpriram.`;
      for (const u of ativos()) {
        if (missoesCompletas(prog[u.id]) || descansando(t, u.id)) continue;
        avisar(u.id, `🙏 ${u.name.split(' ')[0]}, ainda falta: ${textoMissoesFaltando(prog[u.id])}. ${fase}`);
      }
    }
    console.log(`  🔔 Aviso diário enviado: ${a.id} (${t})`);
  }
}
setInterval(avisosDiarios, 30000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  🙏 Servos rodando em http://localhost:${PORT}`);
  console.log(`     Na mesma rede Wi-Fi, outras pessoas podem entrar pelo IP deste computador.\n`);
  if (!GOOGLE_CLIENT_ID) console.warn('  ⚠️  GOOGLE_CLIENT_ID não configurado: ninguém consegue entrar. Coloque o ID no arquivo .env (veja o README).\n');
});
