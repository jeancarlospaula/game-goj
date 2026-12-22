// Servos (jornada de oração em comunidade): cliente
import { TILE, W, H, MAP, AREAS, INTERACT, GARDEN_SLOTS, LOTS, tileAt, isWalkable, areaAt, lotAt, isSeat, seatFacing, lotById } from './map.js';
import { renderMap, charSheet, npcSheet, drawGardenFlower, drawLot, SHIRTS, cabineRoda } from './art.js';
import { missaNoMomento, roteiro, atoresNoMomento, faseAtual, momentosDaMissa } from './missa.js';
import { tempoLiturgico } from './calendario.js';
import { lotLiberado, portaEm, ZONA_PRACA_Y, FACHADAS, ENFEITES, caminhavelCidade, SAIDAS, MIOLO_ABERTO } from './map.js';
import { drawPresepio, drawCoroaAdvento, drawCirio, drawVeuRoxo, drawFloresMaria, drawBandeirinhas, drawBarraca, drawLuzesNatal, drawArvoreNatal } from './art.js';
import { BUILDINGS, DECORACOES, ACESSORIOS, RODA_VOLTA_MS, RODA_CABINES, cabineDeBaixo, PEIXES } from './city.js';
import { planta, entraveis, loteDaCena, MOVEIS_CASA } from './interiores.js';
import { renderInterior, VISUAL_NOVO } from './art.js';
import { PREDIOS } from './exteriores.js';
import { carregarTileset, tilesetPronto, desenharPeca } from './tileset.js';
import { folhaPersonagem, folhaMinistro, colunaQuadro, PW, PH } from './personagens.js';
import { predio32, carregarTileset32, pronto32, renderMap32, renderInterior32, desenharNaPraca, tamanho32, presepio32, arvoreNatal32, luzesNatal32, bandeirinhas32, barraca32, altos32, desenharAlto, altarNaFrente, encostoCadeira32, luzesFachada32, guirlanda32, luzesPonte32, PONTES32, coroaAdvento32 } from './render32.js';
import * as UI from './ui.js';
import { iniciarVoz, onVozGrupo, onRtc, falando } from './voz.js';
import { sugerirInstalar } from './instalar.js';
import { configurarPush, sincronizarPush, sugerirPush, desativarPush } from './notificacoes.js';
import { iniciarMusica, musicaDoLugar } from './musica.js';

const { $, h } = UI;
const STEP_MS = 170;
const DIRS = [[0, 1], [-1, 0], [1, 0], [0, -1]]; // baixo, esquerda, direita, cima (também é a direção do sprite)
const DIAG = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
const DIRS8 = [...DIRS, ...DIAG];
// para onde o sprite olha ao andar (dx, dy): na diagonal, vira para o lado
const facingOf = (dx, dy) => (dx < 0 ? 1 : dx > 0 ? 2 : dy < 0 ? 3 : 0);
// pode ir de (x,y) para (x+dx,y+dy)? Na diagonal, os dois vizinhos precisam estar livres (não corta quina)
// Só interage com algo do mesmo ambiente (ex.: o mural do Salão só de dentro do Salão, nunca através da parede)
const sameArea = (ax, ay, bx, by) => C.area(ax, ay) === C.area(bx, by);
const canStep = (x, y, dx, dy) => C.walk(x + dx, y + dy) && (!dx || !dy || (C.walk(x + dx, y) && C.walk(x, y + dy)));

// ------------------------------------------------------------------ cenas: a cidade e os interiores das construções
const CIDADE = { id: 'cidade', w: W, h: H, tile: tileAt, walk: (x, y) => caminhavelCidade(x, y, predios(), app.state?.presepio), seat: isSeat, seatFacing, area: (x, y) => areaAt(x, y).id };
let C = CIDADE;                       // cena onde o jogador local está
const cenasInteriores = new Map();
function cenaDe(id) {
  if (!id || id === 'cidade') return CIDADE;
  const lotId = loteDaCena(id);
  const b = (CIDADE_COMPLETA ? predios() : app.state?.buildings)?.[lotId];
  const pl = b?.done && planta(b.type, b.moveis);
  if (!pl) return cenasInteriores.get(id) || CIDADE;
  const antiga = cenasInteriores.get(id);
  if (antiga && antiga.chave === pl.chave) return antiga;   // mesma mobília: reaproveita o desenho
  const def = BUILDINGS[b.type];
  const velas = [];
  pl.grid.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === 'k') velas.push([x, y]); }));
  const cena = {
    id, lotId, type: b.type, chave: pl.chave, w: pl.w, h: pl.h, tile: pl.tile, walk: pl.walk, seat: pl.seat, seatFacing: pl.seatFacing, area: () => id,
    entrada: pl.entrada, porta: pl.porta, canvas: VISUAL_NOVO && pronto32() ? renderInterior32(pl) : renderInterior(pl), velas, nome: def.pessoal ? `Casa de ${b.ownerName}` : def.nome,
  };
  cenasInteriores.set(id, cena);
  return cena;
}
const mesmaCena = e => (e.cena || 'cidade') === C.id;
// Entrar e sair: normalmente pelo servidor; na visualização (?cidade=completa), só na tela de quem abriu
function entrarNo(lotId) {
  if (!CIDADE_COMPLETA) return app.send({ t: 'entrar', lotId });
  const cena = cenaDe('int:' + lotId);
  if (cena === CIDADE) return;
  local.cidadePos = { x: local.x, y: local.y };
  local.visao = true; local.cena = cena.id; C = cena;
  const { x, y } = cena.entrada;
  Object.assign(local, { x, y, rx: x, ry: y, fx: x, fy: y, d: 3, moving: false, sit: false });
  path = []; pendingInteract = null; saindo = false; lastArea = null;
}
function sairDa() {
  if (!local?.visao) return app.send({ t: 'sair' });
  const { x, y } = local.cidadePos;
  local.visao = false; local.cena = 'cidade'; C = CIDADE;
  Object.assign(local, { x, y, rx: x, ry: y, fx: x, fy: y, d: 0, moving: false, sit: false });
  path = []; pendingInteract = null; saindo = false; lastArea = null;
}

// coisas com que se interage dentro das construções
const INTERACT_INTERIOR = { i: { id: 'lote', label: 'Sobre esta construção' }, S: { id: 'sacrario', label: 'Visitar o Santíssimo' } };
let saindo = false;

const canvas = $('#game');
const ctx = canvas.getContext('2d');
let mapCanvas = renderMap();
// Tileset 32x32 (tudo desenhado pixel a pixel): os prédios e enfeites da praça usam sempre;
// no visual Novo, o mapa, os interiores e as construções do bairro também
// tela de carregamento: barra do download do tileset, depois "montando a cidade", e some quando está pronto
const telaCarregando = {
  barra: p => { const b = $('#carregando-barra'); if (b) b.style.width = Math.max(6, Math.round(p * 90)) + '%'; },
  texto: t => { const e = $('#carregando-txt'); if (e) e.textContent = t; },
  some: () => { const el = $('#carregando'); if (!el) return; el.classList.add('some'); setTimeout(() => el.remove(), 400); },
};
carregarTileset32(telaCarregando.barra).then(ok32 => {
  if (!ok32 || !VISUAL_NOVO) return telaCarregando.some();
  telaCarregando.barra(1); telaCarregando.texto('Montando a cidade…');
  setTimeout(() => {                                       // deixa a tela mostrar o texto antes do trabalho pesado
    mapCanvas = renderMap32();
    cenasInteriores.clear();
    if (C !== CIDADE) C = cenaDe(C.id);
    const b = $('#carregando-barra'); if (b) b.style.width = '100%';
    requestAnimationFrame(() => requestAnimationFrame(telaCarregando.some));
  }, 30);
});

const candles = [];
const lamps = [];
const windows = [];
const interactTiles = [];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const c = MAP[y][x];
  if (c === 'k') candles.push([x, y]);
  if (c === 'l') lamps.push([x, y]);
  if (c === 'G') windows.push([x, y]);
  if (INTERACT[c]) interactTiles.push([x, y, c]);
}

// ------------------------------------------------------------------ visualização: ?cidade=completa
// Mostra todos os lotes construídos, só na tela de quem abriu (não muda nada no servidor).
const CIDADE_COMPLETA = new URLSearchParams(location.search).get('cidade') === 'completa';
let prediosVisao = null;
function predios() {
  if (!CIDADE_COMPLETA) return app.state?.buildings || {};
  if (prediosVisao) return prediosVisao;
  const nomes = ['Maria', 'José', 'Ana', 'Pedro', 'Clara', 'João', 'Teresa', 'Paulo', 'Rita', 'Lucas', 'Marta', 'Tiago', 'Inês', 'Bento', 'Rosa', 'André', 'Lúcia', 'Mateus', 'Cecília', 'Francisco'];
  const comunitarias = Object.keys(BUILDINGS).filter(t => !BUILDINGS[t].pessoal);
  const decor = ['cerca', 'flores', 'luzes', 'arvore'];
  const rnd = i => { let x = Math.imul(i + 1, 2654435761) >>> 0; x ^= x >>> 15; return (x % 1000) / 1000; };
  prediosVisao = {};
  let c = 0, casa = 0;
  LOTS.forEach((lot, i) => {
    if (TERRENOS_LIVRES_VISAO.has(lot.id)) return;   // terreno vazio para testar a construção
    // uma construção comunitária a cada 3 lotes (todas aparecem), o resto são casas
    const comunitaria = i % 3 === 1;
    const type = comunitaria ? comunitarias[c++ % comunitarias.length] : 'casa';
    const d = BUILDINGS[type];
    prediosVisao[lot.id] = {
      type, cost: d.custo, progress: d.custo, done: true, completedAt: Date.now(), startedByName: 'Visualização',
      ownerName: type === 'casa' ? nomes[casa++ % nomes.length] : null, shirt: Math.floor(rnd(i) * 10), moveis: type === 'casa' ? Object.keys(MOVEIS_CASA) : [],
      decor: type === 'casa' ? decor.filter((_, k) => rnd(i * 7 + k) > 0.45) : [], contributors: {},
    };
  });
  return prediosVisao;
}

// ------------------------------------------------------------------ modo de teste (?cidade=completa)
// Na visualização, construir, doar, mobiliar, decorar e comprar acessórios acontecem só na tela, com tijolos de teste.
const TERRENOS_LIVRES_VISAO = new Set(['L1-5']);  // primeiro lote à direita da avenida
const teste = { bricks: 999, itens: [], acc: null };
const ACOES_TESTE = new Set(['build', 'contribute', 'cancelBuild', 'comprar', 'equipar', 'atividade', 'pescaLancar', 'pescaPuxar', 'pescaInfo']);

// Estado do servidor com as coisas do modo de teste por cima
function estadoDeTeste(st) {
  if (!CIDADE_COMPLETA || !st) return st;
  return {
    ...st, buildings: predios(), completedCount: Math.max(st.completedCount, 99),
    members: st.members.map(m => (m.id === app.me?.id ? { ...m, bricks: teste.bricks, avatar: { ...m.avatar, acc: teste.acc || undefined } } : m)),
  };
}

function acaoDeTeste(msg) {
  if (['atividade', 'pescaLancar', 'pescaPuxar', 'pescaInfo'].includes(msg.t)) return passeioDeTeste(msg);
  const me = app.me, b = predios()[msg.lotId];
  const aviso = t => UI.toast('🧪 ' + t);
  if (msg.t === 'build') {
    const d = BUILDINGS[msg.type];
    if (!d || b) return;
    predios()[msg.lotId] = {
      type: msg.type, cost: d.custo, progress: 0, done: false, startedBy: me.id, startedByName: me.name, startedAt: Date.now(),
      ownerId: d.pessoal ? me.id : null, ownerName: d.pessoal ? me.name : null, shirt: me.avatar?.shirt ?? 0, contributors: {}, decor: [], moveis: [],
    };
    aviso(`Obra começada: ${d.pessoal ? 'sua casa' : d.nome}. Doe tijolos de teste para terminar.`);
  } else if (msg.t === 'contribute') {
    if (!b || b.done) return;
    const pagar = Math.min(msg.amount | 0, teste.bricks, b.cost - b.progress);
    if (pagar <= 0) return;
    teste.bricks -= pagar; b.progress += pagar;
    (b.contributors[me.id] ||= { name: me.name, amount: 0 }).amount += pagar;
    if (b.progress >= b.cost) { b.done = true; b.completedAt = Date.now(); aviso(`${BUILDINGS[b.type].emoji} Ficou pronta! Entre para ver por dentro.`); burst(); }
  } else if (msg.t === 'cancelBuild') {
    if (!b || b.done) return;
    teste.bricks += b.contributors[me.id]?.amount || 0;
    delete predios()[msg.lotId];
  } else if (msg.t === 'comprar') {
    const tabela = { movel: MOVEIS_CASA, decoracao: DECORACOES, acessorio: ACESSORIOS }[msg.tipo];
    const it = tabela?.[msg.item];
    if (!it) return;
    if (teste.bricks < it.custo) return aviso(`Faltam ${it.custo - teste.bricks} tijolos de teste.`);
    if (msg.tipo === 'acessorio') { if (teste.itens.includes(msg.item)) return; teste.itens.push(msg.item); teste.acc = msg.item; }
    else {
      if (!b?.done) return;
      const lista = msg.tipo === 'movel' ? (b.moveis ||= []) : (b.decor ||= []);
      if (lista.includes(msg.item)) return;
      lista.push(msg.item);
    }
    teste.bricks -= it.custo;
    aviso(`Comprado: ${it.nome}.`);
  } else if (msg.t === 'equipar') {
    teste.acc = msg.item || null;
  }
  if (msg.t === 'comprar' && msg.tipo === 'acessorio' || msg.t === 'equipar') local.avatar = { ...local.avatar, acc: teste.acc || undefined };
  atualizarTeste(msg);
}

// Redesenha o que depende do modo de teste (HUD, painel aberto, interior)
function atualizarTeste(msg) {
  app.state = estadoDeTeste(app.state);
  UI.renderHud(app);
  if (C !== CIDADE) C = cenaDe(C.id);
  const painel = $('#modal .panel');
  if (painel?.dataset.lot) UI.openLote(app, painel.dataset.lot);
  if (painel?.dataset.painel === 'perfil') app.send({ t: 'perfilGet' });
}

// ------------------------------------------------------------------ estado
const app = {
  ws: null, me: null, state: null, token: localStorage.getItem('token'),
  send(msg) {
    if (CIDADE_COMPLETA && ACOES_TESTE.has(msg.t)) return acaoDeTeste(msg);              // modo de teste: só na tela
    if (local?.visao && ['move', 'sit', 'entrar', 'sair'].includes(msg.t)) return; // dentro de um prédio da visualização: só na tela
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(msg));
  },
  // envia e espera a resposta de um tipo
  waiters: new Map(),
  request(msg, replyType, timeout = 90000) {
    return new Promise((resolve, reject) => {
      const list = this.waiters.get(replyType) || [];
      const timer = setTimeout(() => reject(new Error('timeout')), timeout);
      list.push(v => { clearTimeout(timer); resolve(v); });
      this.waiters.set(replyType, list);
      this.send(msg);
    });
  },
  missoesPendentes: () => missoesPendentes(),
  irParaMissao: id => irParaMissao(id),
  openPanel(id, arg) {
    if (!this.state) return;
    ({ lectio: UI.openLectio, terco: UI.openTerco, quadro: UI.openQuadro, mural: UI.openMural, sacrario: UI.openSacrario, quiz: UI.openQuiz, lote: abrirLote,
      intencoes: UI.openIntencoes, confissao: UI.openConfissao, viasacra: UI.openViaSacra, presepio: UI.openPresepio, perfil: UI.openPerfil })[id]?.(this, arg);
  },
};
window.app = app;
app.visaoCidade = CIDADE_COMPLETA; // ?cidade=completa: o HUD mostra um aviso

const players = new Map(); // id -> entidade
let local = null;           // entidade do jogador local
let confetti = [];

function makeEntity(p) {
  return { id: p.id, name: p.name, avatar: p.avatar, x: p.x, y: p.y, d: p.d || 0, rx: p.x, ry: p.y, fx: p.x, fy: p.y, t0: 0, moving: false, walkT: 0, bubble: null, sit: !!p.s, cena: p.cena || 'cidade', at: p.at || null };
}

// ------------------------------------------------------------------ rede
let loginUI = null;
let reconnectDelay = 1000;

function connect() {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  app.ws = ws;
  ws.onopen = () => {
    reconnectDelay = 1000;
    $('#offline').hidden = true;
    if (app.token) app.send({ t: 'auth', token: app.token });
    else showLogin();
  };
  ws.onmessage = e => {
    let m; try { m = JSON.parse(e.data); } catch { return; }
    onMessage(m);
  };
  ws.onclose = () => {
    if (app.kicked) return;
    if (app.me) $('#offline').hidden = false;
    setTimeout(connect, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 1.6, 10000);
  };
}

async function showLogin(error) {
  await configPronta;
  loginUI = UI.showLoginGoogle({ error });
  if (!app.config.googleClientId) { loginUI.setError('O login com Google ainda não foi configurado no servidor (GOOGLE_CLIENT_ID no arquivo .env).'); return; }
  app.googleBotao(document.querySelector('#login .google-btn'), credential => app.send({ t: 'google', credential }))
    .catch(() => loginUI.setError('Não consegui carregar o botão do Google. Verifique a internet e recarregue a página.'));
}

// ------------------------------------------------------------------ login com Google (Google Identity Services)
app.config = { googleClientId: null };
const configPronta = fetch('/api/config').then(r => r.json()).then(c => { app.config = c; }).catch(() => {});
let gsiCarregando = null;
function carregarGoogle() {
  gsiCarregando ||= new Promise((resolve, reject) => {
    const sc = document.createElement('script');
    sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true;
    sc.onload = resolve; sc.onerror = () => { gsiCarregando = null; reject(new Error('não carregou')); };
    document.head.append(sc);
  });
  return gsiCarregando;
}
// Desenha o botão oficial do Google em `el`; devolve false se o login com Google não estiver configurado
app.googleBotao = async (el, onCredential) => {
  await configPronta;
  if (!app.config.googleClientId || !el) return false;
  await carregarGoogle();
  google.accounts.id.initialize({ client_id: app.config.googleClientId, callback: r => onCredential(r.credential), ux_mode: 'popup', auto_select: false });
  google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', locale: 'pt-BR', width: Math.min(320, el.clientWidth || 300) });
  return true;
};

function onMessage(m) {
  if (CIDADE_COMPLETA && m.t === 'perfil') { // perfil do servidor com os tijolos e acessórios de teste
    Object.assign(m, { bricks: teste.bricks, itens: teste.itens, acc: teste.acc, minhaCasa: Object.entries(predios()).find(([, b]) => b.ownerId === app.me?.id && b.done)?.[0] || null });
  }
  const ws = app.waiters.get(m.t);
  if (ws?.length) { app.waiters.delete(m.t); ws.forEach(fn => fn(m)); }
  switch (m.t) {
    case 'authError':
      if (!m.msg) { app.token = null; localStorage.removeItem('token'); showLogin(); }
      else if (loginUI) loginUI.setError(m.msg);
      else showLogin(m.msg);
      break;
    case 'googleNovo':
      loginUI = UI.showGoogleCadastro({
        nome: m.nome,
        onSubmit: (name, nascimento, avatar, convite) => app.send({ t: 'googleCadastro', ticket: m.ticket, name, nascimento, avatar, convite }),
        onVoltar: () => showLogin(),
      });
      break;
    case 'welcome': {
      app.token = m.token; localStorage.setItem('token', m.token);
      app.me = m.me; app.state = estadoDeTeste(m.state);
      descreverDispositivo().then(nome => nome && app.send({ t: 'dispositivo', nome })).catch(() => {});   // auditoria: aparelho usado
      syncClock(m.state);
      players.clear();
      local = makeEntity(m.me);
      C = CIDADE; saindo = false;
      players.set(m.me.id, local);
      for (const p of m.players) players.set(p.id, makeEntity(p));
      UI.hideLogin();
      carregarChat(m.chat); // histórico do bate-papo (últimos 7 dias)
      onVozGrupo({ voz: false, membros: [] }); // conexão nova: nenhuma conversa de voz aberta
      atualizarPasseio();
      $('#ui').hidden = false;
      UI.renderHud(app);
      updateOnline();
      loginUI = null;
      if (!localStorage.getItem('helpSeen')) { localStorage.setItem('helpSeen', '1'); UI.openHelp(); }
      sugerirInstalar(); // celular: oferece o atalho na tela inicial
      configurarPush(m.push); sincronizarPush(app).catch(() => {}); sugerirPush(app); // avisos no celular
      (m.avisos || []).forEach((txt, i) => setTimeout(() => UI.toast(txt, 8000), 800 + i * 1200)); // recados que chegaram enquanto estava fora
      for (const mb of m.state.members) if (mb.aniversarioHoje && mb.id !== m.me.id) setTimeout(() => UI.toast(`🎂 Hoje é aniversário de ${mb.name}! Dê parabéns no Quadro das Fases.`, 8000), 2500);
      break;
    }
    case 'vozGrupo': onVozGrupo(m); break;
    case 'atividade': { const e = players.get(m.id); if (e) e.at = m.at; if (e === local) atualizarPasseio(); break; }
    case 'pescaLancada': case 'pescaResultado': case 'pescaInfo': UI.onPesca(app, m); break;
    case 'confissaoInfo': case 'confissaoOk': UI.onConfissao(app, m); break;
    case 'rtc': onRtc(m); break;
    case 'join': players.set(m.player.id, makeEntity(m.player)); updateOnline(); break;
    case 'cena': {
      // alguém (ou eu) entrou numa construção ou voltou para a cidade
      const e = players.get(m.id); if (!e) break;
      Object.assign(e, { cena: m.cena, x: m.x, y: m.y, rx: m.x, ry: m.y, fx: m.x, fy: m.y, d: m.d, moving: false, sit: false });
      if (e === local) {
        C = cenaDe(m.cena);
        path = []; pendingInteract = null; saindo = false; lastArea = null;
        if (C === CIDADE && m.cena !== 'cidade') app.send({ t: 'sair' }); // não consegui montar o interior: volta para a cidade
      }
      break;
    }
    case 'leave': players.delete(m.id); updateOnline(); break;
    case 'dispositivos': app.dispositivos = m.lista; if ($('#modal .panel h2')?.textContent === 'Quadro das Fases') UI.openQuadro(app); break;
    case 'porta': // o servidor confirmou a passagem pela porta
      if (local && (local.x !== m.x || local.y !== m.y) && !path.length) Object.assign(local, { x: m.x, y: m.y, rx: m.x, ry: m.y, fx: m.x, fy: m.y, d: m.d, moving: false });
      break;
    case 'move': {
      const e = players.get(m.id); if (!e) break;
      if (Math.abs(m.x - e.x) + Math.abs(m.y - e.y) > 3) { e.rx = e.fx = m.x; e.ry = e.fy = m.y; }
      else { e.fx = e.rx; e.fy = e.ry; }
      e.dur = STEP_MS * Math.max(1, Math.hypot(m.x - e.fx, m.y - e.fy));
      e.x = m.x; e.y = m.y; e.d = m.d; e.t0 = performance.now(); e.moving = true; e.sit = !!m.s;
      break;
    }
    case 'chat': {
      const e = players.get(m.id);
      if (e) e.bubble = { text: m.text, until: performance.now() + 7000 };
      addChat(m);
      break;
    }
    case 'chatApagado': apagarDoChat(m.n); break;
    case 'renomeado': {
      const e = players.get(m.id); if (e) e.name = m.name;
      if (m.id === app.me?.id) app.me.name = m.name;
      break;
    }
    case 'avatar': {
      const e = players.get(m.id); if (e) e.avatar = m.avatar;
      if (m.id === app.me?.id) app.me.avatar = m.avatar;
      break;
    }
    case 'state': {
      const prevComplete = app.state?.todayComplete;
      app.state = estadoDeTeste(m.state);
      syncClock(m.state);
      if (C !== CIDADE) C = cenaDe(C.id); // a mobília pode ter mudado: redesenha o interior
      if (app.me) {
        const mine = m.state.members.find(x => x.id === app.me.id);
        if (mine) app.me.isAdmin = mine.isAdmin;
      }
      UI.renderHud(app);
      updateOnline();
      // Atualiza o quadro/mural se estiver aberto
      const title = $('#modal .panel h2')?.textContent;
      if (title === 'Quadro das Fases') UI.openQuadro(app);
      if (title === 'Mural da Palavra') UI.openMural(app);
      if ($('#modal .panel')?.dataset.lot) UI.openLote(app, $('#modal .panel').dataset.lot);
      void prevComplete;
      break;
    }
    case 'celebrate': celebrate(m); break;
    case 'perfeito': UI.toast(`🌼 Dia perfeito! Todo o grupo rezou hoje. O bônus da fase dobrou: +${m.extra} 🧱 para cada um que cumpriu`, 9000); burst(); break;
    case 'meta': UI.toast(`🏆 Meta do mês cumprida: ${m.texto}! +${m.bonus} 🧱 para cada um`, 9000); burst(); break;
    case 'perfil': if ($('#modal .panel')?.dataset.painel === 'perfil') UI.openPerfil(app, m); break;
    case 'intencoes': if ($('#modal .panel')?.dataset.painel === 'intencoes') UI.openIntencoes(app, m); break;
    case 'missaRespOk': respondidas.add(`${missaAtual?.hora}-${m.idx}`); break;
    case 'sitDenied':
      if (local) {
        local.sit = false; local.fx = local.rx; local.fy = local.ry; local.x = m.x; local.y = m.y;
        local.dur = STEP_MS; local.t0 = performance.now(); local.moving = true;
        UI.toast('Esse lugar já está ocupado.');
      }
      break;
    case 'built': UI.toast(m.text, 7000); burst(); break;
    case 'toast': UI.toast(m.text); break;
    case 'newDay': UI.resetDailyCaches(); UI.toast('☀️ Um novo dia começou: nova fase, nova missão!'); break;
    case 'kicked':
      app.kicked = true;
      $('#offline-msg').textContent = m.msg;
      $('#offline-btn').hidden = false;
      $('#offline-btn').onclick = () => location.reload();
      $('#offline').hidden = false;
      break;
  }
}

function updateOnline() {
  const el = $('#online');
  el.innerHTML = `<b>${players.size}</b><span class="rot"> online</span>`; // no celular aparece só o número
  el.title = `${players.size} ${players.size === 1 ? 'pessoa' : 'pessoas'} online agora`;
}

// ------------------------------------------------------------------ chat
// O servidor guarda os últimos 7 dias; ao entrar, chega o histórico. Separado por dia, com horário,
// uma linha "mensagens novas" onde a pessoa parou de ler e o número de não lidas no botão.
let chatMsgs = [], naoLidas = 0, diaDoUltimo = null;
const chaveLido = () => `chatLido:${app.me?.id || ''}`;
const chatLido = () => Number(localStorage.getItem(chaveLido()) || 0);
const fmtDia = {}, fmtHoraChat = {};
function diaDe(ts) {
  const tz = app.state?.tz || 'America/Sao_Paulo';
  return (fmtDia[tz] ||= new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })).format(ts);
}
function horaDe(ts) {
  const tz = app.state?.tz || 'America/Sao_Paulo';
  return (fmtHoraChat[tz] ||= new Intl.DateTimeFormat('pt-BR', { timeZone: tz, hour: '2-digit', minute: '2-digit' })).format(ts);
}
function nomeDoDia(ts) {
  const d = diaDe(ts), hoje = diaDe(Date.now() + clockOffset), ontem = diaDe(Date.now() + clockOffset - 86400000);
  if (d === hoje) return 'Hoje';
  if (d === ontem) return 'Ontem';
  const tz = app.state?.tz || 'America/Sao_Paulo';
  const s = new Intl.DateTimeFormat('pt-BR', { timeZone: tz, weekday: 'long', day: '2-digit', month: '2-digit' }).format(ts);
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function elMsg(m) {
  const mine = m.id === app.me?.id;
  const el = h('div', { class: 'msg' + (mine ? ' mine' : ''), 'data-n': m.n },
    h('span', { class: 'hora' }, horaDe(m.ts)), h('b', {}, m.name + ': '), m.text);
  if (app.me?.isAdmin && m.n) {
    el.append(h('button', { class: 'apagar', title: 'Apagar para todos', onclick: ev => UI.confirmar(ev, 'Apagar para todos?', () => app.send({ t: 'chatApagar', n: m.n })) }, '🗑'));
  }
  return el;
}
function separadorDia(ts) { diaDoUltimo = diaDe(ts); return h('div', { class: 'chat-dia' }, nomeDoDia(ts)); }
function marcarLido() {
  const ult = chatMsgs.at(-1)?.ts || 0;
  if (ult > chatLido()) localStorage.setItem(chaveLido(), String(ult));
  naoLidas = 0; atualizarBadge();
}
function atualizarBadge() {
  const b = $('#chattoggle');
  b.classList.toggle('novo', naoLidas > 0);
  b.dataset.n = naoLidas > 99 ? '99+' : String(naoLidas);
}
// Histórico inteiro (ao entrar ou reconectar)
function carregarChat(lista) {
  const log = $('#chatlog');
  chatMsgs = lista || []; diaDoUltimo = null;
  const lido = chatLido();
  const primeiraNova = lido ? chatMsgs.findIndex(m => m.ts > lido && m.id !== app.me?.id) : -1; // quem nunca leu não vê a linha
  naoLidas = primeiraNova < 0 ? 0 : chatMsgs.slice(primeiraNova).filter(m => m.id !== app.me?.id).length;
  const els = [];
  chatMsgs.forEach((m, i) => {
    if (diaDe(m.ts) !== diaDoUltimo) els.push(separadorDia(m.ts));
    if (i === primeiraNova) els.push(h('div', { class: 'chat-novas' }, 'mensagens novas'));
    els.push(elMsg(m));
  });
  log.replaceChildren(...els);
  $('#chat').classList.toggle('has', chatMsgs.length > 0);
  if (chatVisivel()) { rolarChat(); marcarLido(); } else atualizarBadge();
}
// Sempre abre na mensagem mais nova (a linha "mensagens novas" fica como marcador, rolando para cima).
// Repete depois que a tela aparece: logo após o login o chat ainda está escondido e não rola.
function rolarChat() {
  const log = $('#chatlog');
  const fim = () => { log.scrollTop = log.scrollHeight; };
  fim(); requestAnimationFrame(fim); setTimeout(fim, 300);
}
function addChat(m) {
  const log = $('#chatlog');
  const mine = m.id === app.me?.id;
  if (!mine) log.querySelector('.chat-novas')?.remove(); // a linha antiga sai quando chegam mensagens ao vivo e a pessoa já leu
  chatMsgs.push(m);
  if (diaDe(m.ts) !== diaDoUltimo) log.append(separadorDia(m.ts));
  log.append(elMsg(m));
  while (log.children.length > 260) log.firstChild.remove();
  log.scrollTop = log.scrollHeight;
  $('#chat').classList.add('has');
  if (chatVisivel()) marcarLido();
  else if (!mine) { naoLidas++; atualizarBadge(); }
}
function apagarDoChat(n) {
  chatMsgs = chatMsgs.filter(m => m.n !== n);
  const el = $('#chatlog').querySelector(`.msg[data-n="${n}"]`); if (!el) return;
  const antes = el.previousElementSibling, depois = el.nextElementSibling;
  el.remove();
  if (antes?.classList.contains('chat-dia') && (!depois || depois.classList.contains('chat-dia'))) antes.remove(); // dia que ficou vazio
}
// Chat: no celular começa fechado (classe "open" abre); no computador começa aberto (classe "fechado" minimiza, e o jogo lembra)
const ehCelular = () => innerWidth <= 700;
const chatVisivel = () => (ehCelular() ? $('#chat').classList.contains('open') : !$('#chat').classList.contains('fechado'));
function abrirChat(abrir) {
  const chat = $('#chat');
  if (ehCelular()) chat.classList.toggle('open', abrir);
  else { chat.classList.toggle('fechado', !abrir); localStorage.setItem('chatFechado', abrir ? '0' : '1'); }
  if (abrir) { rolarChat(); marcarLido(); }
  atualizarBotaoChat();
}
function atualizarBotaoChat() {
  const b = $('#chattoggle'), aberto = chatVisivel();
  b.textContent = aberto ? (ehCelular() ? '✕' : '–') : '💬';
  b.title = aberto ? 'Minimizar o chat' : 'Abrir o chat';
}
$('#chat').classList.toggle('fechado', localStorage.getItem('chatFechado') === '1');
atualizarBotaoChat();
addEventListener('resize', atualizarBotaoChat);
$('#chatform').onsubmit = e => {
  e.preventDefault();
  const inp = $('#chatinput');
  const text = inp.value.trim();
  if (text) app.send({ t: 'chat', text });
  inp.value = '';
  inp.blur();
};
iniciarVoz(app);
iniciarMusica($('#btn-musica'));
$('#chattoggle').onclick = () => abrirChat(!chatVisivel());

// ------------------------------------------------------------------ entrada
const keys = new Set();
const tapped = new Set(); // teclas tocadas desde o último passo (para toques rápidos e combinações)
const KEYMAP = { ArrowDown: 0, s: 0, S: 0, ArrowLeft: 1, a: 1, A: 1, ArrowRight: 2, d: 2, D: 2, ArrowUp: 3, w: 3, W: 3 };
let path = [];
let pendingInteract = null;

// ------------------------------------------------------------------ onde fica cada missão
// Missões de hoje que ainda faltam, com o lugar no mapa (o objeto em que se toca para rezar)
const TILE_MISSAO = { lectio: 'L', terco: 'N', quiz: 'Q', novena: 'Z', viaSacra: 'V' };
const LUGAR_MISSAO = {};
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const id = Object.keys(TILE_MISSAO).find(k => TILE_MISSAO[k] === tileAt(x, y));
  if (id && !LUGAR_MISSAO[id]) LUGAR_MISSAO[id] = { x, y };
}
const LUGAR_PRESEPIO = LUGAR_MISSAO.novena;   // manjedoura (Z)
const LUGAR_MARIA = LUGAR_MISSAO.terco;       // imagem de Nossa Senhora (N)
function missoesPendentes() {
  const s = app.state; if (!s || !app.me) return [];
  const me = s.members.find(m => m.id === app.me.id);
  if (!me || me.descansando) return [];
  const tl = tempoLiturgico(s.today);
  const lista = [];
  if (!me.lectio) lista.push('lectio');
  if (!me.terco) lista.push('terco');
  if (me.quiz == null && s.quizObrigatorio) lista.push('quiz');
  if (tl.novena && !me.novena) lista.push('novena');
  if (tl.viaSacra && !me.viaSacra) lista.push('viaSacra');
  return lista.filter(id => LUGAR_MISSAO[id]).map(id => ({ id, ...LUGAR_MISSAO[id] }));
}
// anda até ao lado do objeto e abre a oração quando chegar
function andarAteObjeto(tx, ty, alvo) {
  if (Math.abs(tx - local.x) + Math.abs(ty - local.y) === 1 && sameArea(local.x, local.y, tx, ty)) { face(tx, ty); app.openPanel(alvo.id, alvo.arg); return true; }
  let best = null;
  for (const [dx, dy] of DIRS) {
    const nx = tx + dx, ny = ty + dy;
    if (!C.walk(nx, ny) || !sameArea(nx, ny, tx, ty)) continue; // chega pelo lado de dentro
    const p = findPath(local.x, local.y, nx, ny);
    if (p && (!best || p.length < best.length)) best = p;
  }
  if (best) { path = best; pendingInteract = { x: tx, y: ty, id: alvo.id, arg: alvo.arg }; }
  return !!best;
}
function irParaMissao(id) {
  const lugar = LUGAR_MISSAO[id];
  if (!local || !lugar) return;
  if (C !== CIDADE || local.at) return UI.toast('Saia daqui primeiro: a missão fica na cidade 🙂');
  if (local.sit) standUp();
  const alvo = INTERACT[tileAt(lugar.x, lugar.y)];
  if (andarAteObjeto(lugar.x, lugar.y, alvo)) return spawnClickMark(lugar.x, lugar.y);
  // a missão fica em outra sala: vai até a porta do caminho (entra ou sai pelo botão)
  const eu = salaDe(local.x, local.y), la = salaDe(lugar.x, lugar.y);
  const portas = eu !== 'fora' ? SAIDAS[eu] : FACHADAS.find(f => f.id === la)?.porta;
  let best = null;
  for (const [x, y] of portas || []) { const p = findPath(local.x, local.y, x, y); if (p && (!best || p.length < best.length)) best = p; }
  if (best) { path = best; pendingInteract = null; const [x, y] = best[best.length - 1] || [local.x, local.y]; spawnClickMark(x, y); UI.toast(eu !== 'fora' ? 'Chegando na porta: toque em "Sair" 🙂' : 'Chegando na porta: toque em "Entrar" 🙂'); }
}

// ------------------------------------------------------------------ dispositivo (só para auditoria da coordenação)
// O navegador não informa o nome que a pessoa deu ao aparelho: descreve o modelo (quando o Android informa),
// o sistema, o navegador e se o jogo foi aberto pelo atalho instalado. Ex.: "SM-A515F · Android 13 · Chrome".
async function descreverDispositivo() {
  const ua = navigator.userAgent || '';
  let modelo = '', so = '';
  const uad = navigator.userAgentData;
  if (uad?.getHighEntropyValues) {
    try {
      const v = await uad.getHighEntropyValues(['model', 'platformVersion']);
      modelo = (v.model || '').trim();
      if (uad.platform === 'Android') so = 'Android ' + (v.platformVersion || '').split('.')[0];
      else if (uad.platform === 'Windows') so = Number((v.platformVersion || '0').split('.')[0]) >= 13 ? 'Windows 11' : 'Windows 10';
      else if (uad.platform) so = uad.platform === 'macOS' ? 'Mac' : uad.platform;
    } catch { /* sem dicas do navegador: fica com o texto do navegador */ }
  }
  if (!so) {
    const m = ua.match(/Android (\d+)/) || ua.match(/(?:iPhone|CPU) OS (\d+)/);
    so = /iPhone/.test(ua) ? `iPhone · iOS ${m?.[1] || ''}`.trim() : /iPad/.test(ua) ? `iPad · iPadOS ${m?.[1] || ''}`.trim()
      : /Android/.test(ua) ? `Android ${m?.[1] || ''}`.trim() : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'Mac'
      : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux' : '';
  }
  const nav = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
    : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  const instalado = matchMedia?.('(display-mode: standalone)').matches || navigator.standalone;
  return [modelo, so, nav, instalado ? 'app instalado' : ''].filter(Boolean).join(' · ').slice(0, 80);
}

// ------------------------------------------------------------------ minimapa
// A cidade inteira na largura; na altura, uma janela que acompanha o jogador. Tocar nele leva até o lugar.
const COR_MINI = {
  '.': '#5f9e45', ',': '#cbbd99', v: '#d98cb0', t: '#2f6a2a', n: '#8a5a36', w: '#d8cfbf', G: '#7fb6e0', X: '#d8cfbf', W: '#9a5a3c', D: '#6b432a',
  f: '#efe7d6', m: '#f4f1ea', e: '#d6cdb9', c: '#b8322e', p: '#8a5a36', A: '#f4f1ea', L: '#c9a46a', S: '#e0b84a', k: '#efe7d6', C: '#8a5a36',
  U: '#9fc7e0', P: '#5f9e45', h: '#c9955e', T: '#a8784e', o: '#a8784e', K: '#a8784e', B: '#7a5236', M: '#7a5236', q: '#cfe3ef', N: '#9fc7e0',
  b: '#7a5236', s: '#b85c5c', r: '#b8322e', Q: '#2e4a3a', d: '#7d6a4f', l: '#cbbd99', I: '#c9a46a', V: '#efe7d6', Z: '#efe7d6', F: '#6d3f8f', R: '#8a5530',
  y: '#3d8fd1', j: '#a8784e', u: '#b9543a', z: '#cbbd99', x: '#120c08',
};
const mini = { el: $('#minimapa'), cv: $('#minimapa-cv'), base: null, px: 2, y0: 0, linhas: 0, ultimo: 0 };
let miniAberto = localStorage.getItem('minimapa') ? localStorage.getItem('minimapa') === '1' : innerWidth > 700;
function baseMinimapa() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { g.fillStyle = COR_MINI[tileAt(x, y)] || '#5f9e45'; g.fillRect(x, y, 1, 1); }
  return c;
}
function desenharMinimapa(now) {
  const el = mini.el, naCidade = !!local && C === CIDADE && !local.at && local.y >= ZONA_PRACA_Y; // dentro dos prédios da praça, fecha
  el.hidden = !local;
  el.classList.toggle('fechado', !miniAberto || !naCidade);
  el.classList.toggle('pendente', missoesPendentes().length > 0);
  if (!miniAberto || !naCidade || now - mini.ultimo < 120) return;
  mini.ultimo = now;
  mini.base ||= baseMinimapa();
  const px = innerWidth > 700 ? 2 : 1.6;
  // até onde a cidade já chegou (última rua liberada + uma); a janela vertical acompanha o jogador
  const fases = app.state?.completedCount ?? 0;
  const liberados = LOTS.filter(l => lotLiberado(l, fases, predios()).ok || predios()[l.id]);
  const fim = Math.min(H, Math.max(46, local.y + 12, ...liberados.map(l => l.y + 12))); // nunca deixa o jogador fora do mapa
  const linhas = Math.min(fim - ZONA_PRACA_Y, Math.round((innerWidth > 700 ? 170 : 130) / px));
  const y0 = Math.max(ZONA_PRACA_Y, Math.min(fim - linhas, Math.round(local.y - linhas / 2)));
  Object.assign(mini, { px, y0, linhas });
  const cv = mini.cv, w = Math.round(W * px), h = Math.round(linhas * px), r = devicePixelRatio || 1;
  if (cv.width !== w * r || cv.height !== h * r) { cv.width = w * r; cv.height = h * r; cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
  const g = cv.getContext('2d');
  g.setTransform(px * r, 0, 0, px * r, 0, -y0 * px * r);
  g.imageSmoothingEnabled = false;
  g.drawImage(mini.base, 0, 0);
  for (const l of LOTS) { // construções: telhado colorido; obras: laranja; travados: escuro
    const b = predios()[l.id];
    if (!b && lotLiberado(l, fases, predios()).ok) continue;
    g.fillStyle = !b ? 'rgba(20,14,8,.45)' : !b.done ? '#e0a32e' : b.type === 'lago' ? '#3d8fd1' : b.type === 'casa' ? '#c0603c' : '#8f5fbf';
    g.fillRect(l.x, l.y, l.w, l.h);
  }
  // área que aparece na tela
  g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1 / px;
  g.strokeRect(camX / TILE, camY / TILE, viewW / TILE, viewH / TILE);
  // pessoas: os irmãos em branco, você em amarelo piscando
  for (const e of players.values()) {
    if ((e.cena || 'cidade') !== 'cidade' || e === local) continue;
    g.fillStyle = '#ffffff'; g.fillRect(e.x - 0.5, e.y - 0.5, 2, 2);
  }
  // missões que faltam: pontos vermelhos pulsando (presos na borda quando ficam fora da janela)
  const pulso = 1 + 0.5 * Math.sin(now / 180);
  for (const ms of missoesPendentes()) {
    const my = Math.max(y0 + 1.5, Math.min(y0 + linhas - 1.5, ms.y + 0.5)), mx = ms.x + 0.5, r = 1.6 * pulso;
    g.fillStyle = '#ffffff'; g.fillRect(mx - r - 0.6, my - r - 0.6, 2 * r + 1.2, 2 * r + 1.2);
    g.fillStyle = '#e02020'; g.fillRect(mx - r, my - r, 2 * r, 2 * r);
  }
  if (Math.floor(now / 400) % 2 === 0) { g.fillStyle = '#ffe14d'; g.fillRect(local.x - 1, local.y - 1, 3, 3); }
  g.fillStyle = '#c0392b'; g.fillRect(local.x - 0.5, local.y - 0.5, 1, 1);
}
// no celular o minimapa e o painel de missões ficam no alto da tela: abrir um fecha o outro
const celularEstreito = () => matchMedia('(max-width: 700px)').matches;
function abrirMinimapa(abrir) { miniAberto = abrir; localStorage.setItem('minimapa', abrir ? '1' : '0'); mini.ultimo = 0; }
app.fecharMinimapa = () => { if (miniAberto && celularEstreito()) abrirMinimapa(false); };
$('#minimapa-btn').onclick = e => {
  e.stopPropagation();
  abrirMinimapa(!miniAberto);
  if (miniAberto && celularEstreito() && localStorage.getItem('hudMin') !== '1') { localStorage.setItem('hudMin', '1'); UI.renderHud(app); }
};
// tocar no minimapa: anda até o ponto (ou o lugar livre mais perto)
mini.cv.addEventListener('pointerdown', e => {
  e.stopPropagation();
  if (!local || C !== CIDADE || local.at || UI.modalOpen()) return;
  const rect = mini.cv.getBoundingClientRect();
  const tx = Math.floor((e.clientX - rect.left) / mini.px), ty = Math.floor((e.clientY - rect.top) / mini.px) + mini.y0;
  let melhor = null;
  for (let raio = 0; raio <= 4 && !melhor; raio++) for (let dy = -raio; dy <= raio; dy++) for (let dx = -raio; dx <= raio; dx++) {
    const x = tx + dx, y = ty + dy;
    if (melhor || !isWalkable(x, y)) continue;
    const p = findPath(local.x, local.y, x, y);
    if (p) melhor = p;
  }
  if (melhor) { path = melhor; pendingInteract = null; if (local.sit) standUp(); }
});

// ------------------------------------------------------------------ roda gigante e lago da pesca
function abrirLote(app, lotId) {
  const b = predios()[lotId];
  if (b?.done && b.type === 'roda') return app.send({ t: 'atividade', tipo: 'roda', lotId });
  if (b?.done && b.type === 'lago') return UI.openPesca(app, lotId);
  return UI.openLote(app, lotId);
}
// Quem está na roda aparece dentro da cabine (pequenininho), e o nome acompanha a cabine
function desenharPassageiros(ents) {
  const ms = Date.now() + clockOffset;
  for (const e of ents) {
    if (e.at?.tipo !== 'roda') continue;
    const lot = lotById(e.at.lotId); if (!lot) continue;
    const c = cabineRoda(lot, e.at.cabine, ms);
    const juntos = ents.filter(o => o.at?.tipo === 'roda' && o.at.lotId === e.at.lotId && o.at.cabine === e.at.cabine);
    const dx = juntos.length > 1 ? (juntos.indexOf(e) ? 2 : -2) : 0;
    e.rx = (c.x + dx) / TILE - 0.5; e.ry = c.y / TILE - 0.55; // o nome e os balões seguem a cabine
    const sheet = e.sheet || charSheet(e.avatar);
    ctx.drawImage(sheet, 0, 0, TILE, 10, c.x + dx - 4, c.y - 4, 8, 5);
  }
}
// Zoom da vista lá de cima: a câmera se afasta conforme a cabine sobe
function zoomDoPasseio() {
  let f = 1;
  if (local?.at?.tipo === 'roda' && C === CIDADE) {
    const p = Math.min(1, Math.max(0, (Date.now() + clockOffset - local.at.inicio) / RODA_VOLTA_MS));
    const altura = (1 - Math.cos(p * Math.PI * 2)) / 2;           // 0 embaixo, 1 no topo
    const fMin = Math.min(1, Math.max(0.25, canvas.width / (W * TILE) / escalaBase)); // no topo cabe a cidade inteira na largura
    f = 1 - (1 - fMin) * Math.pow(altura, 1.4);
    const lot = lotById(local.at.lotId);
    if (lot) { const c = cabineRoda(lot, local.at.cabine, Date.now() + clockOffset); local.rx = c.x / TILE - 0.5; local.ry = c.y / TILE - 0.55; } // a câmera segue a cabine
  }
  if (Math.abs(scale - escalaBase * f) > 1e-6) { scale = escalaBase * f; viewW = canvas.width / scale; viewH = canvas.height / scale; }
}
function atualizarPasseio() {
  const el = $('#passeio');
  const naRoda = local?.at?.tipo === 'roda';
  el.hidden = !naRoda;
  if (naRoda) { path = []; pendingInteract = null; keys.clear(); }
}
$('#passeio-descer').onclick = () => app.send({ t: 'atividade', tipo: null });
// Modo de teste (?cidade=completa): roda e pesca acontecem só na tela
let testePesca = null;
function passeioDeTeste(msg) {
  const agora = Date.now() + clockOffset;
  if (msg.t === 'atividade') {
    clearTimeout(passeioDeTeste.timer);
    local.at = msg.tipo === 'roda' ? { tipo: 'roda', lotId: msg.lotId, cabine: cabineDeBaixo(agora), inicio: agora } : msg.tipo ? { tipo: msg.tipo, lotId: msg.lotId } : null;
    if (local.at?.tipo === 'roda') passeioDeTeste.timer = setTimeout(() => passeioDeTeste({ t: 'atividade', tipo: null }), RODA_VOLTA_MS);
    atualizarPasseio();
    return;
  }
  teste.peixes ||= {}; teste.lances ??= 8;
  const responder = m => setTimeout(() => UI.onPesca(app, m), 50);
  if (msg.t === 'pescaInfo') return responder({ t: 'pescaInfo', album: teste.peixes, restam: teste.lances, mes: 0 });
  if (msg.t === 'pescaLancar') {
    if (teste.lances <= 0) return responder({ t: 'pescaResultado', fim: true, restam: 0 });
    teste.lances--; const espera = 2500 + Math.random() * 5000; testePesca = Date.now() + espera;
    return responder({ t: 'pescaLancada', espera, restam: teste.lances });
  }
  if (msg.t === 'pescaPuxar' && testePesca) {
    const dt = Date.now() - testePesca; testePesca = null;
    if (dt < -150) return responder({ t: 'pescaResultado', cedo: true, restam: teste.lances });
    if (dt > 1900) return responder({ t: 'pescaResultado', tarde: true, restam: teste.lances });
    const lista = Object.entries(PEIXES); let r = Math.random() * lista.reduce((s, [, p]) => s + p.peso, 0), peixe = lista[0][0];
    for (const [id, p] of lista) { if (r < p.peso) { peixe = id; break; } r -= p.peso; }
    teste.peixes[peixe] = (teste.peixes[peixe] || 0) + 1;
    return responder({ t: 'pescaResultado', peixe, tijolos: 0, restam: teste.lances, album: teste.peixes, mes: 0 });
  }
}

window.addEventListener('keydown', e => {
  if (e.key === 'Escape') { UI.closeModal(); $('#chatinput').blur(); return; }
  if (e.target.matches('input, textarea')) return;
  if (UI.modalOpen() || !local || local.at?.tipo === 'roda') return;
  if (e.key in KEYMAP) {
    e.preventDefault();
    keys.add(KEYMAP[e.key]); tapped.add(KEYMAP[e.key]); path = []; pendingInteract = null;
    if (!e.repeat) {
      finishStepIfDone(performance.now());
      if (!local.moving) stepFromKeys(local.chainAt); // responde na hora, sem esperar o próximo quadro
      else upgradeToDiagonal();               // segunda seta logo no começo do passo: vira diagonal
    }
  }
  else if (e.key === 'e' || e.key === 'E' || e.key === ' ') { e.preventDefault(); doInteract(); }
  else if (e.key === 'Enter') { e.preventDefault(); abrirChat(true); $('#chatinput').focus(); }
});
window.addEventListener('keyup', e => { if (e.key in KEYMAP) keys.delete(KEYMAP[e.key]); });
window.addEventListener('blur', () => keys.clear());

// Caminho mais curto em 8 direções (Dijkstra; passo diagonal custa √2)
function findPath(sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const W = C.w, H = C.h; // tamanho da cena atual
  const N = W * H, start = sy * W + sx, goal = ty * W + tx;
  const dist = new Float64Array(N).fill(Infinity);
  const prev = new Int32Array(N).fill(-1);
  const heap = []; // [custo, nó] — heap binário
  const push = (c, n) => { heap.push([c, n]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  dist[start] = 0; prev[start] = start; push(0, start);
  while (heap.length) {
    const [c, cur] = pop();
    if (cur === goal) break;
    if (c > dist[cur]) continue;
    const cx = cur % W, cy = (cur / W) | 0;
    for (const [dx, dy] of DIRS8) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || !canStep(cx, cy, dx, dy)) continue;
      const n = ny * W + nx, nc = c + (dx && dy ? Math.SQRT2 : 1);
      if (nc < dist[n]) { dist[n] = nc; prev[n] = cur; push(nc, n); }
    }
  }
  if (prev[goal] === -1) return null;
  const out = [];
  for (let c = goal; c !== sy * W + sx; c = prev[c]) out.push([c % W, (c / W) | 0]);
  return out.reverse();
}

canvas.addEventListener('pointerdown', e => {
  if (!local || UI.modalOpen() || local.at?.tipo === 'roda') return;
  const { x: wx, y: wy } = screenToWorld(e.clientX, e.clientY);
  const tx = Math.floor(wx), ty = Math.floor(wy);
  const c = C.tile(tx, ty);
  const lot = C !== CIDADE ? null : lotAt(tx, ty);
  if (lot) {
    const b = predios()[lot.id];
    const entrar = b?.done && entraveis(b.type);
    // terreno ainda bloqueado: tocar só leva até ele; o aviso abre pelo botão amarelo
    const bloqueado = !b && !lotLiberado(lot, app.state?.completedCount ?? 0, predios()).ok;
    const adj = adjacentToLot(lot, local.x, local.y);
    if (adj) { face(adj[0], adj[1]); if (bloqueado) return; if (entrar) entrarNo(lot.id); else app.openPanel('lote', lot.id); return; }
    if (entrar) { // vai até a porta (calçada em frente) e entra
      for (const [x, y] of [[lot.x + 1, lot.y + lot.h], [lot.x + 2, lot.y + lot.h]]) {
        const p = isWalkable(x, y) && findPath(local.x, local.y, x, y);
        if (p) { path = p; pendingInteract = { entrar: lot.id }; return; }
      }
    }
    let best = null;
    for (let x = lot.x - 1; x <= lot.x + lot.w; x++) for (let y = lot.y - 1; y <= lot.y + lot.h; y++) {
      if (!isWalkable(x, y) || !adjacentToLot(lot, x, y)) continue;
      const p = findPath(local.x, local.y, x, y);
      if (p && (!best || p.length < best.length)) best = p;
    }
    if (best) { path = best; pendingInteract = bloqueado ? null : entrar ? { entrar: lot.id } : { lot: lot.id }; }
    return;
  }
  if (C.seat(tx, ty) && !(local.sit && local.x === tx && local.y === ty)) {
    if (Math.abs(tx - local.x) <= 1 && Math.abs(ty - local.y) <= 1 && sameArea(local.x, local.y, tx, ty)) { sitAt(tx, ty); return; }
    // cadeira é chão: anda até ela; banco é sólido: anda até o lado
    const alvos = C.walk(tx, ty) ? [[tx, ty]] : DIRS8.map(([dx, dy]) => [tx + dx, ty + dy]).filter(([x, y]) => C.walk(x, y) && sameArea(x, y, tx, ty));
    let best = null;
    for (const [x, y] of alvos) { const p = findPath(local.x, local.y, x, y); if (p && (!best || p.length < best.length)) best = p; }
    if (best) { path = best; pendingInteract = { sit: [tx, ty] }; }
    return;
  }
  const fach = C === CIDADE && FACHADAS.find(f => tx >= f.x0 && tx <= f.x1 && ty >= f.y0 && ty <= f.y1);
  if (fach && !portaEm(tx, ty)) {                      // tocou no prédio: vai até a porta (entra pelo botão)
    let best = null;
    for (const [x, y] of fach.porta) { const p = findPath(local.x, local.y, x, y); if (p && (!best || p.length < best.length)) best = p; }
    if (best?.length) { path = best; pendingInteract = null; spawnClickMark(...best[best.length - 1]); }
    return;
  }
  let alvo = C === CIDADE ? INTERACT[c] : INTERACT_INTERIOR[c] && { ...INTERACT_INTERIOR[c], arg: C.lotId };
  if (alvo?.id === 'presepio' && !app.state?.presepio) alvo = null; // fora da Novena e do Natal não há presépio na praça
  if (alvo) {
    andarAteObjeto(tx, ty, alvo);
    return;
  }
  if (C.walk(tx, ty)) {
    const p = findPath(local.x, local.y, tx, ty);
    if (p) { path = p; pendingInteract = null; spawnClickMark(tx, ty); }
  }
});

let clickMark = null;
function spawnClickMark(x, y) { clickMark = { x, y, t: performance.now() }; }

function face(tx, ty) {
  const dx = Math.sign(tx - local.x), dy = Math.sign(ty - local.y);
  const d = DIRS.findIndex(([a, b]) => a === dx && b === dy);
  if (d >= 0 && d !== local.d) { local.d = d; app.send({ t: 'move', x: local.x, y: local.y, d }); }
}

// devolve o tile do lote vizinho a (x,y), ou null
function adjacentToLot(lot, x, y) {
  for (const [dx, dy] of DIRS) if (lotAt(x + dx, y + dy) === lot) return [x + dx, y + dy];
  return null;
}

function lotLabel(lot) {
  const b = predios()[lot.id];
  if (!b) return (app.state?.completedCount ?? 0) < lot.unlock ? 'Terreno bloqueado' : 'Construir aqui';
  const def = BUILDINGS[b.type];
  if (!b.done) return `Ajudar na obra: ${def.pessoal ? 'casa de ' + b.ownerName : def.nome}`;
  if (b.type === 'roda') return '🎡 Andar na roda gigante';
  if (b.type === 'lago') return '🎣 Pescar no lago';
  return def.pessoal ? `Casa de ${b.ownerName}` : def.nome;
}

function seatTaken(x, y) {
  for (const e of players.values()) if (e !== local && e.sit && mesmaCena(e) && e.x === x && e.y === y) return true;
  return false;
}

function nearbyInteract() {
  if (!local || local.at?.tipo === 'roda') return null; // na roda: só o botão "Descer"
  if (local.sit) return { id: 'levantar', label: 'Levantar', x: local.x, y: local.y };
  const [fx, fy] = DIRS[local.d];
  const order = [[fx, fy], ...DIRS.filter(([a, b]) => a !== fx || b !== fy)];
  if (C !== CIDADE) {
    // dentro de uma construção: placa, sacrário e a porta
    for (const [dx, dy] of [[0, 0], ...order]) {
      const x = local.x + dx, y = local.y + dy, c = C.tile(x, y);
      if (INTERACT_INTERIOR[c] && (dx || dy)) return { ...INTERACT_INTERIOR[c], arg: C.lotId, x, y };
      if (c === 'E') return { id: 'sair', label: 'Sair', x, y };
    }
  }
  const pp = portaPerto();
  if (pp) return pp;
  for (const [dx, dy] of C === CIDADE ? order : []) {
    const x = local.x + dx, y = local.y + dy;
    const c = tileAt(x, y);
    if (INTERACT[c] && sameArea(local.x, local.y, x, y)) {
      const it = { ...INTERACT[c], x, y };
      if (it.id === 'presepio') {
        if (!app.state?.presepio) continue;              // o presépio só existe na Novena e no Natal
        it.label = tempoHoje().novena ? `Rezar a Novena de Natal (${tempoHoje().novena}º dia)` : 'Visitar o presépio';
      }
      if (it.id === 'viasacra' && !tempoHoje().viaSacra) it.label = 'Via Sacra';
      return it;
    }
    const lot = lotAt(x, y);
    if (lot) {
      const b = predios()[lot.id];
      if (b?.done && entraveis(b.type)) return { id: 'entrar', arg: lot.id, label: `Entrar: ${lotLabel(lot)}`, x, y };
      return { id: 'lote', arg: lot.id, label: lotLabel(lot), x, y };
    }
  }
  // comunhão espiritual: perto do padre ou do diácono durante a comunhão
  if (C === CIDADE && missaAtual?.fase?.id === 'comunhao' && areaAt(local.x, local.y).id === 'igreja') {
    const min = npcs.find(n => (n.tipo === 'padre' || n.tipo === 'diacono') && !n.moving && Math.max(Math.abs(n.rx - local.x), Math.abs(n.ry - local.y)) <= 1.5);
    if (min) return { id: 'comunhao', label: 'Comunhão espiritual', x: min.x, y: min.y, npc: min.id };
  }
  // assentos: o próprio lugar (cadeira) ou um vizinho livre
  for (const [dx, dy] of [[0, 0], ...order]) {
    const x = local.x + dx, y = local.y + dy;
    if (C.seat(x, y) && !seatTaken(x, y) && sameArea(local.x, local.y, x, y)) return { id: 'sentar', label: 'Sentar', x, y };
  }
  return null;
}

function doInteract() {
  const it = nearbyInteract();
  if (!it) return;
  if (it.id === 'levantar') return standUp();
  if (it.id === 'sentar') return sitAt(it.x, it.y);
  if (it.id === 'entrar') { face(it.x, it.y); return entrarNo(it.arg); }
  if (it.id === 'sair') return sairDa();
  if (it.id === 'porta') return atravessarPorta(it.x, it.y);
  if (it.id === 'comunhao') {
    app.send({ t: 'missaComunhao' });
    face(it.x, it.y);
    bencaoLocal = { id: it.npc, texto: 'O Corpo de Cristo.', until: performance.now() + 5000 };
    return UI.openComunhao();
  }
  face(it.x, it.y); app.openPanel(it.id, it.arg);
}

// ------------------------------------------------------------------ sentar
function sitAt(x, y) {
  if (!C.seat(x, y)) return;
  if (seatTaken(x, y)) { UI.toast('Esse lugar já está ocupado.'); return; }
  if (!local.sit) { local.standX = local.x; local.standY = local.y; }
  path = []; pendingInteract = null;
  local.fx = local.rx; local.fy = local.ry;
  local.x = x; local.y = y; local.d = C.seatFacing(x, y);
  local.dur = STEP_MS; local.t0 = performance.now(); local.moving = true; local.sit = true;
  app.send({ t: 'sit', x, y });
}

// Levanta para onde estava antes de sentar (ou para qualquer vizinho livre)
function standUp() {
  const opts = [[local.standX, local.standY], ...DIRS8.map(([dx, dy]) => [local.x + dx, local.y + dy])];
  for (const [x, y] of opts) {
    if (x == null || !C.walk(x, y) || Math.abs(x - local.x) > 1 || Math.abs(y - local.y) > 1) continue;
    local.sit = false;
    local.fx = local.x; local.fy = local.y; local.x = x; local.y = y;
    local.dur = STEP_MS; local.t0 = performance.now(); local.moving = true;
    app.send({ t: 'move', x, y, d: local.d });
    return true;
  }
  return false;
}
$('#action').onclick = doInteract;

// ------------------------------------------------------------------ movimento
// Dá um passo de (dx, dy), que pode ser diagonal
// start: quando o passo começa (para encadear passos sem pausas entre eles)
function tryMove(dx, dy, start = performance.now()) {
  if (local.at?.tipo === 'roda') return false; // na roda gigante não se anda
  if (local.sit) {
    if (!canStep(local.x, local.y, dx, dy)) return standUp(); // do banco, levanta para o lado de onde veio
    local.sit = false;
  }
  const d = facingOf(dx, dy);
  if (!canStep(local.x, local.y, dx, dy)) {
    if (d !== local.d) { local.d = d; app.send({ t: 'move', x: local.x, y: local.y, d }); } // só vira; avisa só se mudou
    return false;
  }
  local.d = d;
  local.fx = local.ox = local.x; local.fy = local.oy = local.y;
  local.x += dx; local.y += dy;
  local.dur = STEP_MS * (dx && dy ? Math.SQRT2 : 1);
  local.t0 = start; local.moving = true;
  app.send({ t: 'move', x: local.x, y: local.y, d });
  // a porta de saída das construções do bairro só funciona pelo botão "Sair" (pisar nela não tira ninguém)
  return true;
}

// Se a segunda seta chega logo no começo de um passo reto, transforma o passo em diagonal
function upgradeToDiagonal() {
  const now = performance.now();
  if (!local.moving || now - local.t0 > 90) return;
  const sdx = local.x - local.ox, sdy = local.y - local.oy;
  if (sdx && sdy) return; // já é diagonal
  const k = new Set([...keys, ...tapped]);
  const dx = (k.has(2) ? 1 : 0) - (k.has(1) ? 1 : 0);
  const dy = (k.has(0) ? 1 : 0) - (k.has(3) ? 1 : 0);
  if (!dx || !dy || (sdx && sdx !== dx) || (sdy && sdy !== dy)) return;
  if (!canStep(local.ox, local.oy, dx, dy)) return;
  tapped.clear();
  local.fx = local.rx; local.fy = local.ry;          // continua de onde está desenhado
  local.x = local.ox + dx; local.y = local.oy + dy;
  local.d = facingOf(dx, dy);
  local.dur = STEP_MS * Math.hypot(local.x - local.fx, local.y - local.fy);
  local.t0 = now;
  app.send({ t: 'move', x: local.x, y: local.y, d: local.d });
}

// Junta as teclas apertadas (ex.: ↑ + →) num passo; se a diagonal estiver bloqueada, desliza pela parede
function stepFromKeys(start) {
  const k = new Set([...keys, ...tapped]);
  tapped.clear();
  if (!k.size) return;
  const dx = (k.has(2) ? 1 : 0) - (k.has(1) ? 1 : 0);
  const dy = (k.has(0) ? 1 : 0) - (k.has(3) ? 1 : 0);
  if (!dx && !dy) return;
  if (dx && dy) {
    if (canStep(local.x, local.y, dx, dy)) return tryMove(dx, dy, start);
    if (canStep(local.x, local.y, dx, 0)) return tryMove(dx, 0, start);
    if (canStep(local.x, local.y, 0, dy)) return tryMove(0, dy, start);
  }
  return tryMove(dx, dy, start);
}

// Encerra o passo atual se o tempo dele já acabou; guarda quando o próximo pode emendar
function finishStepIfDone(now) {
  local.chainAt = undefined;
  if (local.moving && now - local.t0 >= (local.dur || STEP_MS)) {
    local.moving = false;
    const end = local.t0 + local.dur;
    if (now - end < 60) local.chainAt = end; // emenda o próximo passo exatamente no fim do anterior
  }
}

// Porta de um prédio da praça: só pelo botão (Entrar / Sair); aparece do outro lado na hora e o servidor confirma
function atravessarPorta(x, y) {
  const porta = C === CIDADE && portaEm(x, y);
  if (!porta) return;
  path = []; pendingInteract = null; local.sit = false;
  Object.assign(local, { x: porta.x, y: porta.y, rx: porta.x, ry: porta.y, fx: porta.x, fy: porta.y, d: porta.d, moving: false });
  local.chainAt = undefined;
  app.send({ t: 'usarPorta', x, y });
}
// a porta (da praça) em que a pessoa está ou que fica do lado dela, com o nome do prédio
function portaPerto() {
  if (C !== CIDADE || !local) return null;
  const [fx, fy] = DIRS[local.d];
  for (const [dx, dy] of [[0, 0], [fx, fy], ...DIRS]) {
    const x = local.x + dx, y = local.y + dy;
    if (Math.abs(dx) + Math.abs(dy) > 1 || !portaEm(x, y)) continue;
    const dentro = y < ZONA_PRACA_Y;
    const f = FACHADAS.find(f => (dentro ? SAIDAS[f.id] : f.porta).some(([a, b]) => a === x && b === y));
    return { id: 'porta', x, y, label: dentro ? `Sair para a praça` : `Entrar: ${f?.nome || 'prédio'}` };
  }
  return null;
}

function updateLocal(now) {
  if (!local) return;
  finishStepIfDone(now);
  const start = local.chainAt ?? now;
  if (local.moving || UI.modalOpen()) return;
  if (keys.size || tapped.size) {
    stepFromKeys(start);
  } else if (path.length) {
    const [nx, ny] = path.shift();
    const dx = nx - local.x, dy = ny - local.y;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || !tryMove(dx, dy, start)) path = [];
  } else if (pendingInteract) {
    const p = pendingInteract; pendingInteract = null;
    if (p.sit) {
      if (Math.abs(p.sit[0] - local.x) <= 1 && Math.abs(p.sit[1] - local.y) <= 1 && sameArea(local.x, local.y, p.sit[0], p.sit[1])) sitAt(p.sit[0], p.sit[1]);
    } else if (p.entrar) {
      const lot = LOTS.find(l => l.id === p.entrar);
      if (lot && local.x >= lot.x - 1 && local.x <= lot.x + lot.w && local.y >= lot.y - 1 && local.y <= lot.y + lot.h) entrarNo(p.entrar);
    } else if (p.lot) {
      const lot = LOTS.find(l => l.id === p.lot);
      const adj = lot && adjacentToLot(lot, local.x, local.y);
      if (adj) { face(adj[0], adj[1]); app.openPanel('lote', p.lot); }
    } else if (Math.abs(p.x - local.x) + Math.abs(p.y - local.y) === 1 && sameArea(local.x, local.y, p.x, p.y)) { face(p.x, p.y); app.openPanel(p.id, p.arg); }
  }
}

function updateEntity(e, now) {
  if (e.moving) {
    const k = Math.min(1, (now - e.t0) / (e.dur || STEP_MS));
    e.rx = e.fx + (e.x - e.fx) * k;
    e.ry = e.fy + (e.y - e.fy) * k;
    e.walkT += 1;
    if (k >= 1 && e !== local) e.moving = false;
  } else { e.rx = e.x; e.ry = e.y; }
}

// ------------------------------------------------------------------ câmera / desenho
let scale = 3, escalaBase = 3, dpr = 1, camX = 0, camY = 0, viewW = 0, viewH = 0;
function resize() {
  dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
  // celular: pelo menos 18x12 tiles na tela (zoom inteiro); computador: cerca de 28x16 tiles (em passos de meio),
  // para não ficar com a câmera colada demais numa tela grande
  const zoom = innerWidth > 700
    ? Math.max(2, Math.floor(Math.min(innerWidth / (TILE * 28), innerHeight / (TILE * 16)) * 2) / 2)
    : Math.max(2, Math.floor(Math.min(innerWidth / (TILE * 18), innerHeight / (TILE * 12))));
  escalaBase = zoom * dpr;
  scale = escalaBase;
  viewW = canvas.width / scale; viewH = canvas.height / scale;
}
window.addEventListener('resize', resize);
resize();

function screenToWorld(sx, sy) {
  return { x: (sx * dpr / scale + camX) / TILE, y: (sy * dpr / scale + camY) / TILE };
}

// Personagem do visual Novo: 1 tile de largura por 2 de altura (folha de 32x64 por quadro)
function drawEntity32(e, now, folha) {
  const px = e.rx * TILE, py = e.ry * TILE + TILE - PH / 2 - 3;     // os pés no mesmo lugar do personagem antigo
  if (e.prop === 'cruz') drawProp(e, px, e.ry * TILE - 3, now);
  const col = colunaQuadro(e, now);
  ctx.drawImage(folha, col * PW, e.d * PH, PW, PH, Math.round(px * scale) / scale, Math.round(py * scale) / scale, PW / 2, PH / 2);
  if (e.prop && e.prop !== 'cruz') drawProp(e, px, e.ry * TILE - 3 + (e.sit && !e.moving ? 3 : 0), now);
}

function drawEntity(e, now) {
  if (VISUAL_NOVO) { const f = e.npc ? e.sheet32 : folhaPersonagem(e.avatar); if (f) return drawEntity32(e, now, f); }
  const sheet = e.sheet || charSheet(e.avatar);
  const px = e.rx * TILE, py = e.ry * TILE - 3;
  const sentado = e.sit && !e.moving;
  if (e.prop === 'cruz') drawProp(e, px, py, now);
  const frame = sentado ? 3 : e.moving ? 1 + (Math.floor(now / 140) % 2) : 0;
  if (!sentado) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(px + 8, py + 17, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.drawImage(sheet, frame * TILE, e.d * TILE, TILE, TILE, Math.round(px * scale) / scale, Math.round(py * scale) / scale, TILE, TILE);
  if (e.prop && e.prop !== 'cruz') drawProp(e, px, py + (sentado ? 3 : 0), now);
}

// Objetos litúrgicos que os ministros carregam
function drawProp(e, px, py, now) {
  const P = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(px + x, py + y, w, h); };
  const OURO = '#e8c14d', LATAO = '#d4a537';
  switch (e.prop) {
    case 'cruz':     // cruz processional
      P(12, -10, 1, 24, '#9c6b3f');
      P(12, -17, 1, 8, OURO); P(10, -15, 5, 1, OURO); P(12, -15, 1, 1, '#fff4c2');
      break;
    case 'vela': {   // castiçal de procissão
      const f = Math.sin(now / 90 + px) > 0 ? 0 : 1;
      P(12, 3, 1, 10, LATAO); P(11, 12, 3, 1, LATAO); P(11, -1, 3, 4, '#f7f2e0');
      P(12, -3 + f, 1, 2, '#ffb030'); P(12, -2, 1, 1, '#fff3b0');
      break;
    }
    case 'turibulo': { // turíbulo balançando, com fumaça
      const sw = Math.sin(now / 320) * 2.5;
      for (let i = 0; i <= 4; i++) P(12 + Math.round(sw * i / 4), 9 + i, 1, 1, '#a77d1f');
      const cx = 12 + Math.round(sw);
      P(cx - 1, 14, 3, 3, LATAO); P(cx - 1, 14, 3, 1, OURO);
      for (let k = 0; k < 3; k++) {
        const ph = (now / 1600 + k / 3) % 1;
        ctx.fillStyle = `rgba(235,235,245,${0.55 * (1 - ph)})`;
        ctx.beginPath(); ctx.arc(px + cx + Math.sin(ph * 6 + k) * 2, py + 13 - ph * 16, 1 + ph * 2.5, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'livro':    // Evangeliário
      P(4, 8, 8, 6, '#a4232d'); P(4, 8, 8, 1, OURO); P(4, 13, 8, 1, OURO); P(7, 9, 2, 4, OURO); P(6, 10, 4, 1, OURO);
      break;
    case 'hostia': { // elevação da hóstia
      const g = ctx.createRadialGradient(px + 8, py - 6, 0, px + 8, py - 6, 9);
      g.addColorStop(0, 'rgba(255,250,210,0.8)'); g.addColorStop(1, 'rgba(255,250,210,0)');
      ctx.fillStyle = g; ctx.fillRect(px - 2, py - 16, 20, 20);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(px + 8, py - 6, 3, 0, Math.PI * 2); ctx.fill();
      P(7, -7, 3, 1, '#e8dcc0'); P(8, -8, 1, 3, '#e8dcc0');
      break;
    }
    case 'calice':   // cálice
      P(5, -10, 6, 3, OURO); P(6, -7, 4, 1, LATAO); P(7, -6, 2, 3, LATAO); P(5, -3, 6, 1, LATAO); P(6, -10, 2, 1, '#fff4c2');
      break;
  }
}

function roundRect(x, y, w, h2, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h2, r); ctx.arcTo(x + w, y + h2, x, y + h2, r);
  ctx.arcTo(x, y + h2, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function wrapText(text, maxW) {
  const words = text.split(' '); const lines = []; let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 4);
}

let lotesComProfundidade = []; // construções prontas do bairro, desenhadas junto com os personagens
function toScreen(wx, wy) { return [(wx * TILE - camX) * scale, (wy * TILE - camY) * scale]; }

function draw(now) {
  const W2 = canvas.width, H2 = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#2f5a2a';
  ctx.fillRect(0, 0, W2, H2);
  if (!local) {
    // fundo bonito atrás do login
    camX = (Math.sin(now / 9000) * 0.5 + 0.5) * Math.max(0, W * TILE - viewW);
    camY = Math.max(0, Math.min(H * TILE - viewH, (ZONA_PRACA_Y + 2) * TILE));
  } else {
    zoomDoPasseio();
    // música sacra dentro da Matriz, da Capela de Adoração e do Santuário
    musicaDoLugar((C === CIDADE ? areaAt(local.x, local.y).id === 'igreja' : ['capela', 'santuario'].includes(C.type)) ? 'igreja' : 'bairro');
    const tx = (local.rx + 0.5) * TILE - viewW / 2, ty = (local.ry + 0.5) * TILE - viewH / 2;
    // limites da câmera: a cena inteira; na cidade, ou a sala em que a pessoa está (faixa dos interiores) ou a cidade (sem a faixa)
    let x0 = 0, y0 = 0, x1 = C.w * TILE, y1 = C.h * TILE;
    if (C === CIDADE) {
      const sala = local.ry < ZONA_PRACA_Y ? AREAS[areaAt(Math.round(local.rx), Math.round(local.ry)).id] : null;
      if (sala && PREDIOS.includes(areaAt(Math.round(local.rx), Math.round(local.ry)).id)) { x0 = (sala.x - 1) * TILE; y0 = (sala.y - 1) * TILE; x1 = (sala.x + sala.w + 1) * TILE; y1 = (sala.y + sala.h + 1) * TILE; }
      else y0 = (ZONA_PRACA_Y - 1) * TILE; // uma fileira de mata atrás dos prédios
    }
    camX = Math.max(x0, Math.min(x1 - viewW, tx));
    camY = Math.max(y0, Math.min(y1 - viewH, ty));
    if (viewW > x1 - x0) camX = x0 - (viewW - (x1 - x0)) / 2;   // sala menor que a tela: centralizada
    if (viewH > y1 - y0) camY = y0 - (viewH - (y1 - y0)) / 2;
  }
  if (C !== CIDADE) { ctx.fillStyle = '#1e140c'; ctx.fillRect(0, 0, W2, H2); }
  camX = Math.round(camX * scale) / scale; camY = Math.round(camY * scale) / scale;

  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(scale, 0, 0, scale, -camX * scale, -camY * scale);
  if (C !== CIDADE) desenharInterior(now);
  else {
  ctx.drawImage(mapCanvas, 0, 0, W * TILE, H * TILE); // o mapa pode estar em 16 ou 32 px por tile

  // Bairro: lotes, obras e construções (de cima para baixo)
  const completed = app.state?.completedCount ?? 0;
  lotesComProfundidade = [];
  for (const lot of LOTS) {
    if ((lot.y + 4) * TILE < camY || (lot.y - 2) * TILE > camY + viewH) continue;
    const b = predios()[lot.id];
    const desenhar = () => drawLot(ctx, lot, b, !b && !lotLiberado(lot, completed, predios()).ok, b ? SHIRTS[b.shirt] : null, now, Date.now() + clockOffset);
    const novo = VISUAL_NOVO && pronto32() && b?.done && b.type !== 'roda' && b.type !== 'lago';
    if (novo && b.type in MIOLO_ABERTO) {
      // dá para andar por dentro do lote (fonte, poço, coreto, jardim, campinho): o desenho vai no chão, por baixo de
      // quem anda, e só a parte do meio (a que é sólida) é desenhada de novo na ordem de profundidade, cobrindo quem está atrás
      desenhar();
      const n = MIOLO_ABERTO[b.type], s32 = n && predio32(b.type, SHIRTS[b.shirt]);
      if (s32) lotesComProfundidade.push({
        ord: lot.y + n[1] + n[3] - 1 + 0.6,
        f: () => {
          ctx.save(); ctx.beginPath();
          ctx.rect((lot.x + n[0]) * TILE, (lot.y + n[1] - 0.25) * TILE, n[2] * TILE, (n[3] + 0.25) * TILE); ctx.clip();
          ctx.drawImage(s32, lot.x * TILE + 32 - s32.width / 4, lot.y * TILE - 32, s32.width / 2, s32.height / 2);
          ctx.restore();
        },
      });
    } else if (novo) lotesComProfundidade.push({ ord: lot.y + lot.h - 1 + 0.6, f: () => {
      desenhar();
      if (tempoHoje().enfeitesNatal && comLuzesDeNatal(b)) luzesFachada32(ctx, ...luzesDoLote(lot), now);   // luzinhas na beirada do telhado
    } });
    else desenhar();
  }

  // Jardim que floresce com as fases
  // Enfeites do tempo litúrgico e das festas
  const tl = tempoHoje();
  const v32 = VISUAL_NOVO && pronto32();
  if (app.state?.presepio && !(v32 && presepio32(ctx, LUGAR_PRESEPIO.x, LUGAR_PRESEPIO.y, app.state.presepio, now))) drawPresepio(ctx, LUGAR_PRESEPIO.x, LUGAR_PRESEPIO.y, app.state.presepio, now);
  if (tl.id === 'advento' && !v32) drawCoroaAdvento(ctx, 19, 6, tl.velas, now);   // no visual Novo, vai na ordem de profundidade (abaixo)
  if (tl.id === 'quaresma' || tl.id === 'semanaSanta') drawVeuRoxo(ctx, 29, 2);
  if (tl.id === 'pascoa') drawCirio(ctx, 25, 6, now);
  if (tl.mes?.nome === 'Mês de Maria') drawFloresMaria(ctx, LUGAR_MARIA.x - 1, LUGAR_MARIA.y, now);
  if (tl.enfeitesNatal) {
    const luzes = (x0, x1, y) => (v32 && luzesNatal32(ctx, x0, x1, y)) || drawLuzesNatal(ctx, x0, x1, y, now);
    if (!v32) for (const [x0, x1, y] of LUZES_NATAL) luzes(x0, x1, y);   // no visual Novo, vão junto com cada prédio
    for (const [x0, x1, y] of ruasComLuzes()) luzes(x0, x1, y);
    if (v32) for (const p of PONTES32) luzesPonte32(ctx, p, now);                  // luzinhas nas grades das pontes
    if (!(v32 && arvoreNatal32(ctx, ARVORE_NATAL.x, ARVORE_NATAL.y, now))) drawArvoreNatal(ctx, ARVORE_NATAL.x, ARVORE_NATAL.y, now);
  }
  if (app.state?.festa) {
    if (!(v32 && bandeirinhas32(ctx, 2, 56, 30.6))) drawBandeirinhas(ctx, 2, 56, 30.6, now);
    [[14, 31, '#e85d5d', 'pipoca'], [18, 31, '#3f7fd6', 'doces'], [40, 31, '#3fae5a', 'pipoca'], [46, 31, '#f2a03c', 'doces']].forEach(([x, y, c, r]) => (v32 && barraca32(ctx, x, y)) || drawBarraca(ctx, x, y, c, r));
  }

  const extrasPascoa = tl.id === 'pascoa' ? 30 : 0;
  const flowers = CIDADE_COMPLETA ? GARDEN_SLOTS.length : Math.min(GARDEN_SLOTS.length, (app.state?.completedCount || 0) * 2 + extrasPascoa);
  for (let i = 0; i < flowers; i++) {
    const [x, y] = GARDEN_SLOTS[i];
    const sway = Math.sin(now / 700 + i) * 0.4;
    drawGardenFlower(ctx, x * TILE + sway, y * TILE, 1, i * 7 + x);
  }

  // Chamas das velas
  for (const [x, y] of candles) {
    const f = Math.sin(now / 90 + x * 3) * 0.5 + Math.sin(now / 53 + y) * 0.5;
    const ox = x * TILE + 7, oy = y * TILE - 1;
    ctx.fillStyle = 'rgba(255,200,80,0.18)';
    ctx.beginPath(); ctx.arc(ox + 1, oy + 2, 6 + f, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb030'; ctx.fillRect(ox, oy + (f > 0.3 ? 0 : 1), 2, 3);
    ctx.fillStyle = '#fff3b0'; ctx.fillRect(ox + (f > 0 ? 0 : 1), oy + 2, 1, 2);
  }

  // Brilho nos objetos de oração (as missões que faltam ganham o alfinete vermelho, mais abaixo)
  for (const [x, y] of interactTiles) {
    const a = (Math.sin(now / 500 + x * 2) + 1) / 2;
    ctx.fillStyle = `rgba(255,240,170,${0.25 + a * 0.5})`;
    ctx.fillRect(x * TILE + 3 + ((now / 400 + x) % 10), y * TILE - 2 - a * 4, 1, 1);
    ctx.fillRect(x * TILE + 12 - ((now / 500 + y) % 8), y * TILE + 2 - a * 3, 1, 1);
  }

  } // fim do que só existe na cidade

  // Água do rio correndo: reflexos que descem a correnteza (só os tiles visíveis)
  if (C === CIDADE) desenharCorrenteza(now);

  // Marca do clique
  if (clickMark && now - clickMark.t < 500) {
    const k = (now - clickMark.t) / 500;
    ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 1;
    ctx.strokeRect(clickMark.x * TILE + 2 - k * 2, clickMark.y * TILE + 2 - k * 2, 12 + k * 4, 12 + k * 4);
  }

  // Personagens (ordenados por profundidade). No visual Novo, quem está dentro de um prédio só é visto por quem está dentro dele.
  const meu = meuPredio();
  const ents = [...[...players.values()].filter(mesmaCena), ...(C === CIDADE ? npcs : [])]
    .filter(e => C !== CIDADE || !VISUAL_NOVO || predioDe(e.rx, e.ry) === meu)
    .sort((a, b) => a.ry - b.ry);
  // prédios e enfeites da praça entram na mesma ordem de profundidade (quem passa atrás fica escondido)
  const fundo = C === CIDADE && pronto32() ? [
    // a linha de baixo do prédio é a da porta, onde dá para ficar parado: quem está nela aparece na frente do prédio
    ...FACHADAS.map((f, i) => ({ ord: f.y1 - 0.4, f: () => {
      desenharNaPraca(ctx, f.s32, f.cx, f.by);
      if (tempoHoje().enfeitesNatal) {                                        // luzinhas na beirada do telhado e guirlanda na porta
        luzesFachada32(ctx, LUZES_NATAL[i][0], LUZES_NATAL[i][1], LUZES_NATAL[i][2] * TILE - 4, performance.now());
        guirlanda32(ctx, f.cx, f.by - PORTA_FACHADA[f.id] / 2 - 6);
      }
    } })),
    ...ENFEITES.map(d => ({ ord: d.base + 0.6, f: () => desenharNaPraca(ctx, d.s32, d.cx, d.by) })),
    ...lotesComProfundidade,
    ...[altarNaFrente(ctx)].filter(Boolean),
    // coroa do Advento no presbitério, junto à parede esquerda, embaixo da imagem de Nossa Senhora (fora do caminho dos ministros)
    ...(tempoHoje().id === 'advento' ? [{ ord: 6.55, f: () => coroaAdvento32(ctx, 18, 6, tempoHoje().velas, now) }] : []),
    // árvores e postes (só os que estão perto da tela)
    ...(VISUAL_NOVO && pronto32() ? altos32().filter(a => a.x + a.w > camX - 8 && a.x < camX + viewW + 8 && a.y + a.h > camY - 8 && a.y < camY + viewH + 8)
      .map(a => ({ ord: a.ord, f: () => desenharAlto(ctx, a) })) : []),
  ] : [];
  // quem está sentado de costas numa cadeira fica com o encosto na frente (desenhado logo depois da pessoa)
  const encostos = VISUAL_NOVO && pronto32() ? ents.filter(e => e.sit && !e.moving && 'op'.includes(C.tile(e.x, e.y)) && C.seatFacing(e.x, e.y) === 3)
    .map(e => ({ ord: e.ry + 0.01, f: () => encostoCadeira32(ctx, e.x, e.y, C.tile(e.x, e.y), dx => C.tile(e.x + dx, e.y)) })) : [];
  const camada = [...ents.map(e => ({ ord: e.ry, e })), ...fundo, ...encostos].sort((a, b) => a.ord - b.ord);
  for (const it of camada) { if (it.e) { if (it.e.at?.tipo !== 'roda') drawEntity(it.e, now); } else it.f(); }
  if (C === CIDADE) desenharPassageiros(ents);
  if (C === CIDADE && VISUAL_NOVO) desenharPredios(meu);

  // Dia e noite (dentro das construções a luz está sempre acesa)
  if (C === CIDADE) drawLighting(now, ents);

  // Textos em resolução de tela
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const fs = Math.round(12 * dpr);

  // Nomes dos lugares
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(13 * dpr)}px system-ui, sans-serif`;
  const placas = C !== CIDADE ? [] : meu ? [{ ...AREAS[meu], y: AREAS[meu].y + 0.2 }]
    : FACHADAS.map(f => ({ name: f.nome, x: f.x0, w: f.x1 - f.x0 + 1, y: (pronto32() ? f.by - tamanho32(f.s32).h / 2 : f.py) / TILE + 0.2 })).concat([{ name: AREAS.bairro.name, x: AREAS.bairro.x, w: AREAS.bairro.w, y: AREAS.bairro.y + 1 }]);
  for (const a of placas) {
    const [sx, sy] = toScreen(a.x + a.w / 2, a.y - 0.45);
    const tw = ctx.measureText(a.name).width + 16 * dpr;
    ctx.fillStyle = 'rgba(40,25,15,0.72)';
    roundRect(sx - tw / 2, sy - 10 * dpr, tw, 20 * dpr, 6 * dpr); ctx.fill();
    ctx.fillStyle = '#ffe9b0'; ctx.fillText(a.name, sx, sy + 1);
  }

  // Missões que faltam: alfinete vermelho pulando em cima do lugar; fora da tela, uma seta na borda apontando
  if (local && !local.at) desenharMarcasMissao(now);

  // Placas das construções e barras de progresso das obras
  ctx.font = `600 ${Math.round(11 * dpr)}px system-ui, sans-serif`;
  for (const lot of C === CIDADE ? LOTS : []) {
    const b = predios()[lot.id];
    const [sx, sy] = toScreen(lot.x + lot.w / 2, lot.y + lot.h + 0.55);
    if (sx < -100 || sy < -50 || sx > W2 + 100 || sy > H2 + 50) continue;
    const near = local && Math.abs(local.x - (lot.x + 2)) <= 5 && Math.abs(local.y - (lot.y + 1)) <= 4;
    if (b && !b.done) {
      const def = BUILDINGS[b.type];
      const bw = 92 * dpr, bh = 8 * dpr, k = Math.min(1, b.progress / b.cost);
      const [, ty] = toScreen(0, lot.y - 0.35);
      ctx.fillStyle = 'rgba(30,20,10,0.8)'; roundRect(sx - bw / 2 - 3 * dpr, ty - bh / 2 - 3 * dpr, bw + 6 * dpr, bh + 6 * dpr, 4 * dpr); ctx.fill();
      ctx.fillStyle = '#5a4030'; ctx.fillRect(sx - bw / 2, ty - bh / 2, bw, bh);
      ctx.fillStyle = '#f2c94c'; ctx.fillRect(sx - bw / 2, ty - bh / 2, bw * k, bh);
      if (near) {
        const t = `${def.emoji} ${def.pessoal ? 'Casa de ' + b.ownerName : def.nome} · ${b.progress}/${b.cost} 🧱`;
        const tw = ctx.measureText(t).width + 10 * dpr;
        ctx.fillStyle = 'rgba(30,20,10,0.8)'; roundRect(sx - tw / 2, sy - 8 * dpr, tw, 16 * dpr, 4 * dpr); ctx.fill();
        ctx.fillStyle = '#ffe9b0'; ctx.fillText(t, sx, sy);
      }
    } else if (b?.done && near) {
      const def = BUILDINGS[b.type];
      const t = def.pessoal ? `Casa de ${b.ownerName}` : `${def.emoji} ${def.nome}`;
      const tw = ctx.measureText(t).width + 10 * dpr;
      ctx.fillStyle = 'rgba(255,248,230,0.92)'; roundRect(sx - tw / 2, sy - 8 * dpr, tw, 16 * dpr, 4 * dpr); ctx.fill();
      ctx.fillStyle = '#3b2414'; ctx.fillText(t, sx, sy);
    }
  }

  ctx.font = `600 ${fs}px system-ui, sans-serif`;
  for (const e of ents) {
    // nome dos ministros só aparece de perto (não polui a procissão); as falas aparecem sempre
    const mostraNome = !e.npc || (local && !e.moving && Math.max(Math.abs(e.rx - local.x), Math.abs(e.ry - local.y)) <= 2.5);
    const [sx, sy] = toScreen(e.rx + 0.5, e.ry - (VISUAL_NOVO ? 1.2 : 0.25));
    const m = app.state?.members.find(x => x.id === e.id);
    const label = (m?.titulo ? m.titulo.emoji + ' ' : '') + e.name + (m?.done ? ' 🙏' : '') + (m?.aniversarioHoje ? ' 🎂' : '') + (m?.descansando ? ' 😴' : '') + (falando.has(e.id) ? ' 🔊' : '');
    if (mostraNome) {
      const tw = ctx.measureText(label).width + 10 * dpr;
      ctx.fillStyle = e === local ? 'rgba(120,70,20,0.85)' : e.npc ? 'rgba(74,42,106,0.88)' : 'rgba(20,20,30,0.7)';
      roundRect(sx - tw / 2, sy - 9 * dpr, tw, 17 * dpr, 5 * dpr); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(label, sx, sy);
    }

  }
  updateBubbles(ents, now);

  // Confete da fase concluída
  if (confetti.length) {
    for (const c of confetti) {
      c.x += c.vx; c.y += c.vy; c.vy += 0.05 * dpr; c.r += c.vr;
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r);
      ctx.fillStyle = c.col; ctx.fillRect(-4 * dpr, -2 * dpr, 8 * dpr, 4 * dpr);
      ctx.restore();
    }
    confetti = confetti.filter(c => c.y < H2 + 20);
  }
}

// ------------------------------------------------------------------ prédios por fora (visual Novo)
// Fora: telhado e fachada cobrem a sala. Dentro: o telhado some aos poucos, o lado de fora escurece e a sala ganha luz quente.
let escuroFora = 0;
function predioDe(x, y) { const id = areaAt(Math.round(x), Math.round(y)).id; return PREDIOS.includes(id) ? id : null; }
function meuPredio() { return C === CIDADE && local && VISUAL_NOVO ? predioDe(local.rx, local.ry) : null; }
function desenharPredios(meu) {
  // as salas ficam numa faixa separada do mapa (vizinhas umas das outras): ao entrar, o lado de fora some na hora
  // e fica todo escuro, para não aparecer pedaço de outra sala que não tem nada a ver com a praça
  escuroFora = meu ? 1 : escuroFora - escuroFora * 0.15;
  if (escuroFora < 0.01) { escuroFora = 0; return; }
  const a = AREAS[meu || ultimoPredio];
  if (meu) ultimoPredio = meu;
  if (!a) return;
  const x0 = a.x * TILE, y0 = a.y * TILE, w = a.w * TILE, hh = a.h * TILE;
  // lado de fora escuro
  ctx.fillStyle = `rgba(16,10,6,${escuroFora})`;
  ctx.beginPath(); ctx.rect(camX - 50, camY - 50, viewW + 100, viewH + 100); ctx.rect(x0, y0, w, hh); ctx.fill('evenodd');
  // luz quente por dentro: tom âmbar em tudo, cantos mais escuros e poças de luz nas velas, janelas e altar
  const k = escuroFora;
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = `rgba(255,214,160,${k})`; ctx.fillRect(x0, y0, w, hh);
  const g = ctx.createRadialGradient(x0 + w / 2, y0 + hh / 2, Math.min(w, hh) * 0.25, x0 + w / 2, y0 + hh / 2, Math.max(w, hh) * 0.72);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, `rgba(${255 - 30 * k},${255 - 42 * k},${255 - 52 * k},1)`);
  ctx.fillStyle = g; ctx.fillRect(x0, y0, w, hh);
  ctx.globalCompositeOperation = 'lighter';
  for (const [lx, ly, r, f] of luzesDoPredio(meu || ultimoPredio)) {
    const cx = (lx + 0.5) * TILE, cy = (ly + 0.5) * TILE, rr = r * TILE * (1 + Math.sin(performance.now() / 160 + lx) * 0.03);
    const gl = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
    gl.addColorStop(0, `rgba(255,170,70,${f * k})`); gl.addColorStop(1, 'rgba(255,170,70,0)');
    ctx.fillStyle = gl; ctx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
}
// pontos de luz dentro de cada prédio: velas, castiçais, vitrais, altar, sacrário, imagem de Nossa Senhora
const cacheLuzes = {};
function luzesDoPredio(id) {
  if (!id) return [];
  if (cacheLuzes[id]) return cacheLuzes[id];
  const a = AREAS[id], out = [];
  const tipo = { k: [2.6, 0.22], G: [3.2, 0.16], S: [2.4, 0.22], A: [1.6, 0.08], N: [3, 0.2], X: [2, 0.1], L: [2, 0.1], B: [2.2, 0.08], M: [2.2, 0.08] };
  for (let y = a.y; y < a.y + a.h; y++) for (let x = a.x; x < a.x + a.w; x++) {
    const t = tipo[tileAt(x, y)];
    if (t) out.push([x, y + (y === a.y ? 1 : 0), t[0], t[1]]);
  }
  return (cacheLuzes[id] = out);
}
let ultimoPredio = null;

function desenharCorrenteza(now) {
  const x0 = Math.max(0, Math.floor(camX / TILE)), x1 = Math.min(W - 1, Math.ceil((camX + viewW) / TILE));
  const y0 = Math.max(0, Math.floor(camY / TILE)), y1 = Math.min(H - 1, Math.ceil((camY + viewH) / TILE));
  const t = now / 1000;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (tileAt(x, y) !== 'y' || y < 40 || y > 46) continue;   // só o rio corre (os lagos ficam parados)
    const ox = x * TILE, oy = y * TILE;
    const cima = tileAt(x, y - 1) !== 'y' && tileAt(x, y - 1) !== 'j', baixo = tileAt(x, y + 1) !== 'y' && tileAt(x, y + 1) !== 'j';
    for (let i = 0; i < 3; i++) {
      const fy = 4 + ((i * 5 + y * 3) % 9);                       // linha do reflexo dentro do tile
      if ((cima && fy < 4) || (baixo && fy > 11)) continue;
      const px = Math.floor((t * 8 + i * 5.3 + x * 7 + y * 3) % TILE); // corre para a direita
      const brilho = 0.35 + 0.3 * Math.sin(t * 2 + i + x);
      ctx.fillStyle = `rgba(200,235,255,${brilho})`;
      ctx.fillRect(ox + px, oy + fy, Math.min(4, TILE - px), 1);
    }
  }
}

const NOME_MISSAO = { lectio: 'Lectio', terco: 'Terço', quiz: 'Quiz', novena: 'Novena', viaSacra: 'Via Sacra' };
// Para onde cada marca aponta: a própria missão quando ela fica na mesma sala; senão, a porta do caminho
// (a saída da sala onde a pessoa está, ou a porta do prédio onde fica a missão). Missões que passam pela mesma
// porta viram uma marca só.
const salaDe = (x, y) => (y < ZONA_PRACA_Y ? areaAt(x, y).id : 'fora');
const meioDaPorta = portas => ({ x: portas.reduce((s, [x]) => s + x, 0) / portas.length, y: portas[0][1] });
function alvosMissao() {
  // durante a missa, nada de marca dentro da igreja (o ambão é da liturgia)
  const lista = missoesPendentes().filter(ms => !(missaAtual && areaAt(ms.x, ms.y).id === 'igreja'));
  const grupos = new Map();
  for (const ms of lista) {
    let alvo = ms, via = null;
    if (C !== CIDADE) { if (!C.porta) continue; alvo = C.porta; via = 'saia'; }
    else {
      const eu = salaDe(local.x, local.y), la = salaDe(ms.x, ms.y);
      if (eu !== la && eu !== 'fora' && SAIDAS[eu]) { alvo = meioDaPorta(SAIDAS[eu]); via = 'saia'; }
      else if (eu !== la) { const f = FACHADAS.find(f => f.id === la); if (f) { alvo = meioDaPorta(f.porta); via = 'entre'; } }
    }
    const k = alvo.x + ',' + alvo.y;
    if (!grupos.has(k)) grupos.set(k, { x: alvo.x, y: alvo.y, via, nomes: [] });
    grupos.get(k).nomes.push(NOME_MISSAO[ms.id]);
  }
  return [...grupos.values()];
}
function desenharMarcasMissao(now) {
  const lista = alvosMissao(); if (!lista.length) return;
  const W2 = canvas.width, H2 = canvas.height, m = 26 * dpr;
  ctx.font = `800 ${Math.round(11 * dpr)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const ms of lista) {
    const [sx, sy0] = toScreen(ms.x + 0.5, ms.y - 0.2);
    const pula = Math.abs(Math.sin(now / 260)) * 6 * dpr, sy = sy0 - pula;
    const dentro = sx > m && sx < W2 - m && sy > m * 2 && sy < H2 - m;
    if (dentro) {
      // alfinete: bolinha vermelha com "!" e a ponta para baixo
      const r = 9 * dpr;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(sx, sy0 + 13 * dpr, 6 * dpr, 2.5 * dpr, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e02020'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * dpr;
      ctx.beginPath(); ctx.moveTo(sx - 5 * dpr, sy + 5 * dpr); ctx.lineTo(sx, sy + 13 * dpr); ctx.lineTo(sx + 5 * dpr, sy + 5 * dpr); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillText('!', sx, sy + 1);
      const t = ms.nomes.join(' · ') + (ms.via ? ` · ${ms.via} aqui` : ''), tw = ctx.measureText(t).width + 10 * dpr;
      ctx.fillStyle = 'rgba(160,20,20,.9)'; roundRect(sx - tw / 2, sy - r - 18 * dpr, tw, 15 * dpr, 4 * dpr); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(t, sx, sy - r - 10 * dpr);
    } else {
      // seta na borda da tela, na direção da missão
      const cx = W2 / 2, cy = H2 / 2, ang = Math.atan2(sy0 - cy, sx - cx);
      const k = Math.min((W2 / 2 - m) / Math.abs(Math.cos(ang) || 1e-6), (H2 / 2 - m * 1.6) / Math.abs(Math.sin(ang) || 1e-6));
      const ax = cx + Math.cos(ang) * k, ay = cy + Math.sin(ang) * k, a = 1 - 0.35 * Math.abs(Math.sin(now / 260));
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang); ctx.globalAlpha = a;
      ctx.fillStyle = '#e02020'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * dpr;
      ctx.beginPath(); ctx.moveTo(12 * dpr, 0); ctx.lineTo(-7 * dpr, -9 * dpr); ctx.lineTo(-7 * dpr, 9 * dpr); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      const t = ms.nomes.join(' · '), tw = ctx.measureText(t).width + 10 * dpr;
      const lx = ax - Math.cos(ang) * 26 * dpr, ly = ay - Math.sin(ang) * 22 * dpr;
      ctx.globalAlpha = a; ctx.fillStyle = 'rgba(160,20,20,.9)'; roundRect(lx - tw / 2, ly - 7.5 * dpr, tw, 15 * dpr, 4 * dpr); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(t, lx, ly + 1); ctx.globalAlpha = 1;
    }
  }
}

function burst() {
  const cols = ['#f6d25a', '#f28bb0', '#7fc8f8', '#8be08b', '#ffffff'];
  for (let i = 0; i < 90; i++) {
    confetti.push({ x: canvas.width / 2 + (Math.random() - 0.5) * 200 * dpr, y: canvas.height * 0.3, vx: (Math.random() - 0.5) * 6 * dpr, vy: -Math.random() * 5 * dpr, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, col: cols[i % cols.length] });
  }
}

// ------------------------------------------------------------------ dia e noite
// Hora do grupo: fuso e relógio vêm do servidor, para todos verem a mesma hora (e a mesma missa).
// Para testar: ?hora=9.9 começa às 9h54 e o tempo corre; ?vel=20 acelera 20x.
const params = new URLSearchParams(location.search);
const horaTeste = params.get('hora');
const velTeste = params.has('vel') ? Math.max(0, Number(params.get('vel')) || 0) : 1; // vel=0 congela o relógio de teste
const inicioPagina = Date.now();
let clockOffset = 0;
function syncClock(state) { if (state?.now) clockOffset = state.now - Date.now(); }
const fmtHora = {};
function gameSeconds() {
  if (horaTeste !== null && horaTeste !== '' && !isNaN(+horaTeste)) {
    return (((+horaTeste) * 3600 + ((Date.now() - inicioPagina) / 1000) * velTeste) % 86400 + 86400) % 86400;
  }
  const tz = app.state?.tz || 'America/Sao_Paulo';
  const f = fmtHora[tz] ||= new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const agora = Date.now() + clockOffset;
  const [hh, mm, ss] = f.format(new Date(agora)).split(':').map(Number);
  return hh * 3600 + mm * 60 + ss + (agora % 1000) / 1000;
}
const gameHour = () => gameSeconds() / 3600;

// Noite das 18h às 6h, com meia hora de transição antes das 18h e depois das 6h
function skyAt(h) {
  let dark;
  if (h >= 18 || h < 6) dark = 1;
  else if (h < 6.5) dark = 1 - (h - 6) / 0.5;    // amanhecer
  else if (h >= 17.5) dark = (h - 17.5) / 0.5;   // entardecer
  else dark = 0;
  let tint = null;
  if (h >= 6 && h < 8) tint = [255, 190, 110, 0.16 * (1 - (h - 6) / 2)];               // manhã dourada
  else if (h >= 16.5 && h < 18) tint = [255, 140, 60, 0.18 * Math.min(1, (h - 16.5))];  // pôr do sol
  return { dark, tint };
}

let horaAtual = gameHour(), horaLida = 0;
const lightCv = document.createElement('canvas');
const lctx = lightCv.getContext('2d');
const FIREFLIES = Array.from({ length: 22 }, (_, i) => {
  const left = i % 2 === 0;
  return { x: (left ? 3 : 43) + ((i * 7.31) % 13), y: 32 + ((i * 5.17) % 8), p: i * 1.7 }; // no parque
});

function drawLighting(now, ents) {
  if (now - horaLida > 1000) { horaAtual = gameHour(); horaLida = now; updateClock(horaAtual); }
  const { dark, tint } = skyAt(horaAtual);
  const w = canvas.width, hgt = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // dentro da Igreja, do Salão ou do Centro de Pastoral as luzes estão acesas: a noite não escurece a sala
  // (nem as paredes); o lado de fora já fica todo escuro
  if (VISUAL_NOVO && meuPredio()) return;
  if (tint) { ctx.fillStyle = `rgba(${tint[0]},${tint[1]},${tint[2]},${tint[3]})`; ctx.fillRect(0, 0, w, hgt); }
  if (dark <= 0.01) return;

  if (lightCv.width !== w || lightCv.height !== hgt) { lightCv.width = w; lightCv.height = hgt; }
  const L = lctx;
  L.globalCompositeOperation = 'source-over';
  L.clearRect(0, 0, w, hgt);
  L.fillStyle = `rgba(10,16,46,${0.7 * dark})`;
  L.fillRect(0, 0, w, hgt);
  L.globalCompositeOperation = 'destination-out';

  // luzes acesas dentro da igreja, do salão e do centro de pastoral
  const meuAgora = meuPredio();
  for (const id of ['igreja', 'salao', 'pastoral']) {
    const a = AREAS[id];
    if (VISUAL_NOVO && id !== meuAgora) continue; // de fora, só as janelas acendem (mais abaixo)
    const [sx, sy] = toScreen(a.x + 1, a.y + 1);
    L.fillStyle = 'rgba(0,0,0,0.7)';
    L.fillRect(sx, sy, (a.w - 2) * TILE * scale, (a.h - 2) * TILE * scale);
  }
  const R = r => r * TILE * scale;
  const visible = (sx, sy, rr) => sx > -rr && sy > -rr && sx < w + rr && sy < hgt + rr;
  // dentro de uma sala, só acendem as luzes dela (as salas vizinhas na faixa de cima não aparecem)
  const sala = VISUAL_NOVO && meuAgora ? AREAS[meuAgora] : null;
  const hole = (wx, wy, r, strength = 1) => {
    if (sala && (wx < sala.x || wx > sala.x + sala.w || wy < sala.y || wy > sala.y + sala.h)) return;
    const [sx, sy] = toScreen(wx, wy), rr = R(r);
    if (!visible(sx, sy, rr)) return;
    const g = L.createRadialGradient(sx, sy, 0, sx, sy, rr);
    g.addColorStop(0, `rgba(0,0,0,${strength})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    L.fillStyle = g; L.fillRect(sx - rr, sy - rr, rr * 2, rr * 2);
  };
  const flick = (i) => 1 + Math.sin(now / 120 + i * 3) * 0.04;
  // visual Novo, de fora: as janelas e lampiões da fachada acendem
  if (VISUAL_NOVO) for (const id of ['igreja', 'salao', 'pastoral']) {
    const a = AREAS[id];
    if (id === meuAgora || a.y < ZONA_PRACA_Y) continue;   // as salas ficam fora da praça: as fachadas não têm janelas aqui
    for (let x = a.x + 1.5; x < a.x + a.w - 1; x += 2.5) hole(x, a.y + a.h - 2.4, 1.6, 0.55);
    hole(a.x + a.w / 2, a.y + a.h - 0.6, 2.6, 0.75);
  }
  lamps.forEach(([x, y], i) => hole(x + 0.5, y + 0.3, 3.4 * flick(i)));
  candles.forEach(([x, y], i) => hole(x + 0.5, y, 1.7 * flick(i + 9), 0.85));
  windows.forEach(([x, y]) => hole(x + 0.5, y + 1, 1.6, 0.6));
  const tlL = tempoHoje();
  if (tlL.enfeitesNatal) {
    for (const [x0, x1, y] of [...LUZES_NATAL, ...ruasComLuzes()]) for (let x = x0; x < x1; x += 2) hole(x + 0.5, y + 0.2, 1.6, 0.7);
    if (VISUAL_NOVO) for (const p of PONTES32) for (let y = p.y0; y <= p.y1; y++) { hole(p.x0 + 0.1, y + 0.5, 1.4, 0.6); hole(p.x1 + 0.9, y + 0.5, 1.4, 0.6); }
    hole(ARVORE_NATAL.x + 0.5, ARVORE_NATAL.y - 1.2, 2.6, 0.9);
  }
  if (app.state?.presepio) hole(46, 21, 3, 0.9);
  const builtLots = LOTS.filter(l => predios()[l.id]?.done);
  builtLots.forEach(l => hole(l.x + 2, l.y + 2.6, 2.8, 0.85));
  builtLots.filter(l => predios()[l.id].type === 'roda').forEach(l => hole(l.x + 2, l.y + 0.3, 2.6, 0.9));
  for (const e of ents) hole(e.rx + 0.5, e.ry + 0.5, 2, 0.6);   // lanterninha de cada um
  ctx.drawImage(lightCv, 0, 0);

  // luzinhas de Natal por cima do escuro: acesas de verdade, com halo colorido (prédios da praça e pontes)
  if (tlL.enfeitesNatal && VISUAL_NOVO && !sala && dark > 0.15) {
    ctx.save(); ctx.setTransform(scale, 0, 0, scale, -camX * scale, -camY * scale);
    FACHADAS.forEach((f, i) => luzesFachada32(ctx, LUZES_NATAL[i][0], LUZES_NATAL[i][1], LUZES_NATAL[i][2] * TILE - 4, now, true));
    for (const p of PONTES32) luzesPonte32(ctx, p, now, true);
    for (const lot of LOTS) {
      if ((lot.y + 4) * TILE < camY || (lot.y - 2) * TILE > camY + viewH || !comLuzesDeNatal(predios()[lot.id])) continue;
      luzesFachada32(ctx, ...luzesDoLote(lot), now, true);
    }
    ctx.restore();
  }

  // brilho quente das luzes
  ctx.globalCompositeOperation = 'lighter';
  const glow = (wx, wy, r, rgb, a) => {
    if (sala && (wx < sala.x || wx > sala.x + sala.w || wy < sala.y || wy > sala.y + sala.h)) return;
    const [sx, sy] = toScreen(wx, wy), rr = R(r);
    if (!visible(sx, sy, rr)) return;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rr);
    g.addColorStop(0, `rgba(${rgb},${a * dark})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.fillRect(sx - rr, sy - rr, rr * 2, rr * 2);
  };
  lamps.forEach(([x, y], i) => glow(x + 0.5, y + 0.1, 2.2 * flick(i), '255,200,110', 0.35));
  candles.forEach(([x, y], i) => glow(x + 0.5, y, 1.1 * flick(i + 9), '255,170,70', 0.4));
  windows.forEach(([x, y]) => glow(x + 0.5, y + 0.8, 1.3, '150,140,255', 0.25));
  builtLots.forEach(l => glow(l.x + 2, l.y + 2.4, 1.8, '255,190,100', 0.22));
  if (tlL.enfeitesNatal) { glow(ARVORE_NATAL.x + 0.5, ARVORE_NATAL.y - 2.9, 0.9, '255,230,120', 0.6); glow(ARVORE_NATAL.x + 0.5, ARVORE_NATAL.y - 1, 1.8, '255,150,150', 0.18); }

  // vaga-lumes na praça
  for (const f of FIREFLIES) {
    const a = Math.max(0, Math.sin(now / 700 + f.p)) * dark;
    if (a < 0.05) continue;
    const wx = f.x + Math.sin(now / 2300 + f.p) * 1.2, wy = f.y + Math.cos(now / 1900 + f.p) * 0.8;
    glow(wx, wy, 0.35, '220,255,120', 0.8 * a);
    if (sala) continue;
    const [sx, sy] = toScreen(wx, wy);
    ctx.fillStyle = `rgba(240,255,170,${a})`;
    ctx.fillRect(sx - scale / 2, sy - scale / 2, scale, scale);
  }
  ctx.globalCompositeOperation = 'source-over';
}

function updateClock(h) {
  const el = $('#clock'); if (!el) return;
  const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  const icon = h >= 18 || h < 6 ? '🌙' : h < 8 ? '🌅' : h >= 16.5 ? '🌇' : '☀️';
  el.textContent = `${icon} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

// ------------------------------------------------------------------ balões de fala
// Ficam numa camada da página acima do HUD e dos menus. Durante a missa, para quem está dentro da igreja,
// as falas dos ministros que estariam fora da tela ficam presas na borda, com o nome de quem fala.
const bubbleEls = new Map();
function updateBubbles(ents, now) {
  const layer = $('#bubbles');
  const vivos = new Set();
  const naIgreja = local && C === CIDADE && areaAt(local.x, local.y).id === 'igreja';
  const W = innerWidth, Hh = innerHeight;
  // começa abaixo do que estiver no topo: faixa da missa e avisos
  let topoMin = 12;
  const banner = $('#missa-banner');
  if (!banner.hidden) { const r = banner.getBoundingClientRect(); if (r.top < Hh / 2) topoMin = Math.max(topoMin, r.bottom + 6); }
  const toasts = $('#toasts');
  if (toasts.children.length) topoMin = Math.max(topoMin, toasts.getBoundingClientRect().bottom + 6);
  const baseMax = Hh - (innerWidth <= 700 ? 130 : 70);           // nem os botões de baixo
  const presos = [];
  for (const e of ents) {
    if (!e.bubble || e.bubble.until <= now) continue;
    const [sxd, syd] = toScreen(e.rx + 0.5, e.ry - (VISUAL_NOVO ? 1.2 : 0.25));
    let x = sxd / dpr, y = syd / dpr - 14;                        // ponta do balão (CSS px)
    const fixar = !!(e.npc && naIgreja);
    const fora = x < 0 || x > W || y < topoMin || y > baseMax;
    if (fora && !fixar) continue;                                  // fala de jogador fora da tela: fica só no chat
    let el = bubbleEls.get(e.id);
    if (!el) { el = h('div', { class: 'bubble' }); layer.append(el); bubbleEls.set(e.id, el); }
    vivos.add(e.id);
    const preso = !!(fixar && fora);
    const chave = (preso ? '1' : '0') + e.bubble.text;
    if (el.dataset.k !== chave) {
      el.dataset.k = chave;
      el.replaceChildren(...(preso ? [h('b', { class: 'quem' }, e.name + ':')] : []), e.bubble.text);
      el.classList.toggle('npc', !!e.npc);
      el.classList.toggle('preso', preso);
      el._w = el.offsetWidth; el._h = el.offsetHeight;
    }
    const w = el._w, bh = el._h;
    x = Math.min(Math.max(x, 8 + w / 2), W - 8 - w / 2);
    let top = y - bh - 6;
    if (preso) { top = Math.min(Math.max(top, topoMin), baseMax - bh); presos.push({ el, x, top, w, bh }); }
    else el.style.transform = `translate(${Math.round(x - w / 2)}px, ${Math.round(top)}px)`;
  }
  // falas presas na borda: empilha para não se sobreporem
  presos.sort((a, b) => a.top - b.top || a.x - b.x);
  const usados = [];
  for (const p of presos) {
    let top = p.top;
    for (const u of usados) {
      const cruzaX = Math.abs(p.x - u.x) < (p.w + u.w) / 2 + 6;
      if (cruzaX && top < u.top + u.bh + 6 && top + p.bh > u.top - 6) top = u.top + u.bh + 6;
    }
    usados.push({ ...p, top });
    p.el.style.transform = `translate(${Math.round(p.x - p.w / 2)}px, ${Math.round(top)}px)`;
  }
  for (const [id, el] of bubbleEls) if (!vivos.has(id)) { el.remove(); bubbleEls.delete(id); }
}

// Interior da construção onde o jogador está
function desenharInterior(now) {
  ctx.drawImage(C.canvas, 0, 0, C.w * TILE, C.h * TILE);
  for (const [x, y] of C.velas) {
    const f = Math.sin(now / 90 + x * 3) * 0.5 + Math.sin(now / 53 + y) * 0.5;
    const ox = x * TILE + 7, oy = y * TILE - 1;
    ctx.fillStyle = 'rgba(255,200,80,0.2)'; ctx.beginPath(); ctx.arc(ox + 1, oy + 2, 6 + f, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb030'; ctx.fillRect(ox, oy + (f > 0.3 ? 0 : 1), 2, 3);
    ctx.fillStyle = '#fff3b0'; ctx.fillRect(ox + (f > 0 ? 0 : 1), oy + 2, 1, 2);
  }
}

function celebrate(info) {
  const phase = info.phase ?? info;
  const cols = ['#f6d25a', '#f28bb0', '#7fc8f8', '#8be08b', '#ffffff', '#ff9f43'];
  for (let i = 0; i < 220; i++) {
    confetti.push({ x: Math.random() * canvas.width, y: -Math.random() * canvas.height * 0.5, vx: (Math.random() - 0.5) * 3 * dpr, vy: Math.random() * 2 * dpr, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, col: cols[i % cols.length] });
  }
  UI.openModal('Fase concluída!', h('div', { class: 'done-msg' },
    h('div', { class: 'big-emoji' }, '🎉🙏🌸'),
    h('h3', {}, `Fase ${phase} concluída!`),
    h('p', {}, info.perfeito ? 'Todo o grupo cumpriu a missão de hoje: dia perfeito! 🌼 Novas flores nasceram no jardim da Matriz!'
      : `${info.membros} de ${info.total ?? info.membros} irmãos já cumpriram a missão de hoje. Novas flores nasceram no jardim da Matriz!`),
    info.bonus ? h('p', { class: 'ok' }, `+${info.bonus + (info.extra || 0)} 🧱 para cada um que cumpriu${info.mult > 1 ? ` (×${info.mult} pela sequência de ${info.seq} dias)` : ''}`) : '',
    !info.perfeito && info.total > info.membros ? h('p', {}, `Quem ainda não rezou também ganha o bônus ao cumprir. Se todos rezarem, é dia perfeito 🌼 e o bônus dobra!`) : '',
    info.seq >= 2 ? h('p', {}, `🔥 ${info.seq} dias seguidos! Não deixem a corrente quebrar.`) : '',
    h('p', { class: 'muted' }, '“Onde dois ou três estiverem reunidos em meu nome, eu estou ali, no meio deles.” (Mt 18,20)'),
    h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: UI.closeModal }, 'Amém!'))));
}

// ------------------------------------------------------------------ tempo litúrgico do dia
// Enfeites de Natal: luzinhas na igreja, no salão e no centro de pastoral, nas ruas do bairro já abertas e a árvore da praça
// luzinhas de Natal penduradas na beirada do telhado dos prédios da praça: [x inicial, x final, linha]
// (a altura da parede de cada fachada, no desenho de 32 px, vem do tileset: igreja 132, salão 104, centro de pastoral 90)
const PAREDE_FACHADA = { igreja: 132, salao: 104, pastoral: 90 };
// construções dos jogadores que ganham luzinhas no Natal (as que têm telhado; fonte, poço, coreto e afins não)
const comLuzesDeNatal = b => b?.done && !(b.type in MIOLO_ABERTO) && !['horta', 'lago', 'roda'].includes(b.type);
// fio de luzinhas na beirada do telhado de uma construção do bairro: [x inicial, x final (tiles), linha (pixels)]
const luzesDoLote = lot => [lot.x - 0.6, lot.x + lot.w + 0.6, lot.y * TILE + 2];
const PORTA_FACHADA = { igreja: 96, salao: 72, pastoral: 62 };   // altura da porta no desenho de 32 px (a guirlanda fica em cima dela)
const LUZES_NATAL = FACHADAS.map(f => [f.x0, f.x1 + 1, (f.by - PAREDE_FACHADA[f.id] / 2 + 6) / TILE]);
const ARVORE_NATAL = { x: 37, y: 32 };
function ruasComLuzes() {
  const fases = app.state?.completedCount ?? 0;
  // um trecho de luzinhas na rua em frente a cada lote já aberto: [x inicial, x final, linha]
  return LOTS.filter(l => CIDADE_COMPLETA || lotLiberado(l, fases, predios()).ok).map(l => [l.x - 1, l.x + l.w + 1, l.y + l.h + 1]);
}
let tlCache = { dia: null, v: { id: 'comum' } };
function tempoHoje() {
  const d = app.state?.today; if (!d) return tlCache.v;
  if (tlCache.dia !== d) tlCache = { dia: d, v: tempoLiturgico(d) };
  return tlCache.v;
}

// ------------------------------------------------------------------ missa
const MOMENTOS = momentosDaMissa();
const respondidas = new Set();
let npcs = [];
let missaAtual = null;      // { hora, t, fase }
let liturgiaMissa = null, liturgiaDia = null;
let bencaoLocal = null;     // balão "O Corpo de Cristo" só para quem comungou
const avisosMissa = new Set();
const VARIANTE = { A1: 0, A2: 1, C1: 0, C2: 1 };

function updateMissa(now) {
  const hoje = app.state?.today;
  if (hoje && liturgiaDia !== hoje) {
    liturgiaDia = hoje;
    UI.loadLiturgia(hoje).then(l => { liturgiaMissa = l; }).catch(() => {});
  }
  const m = missaNoMomento(gameSeconds());
  if (!m) { npcs = []; missaAtual = null; $('#missa-banner').hidden = true; $('#resposta').hidden = true; return; }
  const r = roteiro(liturgiaMissa);
  const fase = faseAtual(r, m.t);
  missaAtual = { ...m, fase };
  npcs = atoresNoMomento(r, m.t).map(a => {
    const fala = bencaoLocal && bencaoLocal.id === a.id && bencaoLocal.until > now ? bencaoLocal.texto : a.fala;
    return {
      id: a.id, name: a.nome, npc: true, tipo: a.tipo,
      sheet: npcSheet(a.tipo, liturgiaMissa?.cor, VARIANTE[a.id.slice(4)] || 0),
      sheet32: VISUAL_NOVO ? folhaMinistro(a.tipo, liturgiaMissa?.cor, VARIANTE[a.id.slice(4)] || 0) : null,
      rx: a.x, ry: a.y, x: Math.round(a.x), y: Math.round(a.y), d: a.d, moving: a.moving, sit: a.sentado,
      prop: a.objeto, bubble: fala ? { text: fala, until: now + 500 } : null,
    };
  });

  // faixa no topo e avisos
  const banner = $('#missa-banner');
  const txt = m.t < 0
    ? `⛪ Missa das ${m.hora}h começa em ${Math.max(1, Math.ceil(-m.t / 60))} min · Igreja Matriz`
    : `⛪ Missa das ${m.hora}h · ${fase?.titulo || ''}`;
  if (banner.textContent !== txt) banner.textContent = txt;
  banner.hidden = false;
  // botão de resposta do povo (conta para a participação na missa)
  const btnR = $('#resposta');
  const naIgreja = local && C === CIDADE && areaAt(local.x, local.y).id === 'igreja';
  const idx = naIgreja && m.t >= 0 ? MOMENTOS.respostas.findIndex(r => m.t >= r.t - 2 && m.t <= r.t + 9) : -1;
  if (idx >= 0 && !UI.modalOpen()) {
    const feita = respondidas.has(`${m.hora}-${idx}`);
    const txt = feita ? '✔ Respondido' : `🙏 Responder: “${MOMENTOS.respostas[idx].texto}”`;
    if (btnR.textContent !== txt) btnR.textContent = txt;
    btnR.disabled = feita; btnR.dataset.idx = idx; btnR.hidden = false;
  } else btnR.hidden = true;

  if (local) {
    const chave = `${hoje}-${m.hora}`;
    if (m.t < -200 && !avisosMissa.has(chave + 'pre')) { avisosMissa.add(chave + 'pre'); UI.toast(`🔔 A Missa das ${m.hora}h começa em 5 minutos na Igreja Matriz!`, 7000); }
    if (m.t >= 0 && m.t < 90 && !avisosMissa.has(chave + 'ini')) { avisosMissa.add(chave + 'ini'); avisosMissa.add(chave + 'pre'); UI.toast(`🔔 A Missa das ${m.hora}h começou! Venha para a Igreja Matriz.`, 7000); }
  }
}

$('#resposta').onclick = () => {
  const idx = Number($('#resposta').dataset.idx);
  if (!missaAtual || Number.isNaN(idx)) return;
  app.send({ t: 'missaResposta', idx });
  respondidas.add(`${missaAtual.hora}-${idx}`); // otimista; o servidor confere
  if (local) local.bubble = { text: MOMENTOS.respostas[idx].texto, until: performance.now() + 3000 };
};

// ------------------------------------------------------------------ laço principal
let lastArea = null;
function loop(now) {
  updateLocal(now);
  for (const e of players.values()) updateEntity(e, now);
  updateMissa(now);
  draw(now);
  desenharMinimapa(now);

  if (local) {
    const it = nearbyInteract();
    const btn = $('#action');
    if (it && !UI.modalOpen()) { btn.hidden = false; btn.textContent = it.label; } else btn.hidden = true;
    const lugar = C === CIDADE ? areaAt(local.x, local.y).name : C.nome;
    if (lugar !== lastArea) { lastArea = lugar; $('#where').textContent = '📍 ' + lugar; }
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// ------------------------------------------------------------------ botões
$('#btn-help').onclick = () => UI.openHelp();
$('#btn-avatar').onclick = () => app.me && UI.openAvatar(app);
$('#btn-quadro').onclick = () => app.openPanel('quadro');
$('#btn-perfil').onclick = () => app.openPanel('perfil');
$('#btn-logout').onclick = ev => UI.confirmar(ev, 'Sair da conta?', sairDaConta);
async function sairDaConta() {
  await desativarPush(app).catch(() => {}); // os avisos desta conta param de chegar neste aparelho
  app.send({ t: 'logout', token: app.token });
  localStorage.removeItem('token');
  location.reload();
};
$('#modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal') UI.closeModal(); });

connect();
