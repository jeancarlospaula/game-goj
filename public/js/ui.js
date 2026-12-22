// Interface (DOM): login, avatar, missões, quadro, mural, HUD, chat e avisos.
import { charSheet, SKINS, HAIRS, HAIR_STYLES, SHIRTS, PANTS, VISUAL_NOVO } from './art.js';
import { folhaPersonagem, PENTEADOS, ROUPAS, PW, PH } from './personagens.js';
import { misteriosDoDia, sequenciaDoTerco } from './prayers.js';
import { BUILDINGS, RECOMPENSAS, MAX_OBRAS_POR_PESSOA, DONO_PAGA_MAX, MUTIRAO_MIN, DESCANSOS_POR_MES, MEDALHAS, TITULOS, ACESSORIOS, DECORACOES, multiplicadorSequencia, PEIXES, CORES_CASA } from './city.js';
import { casaPintada } from './render32.js';
import { lotById, lotLiberado } from './map.js';
import { MOVEIS_CASA } from './interiores.js';
import { podeOferecer, abrirInstalar } from './instalar.js';
import { estadoPush, ativarPush, desativarPush } from './notificacoes.js';
import { tempoLiturgico, NOVENA, NOVENA_INICIO, ORACAO_NOVENA, ESTACOES, MEDITACAO_ESTACAO, ORACAO_ESTACAO } from './calendario.js';

export const $ = sel => document.querySelector(sel);

// Confirmação no próprio botão (a janelinha do navegador nem sempre aparece, como no navegador do app):
// o 1º toque troca o texto do botão pela pergunta; o 2º, em até 5 segundos, faz a ação. Depois volta ao normal.
export function confirmar(ev, pergunta, acao) {
  const b = ev?.currentTarget instanceof HTMLElement ? ev.currentTarget : null;
  if (!b) return acao();
  const volta = () => { clearTimeout(b._conf); b.dataset.confirmando = ''; b.classList.remove('confirmando'); if (b._orig != null) b.innerHTML = b._orig; };
  if (b.dataset.confirmando === '1') { volta(); return acao(); }
  b._orig = b.innerHTML; b.dataset.confirmando = '1'; b.classList.add('confirmando');
  if (b.textContent.trim().length <= 2) { b._orig = null; toast(`${pergunta} Toque de novo para confirmar.`); }   // botão de ícone: a pergunta vai num aviso
  else b.textContent = `${pergunta} Toque de novo para confirmar`;
  b._conf = setTimeout(volta, 5000);
}
const escolhaPintura = {};   // cores escolhidas no painel de pintura da casa, por lote (até pintar ou trocar de novo)
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
  return el;
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
export function formatDate(iso, withWeekday = true) {
  const [y, m, d] = iso.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return (withWeekday ? DIAS[wd] + ', ' : '') + `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

// ------------------------------------------------------------------ avatar
export function avatarThumb(avatar, scale = 3, dir = 0, corpoInteiro = false) {
  if (VISUAL_NOVO) { // personagem novo: na miniatura, rosto e peito; no editor, o corpo inteiro
    const alt = corpoInteiro ? PH : 36;
    const cv = h('canvas', { class: 'thumb' + (corpoInteiro ? ' inteiro' : ''), width: PW * scale / 2, height: alt * scale / 2 });
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(folhaPersonagem(avatar), 0, dir * PH + (corpoInteiro ? 0 : 6), PW, alt, 0, 0, PW * scale / 2, alt * scale / 2);
    return cv;
  }
  const cv = h('canvas', { class: 'thumb', width: 16 * scale, height: 16 * scale });
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(charSheet(avatar), 0, dir * 16, 16, 16, 0, 0, 16 * scale, 16 * scale);
  return cv;
}

export function avatarEditor(initial, onChange) {
  const av = { skin: 0, hair: 0, style: 0, shirt: 0, pants: 0, roupa: 0, ...initial };
  const preview = h('div', { class: 'av-preview' });
  let dir = 0;
  const redraw = () => { preview.replaceChildren(avatarThumb(av, VISUAL_NOVO ? 4 : 6, dir, true)); onChange?.({ ...av }); };
  const timer = setInterval(() => { if (!preview.isConnected) return clearInterval(timer); dir = (dir + 1) % 4; redraw(); }, 1200);

  const row = (label, key, colors) => h('div', { class: 'av-row' },
    h('span', { class: 'av-label' }, label),
    h('div', { class: 'swatches' }, colors.map((c, i) => {
      const b = h('button', { type: 'button', class: 'swatch' + (av[key] === i ? ' on' : ''), style: `background:${c}`, 'aria-label': `${label} ${i + 1}` });
      b.onclick = () => { av[key] = i; b.parentElement.querySelectorAll('.swatch').forEach(x => x.classList.remove('on')); b.classList.add('on'); redraw(); };
      return b;
    })));
  const chips = (label, key, nomes) => h('div', { class: 'av-row' }, h('span', { class: 'av-label' }, label),
    h('div', { class: 'swatches' }, nomes.map((s, i) => {
      const b = h('button', { type: 'button', class: 'chip' + (av[key] === i ? ' on' : '') }, s);
      b.onclick = () => { av[key] = i; b.parentElement.querySelectorAll('.chip').forEach(x => x.classList.remove('on')); b.classList.add('on'); redraw(); };
      return b;
    })));
  // no visual Novo há mais penteados e a escolha da roupa
  const styleRow = chips('Cabelo', 'style', VISUAL_NOVO ? PENTEADOS : HAIR_STYLES);
  const roupaRow = VISUAL_NOVO ? chips('Roupa', 'roupa', ROUPAS) : '';
  redraw();
  return {
    el: h('div', { class: 'av-editor' }, preview, h('div', { class: 'av-rows' },
      row('Pele', 'skin', SKINS), row('Cor do cabelo', 'hair', HAIRS), styleRow, roupaRow, row(VISUAL_NOVO ? 'Cor da roupa' : 'Camisa', 'shirt', SHIRTS), row('Calça', 'pants', PANTS))),
    get value() { return { ...av }; },
  };
}

// ------------------------------------------------------------------ modal
let modalCleanup = null;
export function openModal(title, body, { wide = false, onClose } = {}) {
  closeModal();
  const m = $('#modal');
  const closeBtn = h('button', { class: 'close', 'aria-label': 'Fechar', onclick: closeModal }, '✕');
  const panel = h('div', { class: 'panel' + (wide ? ' wide' : '') }, h('header', {}, h('h2', {}, title), closeBtn), h('div', { class: 'panel-body' }, body));
  m.replaceChildren(panel);
  m.hidden = false;
  modalCleanup = onClose || null;
  return panel;
}
export function closeModal() {
  const m = $('#modal');
  if (m.hidden) return;
  m.hidden = true;
  m.replaceChildren();
  const fn = modalCleanup; modalCleanup = null;
  fn?.();
}
export const modalOpen = () => !$('#modal').hidden;

// ------------------------------------------------------------------ avisos
export function toast(text, ms = 4500) {
  const t = h('div', { class: 'toast' }, text);
  $('#toasts').append(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 600);
}

// ------------------------------------------------------------------ login
// Entrada somente pelo Google
export function showLoginGoogle({ error }) {
  const box = $('#login');
  box.hidden = false;
  const err = h('p', { class: 'error' }, error || '');
  box.replaceChildren(h('div', { class: 'login-card' },
    h('div', { class: 'logo' }, h('span', { class: 'cross' }, '✝'), h('h1', {}, 'Servos')),
    h('p', { class: 'subtitulo' }, 'Rezar e construir juntos, todo dia'),
    h('p', { class: 'tagline' }, 'Cada dia é uma fase. O grupo avança quando reza junto: Lectio Divina, Santo Terço e o Quiz das leituras. E com cada missão, a cidade cresce!'),
    h('div', { class: 'google-area' }, h('div', { class: 'google-btn' })),
    err,
    h('p', { class: 'muted small center' }, 'Entre com a sua conta Google. Na primeira vez, você escolhe o seu nome no jogo e informa a data de nascimento.'),
    h('p', { class: 'small center' }, h('a', { href: '/conheca', class: 'link-conheca' }, 'Conheça o jogo ›'))));
  return { setError: msg => { err.textContent = msg; } };
}

// Campo de data de nascimento (não deixa escolher data futura)
function campoNascimento(valor = '') {
  const hoje = new Date();
  const max = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  return h('input', { type: 'date', required: true, min: '1900-01-01', max, value: valor || '' });
}

// Primeira vez com o Google: nome, data de nascimento e personagem
export function showGoogleCadastro({ nome, onSubmit, onVoltar }) {
  const box = $('#login');
  box.hidden = false;
  const err = h('p', { class: 'error' });
  const name = h('input', { placeholder: 'Seu nome no jogo', maxlength: 20, value: nome || '', required: true });
  const nasc = campoNascimento();
  const convite = h('input', { placeholder: 'Código de convite (opcional)', maxlength: 6, value: new URLSearchParams(location.search).get('convite') || '', style: 'text-transform:uppercase' });
  const editor = avatarEditor({ skin: Math.floor(Math.random() * 6), hair: Math.floor(Math.random() * 6), shirt: Math.floor(Math.random() * 10), style: Math.floor(Math.random() * 3) });
  const form = h('form', { class: 'login-card' },
    h('div', { class: 'logo' }, h('span', { class: 'cross' }, '✝'), h('h1', {}, 'Bem-vindo(a)!')),
    h('p', { class: 'tagline' }, 'Sua conta Google foi confirmada. Só mais um passo: escolha como o grupo vai te ver no jogo.'),
    h('label', { class: 'field' }, 'Seu nome no jogo', name),
    h('label', { class: 'field' }, 'Data de nascimento', nasc),
    h('p', { class: 'muted small' }, '🔒 Para o grupo, aparece só o dia e o mês (para os parabéns). O ano fica só com você.'),
    convite, h('p', { class: 'muted' }, 'Monte seu personagem:'), editor.el, err,
    h('button', { class: 'primary big', type: 'submit' }, 'Entrar no grupo'),
    h('button', { type: 'button', class: 'link', onclick: onVoltar }, '← Voltar'));
  form.onsubmit = e => {
    e.preventDefault(); err.textContent = '';
    if (!nasc.value) { err.textContent = 'Informe a sua data de nascimento.'; return; }
    onSubmit(name.value, nasc.value, editor.value, convite.value);
  };
  box.replaceChildren(form);
  setTimeout(() => name.focus(), 50);
  return { setError: msg => { err.textContent = msg; } };
}

export function hideLogin() { $('#login').hidden = true; $('#login').replaceChildren(); }

// ------------------------------------------------------------------ HUD
export function renderHud(app) {
  const s = app.state; if (!s || !app.me) return;
  const me = s.members.find(m => m.id === app.me.id) || {};
  const fh = s.faseHoje || { precisa: 0, total: 0, cumpriram: 0 };
  const done = fh.cumpriram;
  const pct = fh.precisa ? Math.min(100, Math.round((done / fh.precisa) * 100)) : 0;
  const tl = tempoLiturgico(s.today);
  const linhaTempo = [`${tl.emoji} ${tl.nome}`, tl.mes ? `${tl.mes.emoji} ${tl.mes.nome}` : null, s.festa ? `🎊 Festa de ${s.padroeiro?.nome}` : null].filter(Boolean).join(' · ');
  const hud = $('#hud');
  const pendentes = new Set((app.missoesPendentes?.() || []).map(m => m.id));
  // missão que falta: botão "Ir" leva o personagem até o lugar (e abre a oração quando chega)
  const missao = (ok, nome, onde, id) => h('li', { class: ok ? 'ok' : '' }, h('span', { class: 'box' }, ok ? '✔' : ''), h('span', { class: 'nome' }, nome),
    h('small', { class: /\d\/5$/.test(onde) ? 'nota' : '' }, onde.replace(/^ · /, '')),
    !ok && id ? h('button', { class: 'ir' + (pendentes.has(id) ? ' alerta' : ''), title: `Ir até: ${onde.replace(/^ · /, '')}`, onclick: e => { e.stopPropagation(); app.irParaMissao(id); } }, '📍 Ir') : '');
  // minimizado: vira um ícone (como o chat), com quantas missões obrigatórias você já cumpriu
  const minimizado = localStorage.getItem('hudMin') === '1';
  hud.classList.toggle('min', minimizado);
  const alternar = e => {
    e.stopPropagation();
    localStorage.setItem('hudMin', minimizado ? '0' : '1');
    if (minimizado) app.fecharMinimapa?.(); // abrindo as missões: no celular, fecha o minimapa para não ficar por cima
    renderHud(app);
  };
  if (minimizado) {
    const feitas = [me.lectio, me.terco, s.quizObrigatorio ? me.quiz != null : null].filter(x => x !== null);
    const ok = s.todayComplete || feitas.every(Boolean);
    hud.title = 'Mostrar a fase e as missões';
    hud.replaceChildren(h('button', { class: 'hud-icone' + (ok || me.descansando ? '' : ' pulsar'), onclick: alternar, 'aria-label': 'Mostrar a fase e as missões' },
      '📜', h('span', { class: 'hud-badge' + (ok ? ' ok' : '') }, ok ? '✔' : `${feitas.filter(Boolean).length}/${feitas.length}`)));
    hud.onclick = null;
    return;
  }
  hud.title = 'Abrir o Quadro das Fases';
  hud.replaceChildren(
    h('div', { class: 'phase' }, h('strong', {}, `Fase ${s.phase}`), h('span', {}, formatDate(s.today)),
      h('button', { class: 'hud-min', title: 'Minimizar', 'aria-label': 'Minimizar', onclick: alternar }, '–')),
    h('div', { class: 'tempo' }, linhaTempo, s.sequencia >= 2 ? h('b', {}, ` · 🔥 ${s.sequencia} dias`) : ''),
    app.visaoCidade ? h('div', { class: 'aviso-visao' }, '🧪 Modo de teste: cidade completa e tijolos de teste (só na sua tela)') : '',
    s.todayComplete
      ? h('div', { class: 'phase-done' }, fh.perfeito ? '🌼 Dia perfeito! Todo o grupo rezou hoje.' : '🎉 Fase concluída! Ainda dá para cumprir e ganhar o bônus.')
      : me.descansando ? h('div', { class: 'phase-done' }, '😴 Hoje é seu dia de descanso.') : h('div', { class: 'mission-title' }, 'Sua missão de hoje'),
    h('ul', { class: 'missions' },
      missao(me.lectio, 'Lectio Divina', ' · ambão da Matriz', 'lectio'),
      missao(me.terco, 'Santo Terço', ' · Centro de Pastoral', 'terco'),
      missao(me.quiz != null, 'Quiz das leituras', me.quiz != null ? ` · ${me.quiz}/5` : (s.quizObrigatorio ? ' · lousa do Salão' : ' · opcional'), 'quiz'),
      tl.novena ? missao(me.novena, `Novena de Natal (${tl.novena}º dia)`, ' · presépio, extra', 'novena') : '',
      tl.viaSacra ? missao(me.viaSacra, 'Via Sacra', ' · igreja, extra', 'viaSacra') : ''),
    h('button', { class: 'bricks', title: 'Como ganhar tijolos', onclick: e => { e.stopPropagation(); openTijolos(app); } }, `🧱 ${me.bricks ?? 0} tijolos`, h('small', {}, ' · como ganhar?')),
    h('div', { class: 'group-bar', title: `A fase ${s.phase} passa quando ${fh.precisa} de ${fh.total} irmãos cumprirem as missões` },
      h('div', { class: 'bar' }, h('div', { class: 'fill', style: `width:${pct}%` })),
      h('span', {}, s.todayComplete ? `Grupo: ${done} de ${fh.total} rezaram` : `Fase: ${done} de ${fh.precisa} necessários`)),
    h('button', { class: 'ver-grupo', onclick: e => { e.stopPropagation(); app.openPanel('quadro'); } }, '👥 Ver quem já rezou ›'),
    podeOferecer() ? h('button', { class: 'ver-grupo instalar-hud', onclick: e => { e.stopPropagation(); abrirInstalar(); } }, '📲 Instalar o jogo no celular') : '');
  hud.onclick = e => { if (!e.target.closest('button')) app.openPanel('quadro'); };
}

// ------------------------------------------------------------------ liturgia
let liturgiaCache = null;
export async function loadLiturgia(today) {
  if (liturgiaCache?.today === today) return liturgiaCache.data;
  const r = await fetch('/api/liturgia');
  if (!r.ok) throw new Error('falhou');
  const data = await r.json();
  liturgiaCache = { today, data };
  return data;
}
export function resetDailyCaches() { liturgiaCache = null; }

function fmtBiblico(texto) {
  let t = esc(texto || '');
  t = t.replace(/(^|[\s"“(—–-])(\d{1,3})(?=[A-Za-zÀ-ÿ"“'‘—–])/g, '$1<sup>$2</sup>');
  t = t.replace(/\s—\s/g, '<br>— ').replace(/\n/g, '<br>');
  return t;
}

function leituraHtml(l, kind) {
  if (!l) return '';
  if (kind === 'salmo') {
    return `<div class="leitura"><h4>Salmo · ${esc(l.referencia)}</h4><p class="refrao">℟. ${esc(l.refrao || '')}</p><p>${fmtBiblico(l.texto)}</p></div>`;
  }
  return `<div class="leitura"><h4>${esc(l.titulo || '')} <span class="ref">${esc(l.referencia || '')}</span></h4><p>${fmtBiblico(l.texto)}</p></div>`;
}

const COR_LIT = { branco: '#f5f2ea', verde: '#3fae5a', roxo: '#7d3fb5', vermelho: '#c0392b', rosa: '#e79ab8', preto: '#222' };

// ------------------------------------------------------------------ Lectio Divina
// Referência bíblica: livro (pode começar com 1, 2 ou 3) e capítulo; versículos opcionais. Ex.: "Lc 15,11-32", "1Cor 13", "Salmo 23"
const REF_BIBLICA = /^[1-3]?\s?[A-Za-zÀ-ÿ]{2,}\.?(\s[A-Za-zÀ-ÿ]+){0,2}\s?\d{1,3}([,:.]\s?\d{1,3}[a-z]?([-–]\d{1,3}[a-z]?)?([.;,]\s?\d{1,3}([-–]\d{1,3})?)*)?$/;
export async function openLectio(app) {
  const s = app.state;
  const me = s.members.find(m => m.id === app.me.id) || {};
  const body = h('div', { class: 'lectio' }, h('p', { class: 'muted center' }, 'Buscando a liturgia de hoje…'));
  openModal('Lectio Divina', body, { wide: true });

  let lit = null;
  try { lit = await loadLiturgia(s.today); } catch { /* sem internet */ }
  if (!body.isConnected) return;

  const ev = lit?.leituras?.evangelho?.[0];
  const outras = [
    ...(lit?.leituras?.primeiraLeitura || []).map(l => leituraHtml(l)),
    ...(lit?.leituras?.salmo || []).map(l => leituraHtml(l, 'salmo')),
    ...(lit?.leituras?.segundaLeitura || []).map(l => leituraHtml(l)),
  ].join('');

  const state = { step: 0, palavra: '', oracao: '', share: true, ref: null, escolhendo: false }; // ref: outra passagem escolhida pela pessoa
  const cor = (lit?.cor || '').toLowerCase();

  const header = lit
    ? h('div', { class: 'lit-head' },
      h('span', { class: 'cor', style: `background:${COR_LIT[cor] || '#ccc'}`, title: 'Cor litúrgica: ' + lit.cor }),
      h('div', {}, h('strong', {}, lit.liturgia), h('small', {}, `${lit.data} · cor litúrgica: ${lit.cor}`)))
    : h('div', { class: 'lit-head warn' }, 'Não consegui buscar a liturgia agora. Abra a liturgia do dia no seu app ou missal e siga os passos abaixo.');

  const stepsBar = h('ol', { class: 'steps' });
  const content = h('div', { class: 'step-content' });
  body.replaceChildren(header, stepsBar, content);

  const names = ['Lectio', 'Meditatio', 'Oratio', 'Contemplatio'];
  const go = n => { state.step = n; render(); content.scrollTop = 0; body.closest('.panel-body').scrollTop = 0; };

  let timer = null;
  const countdownButton = (label, secs, onClick) => {
    const b = h('button', { class: 'primary', disabled: true }, `${label} (${secs})`);
    let left = secs;
    clearInterval(timer);
    timer = setInterval(() => {
      left--;
      if (left <= 0) { clearInterval(timer); b.disabled = false; b.textContent = label; }
      else b.textContent = `${label} (${left})`;
    }, 1000);
    b.onclick = onClick;
    return b;
  };

  function render() {
    stepsBar.replaceChildren(...names.map((n, i) => h('li', { class: i === state.step ? 'on' : i < state.step ? 'done' : '' }, h('span', {}, i + 1), n)));
    clearInterval(timer);
    if (state.step === 0 && state.escolhendo) {
      // escolher outra passagem: a pessoa lê na própria Bíblia (o jogo não mostra o texto)
      const inp = h('input', { placeholder: 'Ex.: Lc 15,11-32', maxlength: 40, value: state.ref || '' });
      const erro = h('p', { class: 'erro-campo' });
      const ok = () => {
        const ref = inp.value.trim().replace(/\s+/g, ' ');
        if (!REF_BIBLICA.test(ref)) { erro.textContent = 'Escreva o livro e o capítulo, por exemplo: Lc 15,11-32 ou Salmo 23.'; inp.focus(); return; }
        state.ref = ref; state.escolhendo = false; render();
      };
      inp.oninput = () => { erro.textContent = ''; };
      inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
      content.replaceChildren(
        h('p', { class: 'guide' }, h('b', {}, 'Rezar com outra passagem. '), 'Escolha um trecho da Bíblia que o seu coração está pedindo hoje. Você vai ler na sua Bíblia ou no seu aplicativo; aqui o jogo te guia nos passos da Lectio.'),
        h('label', { class: 'field' }, 'Qual passagem?', inp), erro,
        h('p', { class: 'muted small' }, 'O Quiz continua sendo sobre as leituras do dia (ele tem as leituras para você ler antes de responder).'),
        h('div', { class: 'actions' }, h('button', { onclick: () => { state.escolhendo = false; render(); } }, '← Evangelho do dia'), h('button', { class: 'primary', onclick: ok }, 'Rezar com esta passagem →')));
      setTimeout(() => inp.focus(), 50);
    } else if (state.step === 0 && state.ref) {
      content.replaceChildren(
        me.lectio ? h('p', { class: 'note ok' }, '✔ Você já fez a Lectio de hoje. Pode rezar de novo se quiser!') : '',
        h('p', { class: 'guide' }, h('b', {}, '1. Leitura. '), `Abra a sua Bíblia em ${state.ref} e leia devagar, se possível duas vezes, prestando atenção em cada palavra.`),
        h('div', { class: 'ref-escolhida' }, h('span', {}, '📖'), h('b', {}, state.ref), h('button', { class: 'mini', onclick: () => { state.escolhendo = true; render(); } }, 'Trocar')),
        h('div', { class: 'actions' }, h('button', { onclick: () => { state.ref = null; render(); } }, '← Evangelho do dia'), countdownButton('Li com atenção →', 25, () => go(1))));
    } else if (state.step === 0) {
      content.replaceChildren(
        me.lectio ? h('p', { class: 'note ok' }, '✔ Você já fez a Lectio de hoje. Pode rezar de novo se quiser!') : '',
        h('p', { class: 'guide' }, h('b', {}, '1. Leitura. '), 'O que o texto diz? Leia o Evangelho do dia devagar, se possível duas vezes, prestando atenção em cada palavra.'),
        ev ? h('div', { class: 'leitura main', html: leituraHtml(ev) }) : h('p', { class: 'muted' }, 'Leia o Evangelho do dia no seu missal ou aplicativo.'),
        outras ? h('details', { class: 'outras' }, h('summary', {}, 'Ver as outras leituras do dia'), h('div', { html: outras })) : '',
        h('p', { class: 'outra-passagem' }, h('button', { class: 'link', onclick: () => { state.escolhendo = true; render(); } }, '📖 Rezar com outra passagem')),
        h('div', { class: 'actions' }, countdownButton('Li com atenção →', 25, () => go(1))));
    } else if (state.step === 1) {
      const inp = h('input', { placeholder: 'Ex.: "Faça-se em mim segundo a tua palavra"', maxlength: 160, value: state.palavra });
      const next = h('button', { class: 'primary', disabled: state.palavra.trim().length < 2 }, 'Continuar →');
      inp.oninput = () => { state.palavra = inp.value; next.disabled = inp.value.trim().length < 2; };
      next.onclick = () => go(2);
      content.replaceChildren(
        h('p', { class: 'guide' }, h('b', {}, '2. Meditação. '), 'O que o texto diz para mim, hoje? Releia e perceba qual palavra ou frase tocou o seu coração. Pense na sua vida à luz dela.'),
        state.ref ? h('p', { class: 'muted small' }, `Releia ${state.ref} na sua Bíblia, se quiser.`)
          : ev ? h('details', { class: 'outras' }, h('summary', {}, 'Reler o Evangelho'), h('div', { html: leituraHtml(ev) })) : '',
        h('label', { class: 'field' }, 'A palavra ou frase que me tocou:', inp),
        h('div', { class: 'actions' }, h('button', { onclick: () => go(0) }, '← Voltar'), next));
      setTimeout(() => inp.focus(), 50);
    } else if (state.step === 2) {
      const ta = h('textarea', { rows: 5, placeholder: 'Senhor, …' });
      ta.value = state.oracao;
      const next = h('button', { class: 'primary', disabled: state.oracao.trim().length < 3 }, 'Continuar →');
      ta.oninput = () => { state.oracao = ta.value; next.disabled = ta.value.trim().length < 3; };
      next.onclick = () => go(3);
      content.replaceChildren(
        h('p', { class: 'guide' }, h('b', {}, '3. Oração. '), 'O que o texto me leva a dizer a Deus? Fale com Ele com sinceridade: agradeça, peça perdão, interceda, louve.'),
        h('p', { class: 'palavra-show' }, `“${state.palavra}”`),
        h('label', { class: 'field' }, 'Minha oração:', ta),
        h('p', { class: 'muted small' }, '🔒 Sua oração fica só com você. Ela não é enviada nem salva em lugar nenhum.'),
        h('div', { class: 'actions' }, h('button', { onclick: () => go(1) }, '← Voltar'), next));
      setTimeout(() => ta.focus(), 50);
    } else if (state.step === 3) {
      const share = h('input', { type: 'checkbox' }); share.checked = state.share;
      share.onchange = () => { state.share = share.checked; };
      content.replaceChildren(
        h('p', { class: 'guide' }, h('b', {}, '4. Contemplação. '), 'Fique em silêncio diante de Deus por um minuto. Não precisa dizer nada: apenas deixe a Palavra repousar no coração e se deixe olhar por Ele.'),
        h('div', { class: 'breath' }, h('div', { class: 'circle' }), h('p', { class: 'palavra-show' }, `“${state.palavra}”`)),
        h('p', { class: 'guide small' }, h('b', {}, 'E depois, a ação: '), 'que gesto concreto essa Palavra me pede hoje?'),
        h('label', { class: 'check' }, share, 'Compartilhar minha palavra no Mural da Palavra (no Salão Paroquial)'),
        h('div', { class: 'actions' }, h('button', { onclick: () => go(2) }, '← Voltar'),
          countdownButton('Amém 🙏', 60, () => {
            app.send({ t: 'lectio', palavra: state.palavra, share: state.share, ref: state.ref });
            content.replaceChildren(
              h('div', { class: 'done-msg' }, h('div', { class: 'big-emoji' }, '🕊️'), h('h3', {}, 'Lectio Divina concluída!'),
                h('p', {}, 'Que a Palavra de hoje frutifique em você. Leve essa frase com você ao longo do dia.'),
                h('p', { class: 'palavra-show' }, `“${state.palavra}”`), state.ref ? h('p', { class: 'muted center' }, `— ${state.ref}`) : '',
                h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: closeModal }, 'Voltar ao jogo'))));
            stepsBar.querySelectorAll('li').forEach(li => { li.className = 'done'; });
          })));
    }
  }
  render();
}

// ------------------------------------------------------------------ Terço
function rosarySVG() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 240 300');
  svg.classList.add('rosary');
  const cx = 120, cy = 110, R = 92;
  const beads = {};
  const add = (id, x, y, r, cls) => {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', r);
    c.setAttribute('class', 'bead ' + cls);
    svg.append(c); beads[id] = c;
  };
  const line = (pts) => {
    const pl = document.createElementNS(NS, 'polyline');
    pl.setAttribute('points', pts.map(p => p.join(',')).join(' '));
    pl.setAttribute('class', 'chain');
    svg.append(pl);
  };
  // corrente
  const ring = [];
  for (let i = 0; i <= 64; i++) { const a = Math.PI / 2 + (i / 64) * Math.PI * 2; ring.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); }
  line(ring);
  line([[cx, cy + R], [cx, cy + R + 95]]);
  // 55 posições no anel: medalha (0), depois 5 dezenas com contas grandes entre elas
  const slots = 55;
  const pos = k => { const a = Math.PI / 2 + (k / slots) * Math.PI * 2; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; };
  let k = 1;
  for (let d = 0; d < 5; d++) {
    for (let i = 0; i < 10; i++) { const [x, y] = pos(k++); add(`d${d}-${i}`, x, y, 4.2, 'small'); }
    if (d < 4) { const [x, y] = pos(k++); add('g' + (d + 1), x, y, 6.5, 'big'); }
  }
  // pendente
  const my = cy + R;
  add('medalha', cx, my, 8, 'medal');
  add('p4', cx, my + 20, 6.5, 'big');
  add('p3', cx, my + 34, 4.2, 'small');
  add('p2', cx, my + 45, 4.2, 'small');
  add('p1', cx, my + 56, 4.2, 'small');
  add('p0', cx, my + 72, 6.5, 'big');
  const cross = document.createElementNS(NS, 'path');
  cross.setAttribute('d', `M${cx - 3} ${my + 82} h6 v8 h8 v6 h-8 v16 h-6 v-16 h-8 v-6 h8 z`);
  cross.setAttribute('class', 'bead cross');
  svg.append(cross); beads.cruz = cross;
  return { svg, beads };
}

export function openTerco(app) {
  const s = app.state;
  const me = s.members.find(m => m.id === app.me.id) || {};
  const mist = misteriosDoDia(s.today);
  const seq = sequenciaDoTerco(mist);
  const saveKey = 'terco-progress';
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(saveKey) || 'null'); } catch { }
  let idx = saved?.date === s.today && saved.idx < seq.length ? saved.idx : 0;

  const { svg, beads } = rosarySVG();
  const titulo = h('h3', { class: 'terco-title' });
  const texto = h('p', { class: 'terco-text' });
  const prog = h('div', { class: 'terco-prog' });
  const back = h('button', {}, '◀');
  const next = h('button', { class: 'primary' }, 'Próxima conta ▶');
  let minTimer = null;

  const finish = () => {
    localStorage.removeItem(saveKey);
    app.send({ t: 'terco' });
    body.replaceChildren(h('div', { class: 'done-msg' }, h('div', { class: 'big-emoji' }, '🌹'), h('h3', {}, 'Terço concluído!'),
      h('p', {}, 'Nossa Senhora apresenta a Jesus as suas intenções. Obrigado por rezar com o grupo hoje.'),
      h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: closeModal }, 'Voltar ao jogo'))));
  };

  const render = () => {
    const st = seq[idx];
    Object.values(beads).forEach(b => b.classList.remove('cur', 'past'));
    const seen = new Set();
    for (let i = 0; i < idx; i++) seen.add(seq[i].bead);
    seen.forEach(id => beads[id]?.classList.add('past'));
    beads[st.bead]?.classList.add('cur');
    titulo.textContent = st.titulo;
    titulo.classList.toggle('misterio', !!st.misterio);
    texto.textContent = st.texto;
    prog.textContent = `${idx + 1} / ${seq.length}`;
    back.disabled = idx === 0;
    next.textContent = idx === seq.length - 1 ? 'Concluir o Terço 🌹' : 'Próxima conta ▶';
    localStorage.setItem(saveKey, JSON.stringify({ date: s.today, idx }));
    // um pequeno tempo mínimo em cada conta, para rezar com calma
    next.disabled = true;
    clearTimeout(minTimer);
    minTimer = setTimeout(() => { next.disabled = false; }, st.texto.length > 300 ? 4000 : 2500);
  };
  back.onclick = () => { if (idx > 0) { idx--; render(); } };
  next.onclick = () => { if (next.disabled) return; if (idx < seq.length - 1) { idx++; render(); } else finish(); };

  const onKey = e => {
    if (e.target.matches('input, textarea')) return;
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); next.click(); }
    if (e.key === 'ArrowLeft') back.click();
  };
  window.addEventListener('keydown', onKey);

  const fora = h('button', { class: 'link' }, 'Já rezei o terço hoje fora do jogo (em grupo ou sozinho)');
  fora.onclick = ev => confirmar(ev, 'Você já rezou o Terço completo hoje?', finish);

  const body = h('div', { class: 'terco' },
    h('div', { class: 'terco-head' }, h('strong', {}, mist.nome), h('small', {}, formatDate(s.today))),
    me.terco ? h('p', { class: 'note ok' }, '✔ Você já rezou o terço hoje. Pode rezar de novo se quiser!') : '',
    h('div', { class: 'terco-grid' },
      svg,
      h('div', { class: 'terco-side' }, titulo, h('div', { class: 'terco-scroll' }, texto), h('div', { class: 'actions' }, back, prog, next))),
    h('p', { class: 'muted small center' }, 'Dica: use Espaço ou → para avançar. Seu progresso fica salvo se você sair.'),
    me.terco ? '' : h('p', { class: 'center' }, fora));

  openModal('Santo Terço', body, { wide: true, onClose: () => { window.removeEventListener('keydown', onKey); clearTimeout(minTimer); } });
  render();
}

// Convite pelo WhatsApp para quem sumiu: abre o WhatsApp com o texto pronto (sem guardar telefone de ninguém)
function chamarNoWhatsApp(app, m) {
  const s = app.state, fh = s.faseHoje || {};
  const primeiro = m.name.split(' ')[0];
  const falta = s.todayComplete ? (fh.perfeito ? '' : ' Falta pouco para o dia perfeito, com todo mundo 🌼') : ` Hoje precisamos de ${fh.precisa} para passar de fase.`;
  const texto = `Oi, ${primeiro}! Sentimos sua falta no Servos 🙏 O grupo está na Fase ${s.phase}.${falta} Vem rezar com a gente hoje? ${location.origin}`;
  window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
  app.send({ t: 'chamarSumido', userId: m.id });
}

// Pedir pelo WhatsApp para a pessoa ligar os avisos no celular (só abre o WhatsApp com o passo a passo)
function pedirAvisosNoWhatsApp(m) {
  const primeiro = m.name.split(' ')[0];
  const texto = `Oi, ${primeiro}! Liga os avisos do Servos no celular? 🔔 Assim você fica sabendo quando a missa vai começar, quando alguém te lembrar de rezar e quando faltar pouco para a fase.\n\n` +
    `1. Abra o jogo: ${location.origin}\n2. Toque em 👤 e depois em ⚙️ Ajustes\n3. Em "Avisos no celular", toque em Ativar e permita as notificações\n\n` +
    `No iPhone: antes, abra o jogo no Safari, toque em Compartilhar e em "Adicionar à Tela de Início", e abra o jogo pelo ícone novo.`;
  window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
}

// ------------------------------------------------------------------ Quadro das Fases
export function openQuadro(app) {
  const s = app.state;
  const me = s.members.find(m => m.id === app.me.id) || {};
  const meIsAdmin = !!me.isAdmin;
  const fh = s.faseHoje || { precisa: 0, total: 0, cumpriram: 0, pct: 1 };
  const faltam = s.members.filter(m => m.active && !m.descansando && !m.sumido && !m.done);
  const faltamFase = Math.max(0, fh.precisa - fh.cumpriram);
  const lembretes = s.lembretes || {};
  const meusLembretes = Object.values(lembretes).filter(l => l.includes(app.me.id)).length;
  const mult = multiplicadorSequencia(s.sequencia + (s.todayComplete ? 0 : 1)) * (s.festa ? RECOMPENSAS.festa : 1);
  const premio = Math.round(fh.precisa * RECOMPENSAS.faseMembro * mult); // o que cada um que cumprir ganha quando a fase passar

  // cartões: quem ainda falta primeiro (para lembrar), depois quem já rezou, por último descanso/pausados
  const ordem = m => (!m.active ? 3 : m.descansando || m.sumido ? 2 : m.done ? 1 : 0);
  const membros = [...s.members].sort((a, b) => ordem(a) - ordem(b) || (b.id === app.me.id) - (a.id === app.me.id));
  const cards = membros.map(m => {
    const jaLembrei = (lembretes[m.id] || []).includes(app.me.id);
    const podeLembrar = m.id !== app.me.id && m.active && !m.done && !m.descansando && !m.sumido;
    const podeChamar = m.id !== app.me.id && m.active && m.sumido;
    const jaChamei = (m.chamadoPor || []).includes(app.me.id);
    const podePedirAvisos = m.id !== app.me.id && m.active && !m.avisos && !m.sumido;
    const jaDeiParabens = (s.parabensDe?.[m.id] || []).includes(app.me.id);
    const chip = (ok, emoji, nome, txt) => h('span', { class: 'mchip' + (ok ? ' ok' : ''), title: `${nome}: ${ok ? 'feito' : 'falta'}` }, emoji, txt ? h('small', {}, txt) : '');
    const status = !m.active ? 'Pausado' : m.descansando ? '😴 Descansando hoje' : m.done ? '🙏 Rezou hoje' : m.sumido ? '💤 Sumido: não conta até voltar' : 'Ainda não terminou';
    const adm = meIsAdmin ? h('details', { class: 'card-adm' }, h('summary', { title: 'Coordenação' }, '⋯'),
      h('div', {},
        h('button', { class: 'mini', disabled: !m.avisos, title: m.avisos ? 'Manda uma notificação de teste para o celular' : 'Ainda não ativou os avisos no celular', onclick: () => app.send({ t: 'admin', action: 'pushTeste', userId: m.id }) }, m.avisos ? '🔔 Aviso de teste' : '🔕 Sem avisos'),
        h('button', { class: 'mini', title: 'Membros pausados não contam para concluir a fase', onclick: () => app.send({ t: 'admin', action: 'toggleActive', userId: m.id }) }, m.active ? 'Pausar' : 'Ativar'),
        m.id !== app.me.id ? h('button', { class: 'mini', onclick: () => app.send({ t: 'admin', action: 'toggleAdmin', userId: m.id }) }, m.isAdmin ? '− coord.' : '+ coord.') : '',
        m.id !== app.me.id ? h('button', { class: 'mini danger', onclick: ev => confirmar(ev, `Remover ${m.name} do jogo? Não dá para desfazer.`, () => app.send({ t: 'admin', action: 'remove', userId: m.id })) }, 'Remover') : '')) : '';
    return h('div', { class: 'mcard' + (m.done ? ' feito' : '') + (m.active && !m.descansando && !m.sumido ? '' : ' inativo') + (m.id === app.me.id ? ' eu' : '') },
      adm,
      h('div', { class: 'mcard-av' }, avatarThumb(m.avatar, 3), h('i', { class: 'dot' + (m.online ? ' on' : ''), title: m.online ? 'Online agora' : 'Offline' }),
        h('span', { class: 'sino' + (m.avisos ? ' on' : ''), title: m.avisos ? 'Avisos no celular ligados' : 'Avisos no celular desligados' }, m.avisos ? '🔔' : '🔕')),
      h('b', { class: 'mcard-nome' }, m.name, m.id === app.me.id ? h('small', {}, ' (você)') : ''),
      h('small', { class: 'mcard-tit' }, `${m.titulo?.emoji || ''} ${m.titulo?.nome || ''}${m.isAdmin ? ' · coord.' : ''}`),
      h('small', { class: 'mcard-tijolos', title: 'Tijolos que tem agora' }, `🧱 ${m.bricks ?? 0}`),
      m.aniversarioHoje ? h('small', { class: 'tag niver' }, `🎂 aniversário${m.parabens ? ' · ' + m.parabens : ''}`) : '',
      h('div', { class: 'mchips' }, chip(m.lectio, '📜', 'Lectio'), chip(m.terco, '📿', 'Terço'), chip(m.quiz != null, '✏️', 'Quiz', m.quiz != null ? `${m.quiz}/5` : '')),
      h('small', { class: 'mcard-status' }, status),
      h('small', { class: 'mcard-visto' }, m.online ? '🟢 Online agora' : vistoEm(m.ultimoAcesso, s.tz)),
      // auditoria: último aparelho usado (só a coordenação recebe essa informação)
      app.me?.isAdmin && app.dispositivos?.[m.id] ? h('small', { class: 'mcard-disp', title: `Último aparelho usado · ${vistoEm(app.dispositivos[m.id].em, s.tz).replace('Visto ', '')}` }, '📱 ' + app.dispositivos[m.id].nome) : '',
      podeLembrar ? h('button', { class: 'mini lembrar', disabled: jaLembrei || meusLembretes >= RECOMPENSAS.lembretesPorDia, title: `Se ${m.name} cumprir as missões hoje, você ganha +${RECOMPENSAS.lembrete} 🧱`, onclick: () => app.send({ t: 'lembrar', userId: m.id }) }, jaLembrei ? '💛 Lembrado' : '💛 Lembrar') : '',
      podePedirAvisos ? h('button', { class: 'mini pedir-avisos', title: `Abre o WhatsApp com o passo a passo para ${m.name} ligar os avisos no celular`, onclick: () => pedirAvisosNoWhatsApp(m) }, '📲 Pedir para ativar 🔔') : '',
      podeChamar ? h('button', { class: 'mini whats', title: `Abre o WhatsApp com um convite para ${m.name} voltar. Se voltar e cumprir as missões em até ${RECOMPENSAS.chamarSumidoDias} dias, você ganha +${RECOMPENSAS.chamarSumido} 🧱`, onclick: () => chamarNoWhatsApp(app, m) }, jaChamei ? '📲 Chamado · de novo' : '📲 Chamar no WhatsApp') : '',
      m.aniversarioHoje && m.id !== app.me.id ? h('button', { class: 'mini', disabled: jaDeiParabens, onclick: () => app.send({ t: 'parabens', userId: m.id }) }, jaDeiParabens ? '🎉 Enviado' : '🎉 Parabéns') : '');
  });

  const meta = s.meta;
  const metaPct = Math.min(100, Math.round((meta.progresso / meta.alvo) * 100));
  const hist = h('div', { class: 'history' }, s.history.length
    ? s.history.map((d, i) => { const p = (s.perfeitos || []).includes(d); return h('span', { class: 'hday', title: `Fase ${i + 1 + Math.max(0, s.completedCount - s.history.length)} · ${formatDate(d)}${p ? ' · dia perfeito' : ''}` }, p ? '🌼' : '🌸'); })
    : h('span', { class: 'muted' }, 'Ainda nenhuma. A primeira fase pede só uma parte do grupo!'));

  const padroeiro = meIsAdmin ? (() => {
    const nome = h('input', { placeholder: 'Padroeiro(a) da paróquia', value: s.padroeiro?.nome || '' });
    const dia = h('input', { type: 'number', min: 1, max: 31, placeholder: 'Dia', value: s.padroeiro?.dia || '', style: 'width:70px' });
    const mes = h('input', { type: 'number', min: 1, max: 12, placeholder: 'Mês', value: s.padroeiro?.mes || '', style: 'width:70px' });
    return h('details', { class: 'outras' }, h('summary', {}, '🎊 Festa do padroeiro (coordenação)'),
      h('div', { class: 'linha-form' }, nome, dia, mes, h('button', { class: 'mini', onclick: () => app.send({ t: 'admin', action: 'padroeiro', nome: nome.value, dia: +dia.value, mes: +mes.value }) }, 'Salvar')),
      h('p', { class: 'muted small' }, 'No dia da festa, a praça ganha bandeirinhas e barracas, e o bônus da fase vale o dobro.'));
  })() : '';

  const body = h('div', { class: 'quadro' },
    h('div', { class: 'quadro-top' },
      h('div', { class: 'big-phase' }, h('small', {}, 'Fase'), h('b', {}, String(s.phase))),
      h('div', {},
        h('p', {}, h('strong', {}, formatDate(s.today)), s.sequencia >= 2 ? `  ·  🔥 ${s.sequencia} dias seguidos` : ''),
        h('p', { class: 'meta-fase' }, `🎯 Fase ${s.phase}: precisa de ${fh.precisa} de ${fh.total} irmãos (${Math.round(fh.pct * 100)}% do grupo)`),
        s.todayComplete
          ? h('p', { class: 'ok' }, fh.perfeito ? `🌼 Dia perfeito! Todos rezaram e o bônus dobrou. Amanhã começa a Fase ${s.phase + 1}.` : `🎉 Fase concluída! Amanhã começa a Fase ${s.phase + 1}.`)
          : h('p', {}, faltamFase === 1 ? 'Falta 1 irmão para concluir a fase.' : `Faltam ${faltamFase} irmãos para concluir a fase.`),
        !s.todayComplete ? h('p', { class: 'premio' }, `🎁 Quando a fase passar, cada um que cumpriu ganha +${premio} 🧱. Se todos cumprirem, dobra!`)
          : !fh.perfeito && faltam.length ? h('p', { class: 'premio' }, `🌼 Faltam ${faltam.length} para o dia perfeito: aí o bônus dobra para todos que cumpriram.`) : '')),
    h('div', { class: 'meta-box' },
      h('b', {}, `🏆 Meta do mês: ${meta.texto}`),
      h('div', { class: 'obra-bar' }, h('div', { style: `width:${metaPct}%` }), h('span', {}, meta.concluida ? '✔ Cumprida!' : `${meta.progresso} / ${meta.alvo}`))),
    h('h3', { class: 'irmaos-tit' }, `Irmãos · ${fh.cumpriram} de ${fh.total} rezaram hoje`),
    meIsAdmin ? (() => {
      const ativos = s.members.filter(m => m.active);
      const sem = ativos.filter(m => !m.avisos);
      return h('p', { class: 'resumo-avisos' }, h('b', {}, `🔔 Avisos ligados: ${ativos.length - sem.length} de ${ativos.length}`),
        sem.length ? ` · faltam: ${sem.map(m => m.name).join(', ')}` : ' · todos ligaram! 🎉');
    })() : '',
    !fh.perfeito && faltam.some(m => m.id !== app.me.id) ? h('p', { class: 'muted small' }, `💛 Toque em Lembrar para avisar quem ainda falta (${RECOMPENSAS.lembretesPorDia - meusLembretes > 0 ? `você ainda pode lembrar ${RECOMPENSAS.lembretesPorDia - meusLembretes} hoje` : 'você já usou seus lembretes de hoje'}).`) : '',
    h('div', { class: 'mgrid' }, cards),
    rankingTijolos(app),
    h('details', { class: 'outras como-funciona' }, h('summary', {}, '❓ Como funciona'),
      h('ul', {},
        h('li', {}, 'A fase passa quando todos fazem a missão do dia.'),
        h('li', {}, 'Quanto mais gente cumprir, mais tijolos cada um ganha.'),
        h('li', {}, 'Dias seguidos aumentam o prêmio.'),
        h('li', {}, `💛 Lembre quem ainda não rezou: se a pessoa cumprir, você ganha +${RECOMPENSAS.lembrete} 🧱.`),
        h('li', {}, `🏆 Meta do mês cumprida: +${RECOMPENSAS.metaMes} 🧱 para cada um.`),
        h('li', {}, '😴 Doente ou viajando? Tire um dia de descanso em 👤 Meu caminho.'))),
    h('div', { class: 'actions left' },
      h('button', { onclick: () => partilharResumo(app) }, '📣 Compartilhar o resumo da semana'),
      h('button', { onclick: () => app.openPanel('perfil', 'convidar') }, '✉️ Convidar alguém')),
    padroeiro,
    h('h3', {}, `🌸 Fases concluídas: ${s.completedCount}${s.diasPerfeitos ? ` · 🌼 dias perfeitos: ${s.diasPerfeitos}` : ''}`),
    h('p', { class: 'muted small' }, 'Cada fase concluída ganha uma flor aqui e faz nascer flores no jardim da Igreja Matriz. As fases também liberam novos terrenos no Bairro.'),
    h('p', { class: 'muted small' }, 'Como passa de fase: a primeira pede 60% do grupo; a partir da 4ª, 70%; da 8ª, 80%; da 13ª, 90% (com 5 irmãos ou mais, nunca precisa de todos). Quem está descansando, pausado ou sumido há 48h não conta. Se todos rezarem, é dia perfeito 🌼 e o bônus dobra.'),
    hist);
  openModal('Quadro das Fases', body, { wide: true });
}

// Ajustes: ligar/desligar os avisos deste aparelho
function secaoPush(app) {
  const caixa = h('div', {}, h('p', { class: 'muted small' }, 'Verificando…'));
  const desenhar = async () => {
    const st = await estadoPush().catch(() => 'indisponivel');
    const txt = {
      ativo: '✅ Ativado neste aparelho. Quando um irmão lembrar você de rezar (ou rezar pela sua intenção, ou te der parabéns), chega um aviso aqui, mesmo com o jogo fechado.',
      desligado: 'Receba um aviso quando um irmão lembrar você de rezar, mesmo com o jogo fechado.',
      negado: 'As notificações estão bloqueadas para este site. Para ativar, libere nas configurações do navegador (no cadeado ao lado do endereço, ou em Configurações → Notificações) e volte aqui.',
      instalar: 'No iPhone, os avisos só funcionam com o jogo adicionado à tela de início. Adicione e abra o Servos por lá para ativar.',
      indisponivel: 'Este navegador não recebe notificações do jogo.',
    }[st];
    caixa.replaceChildren(h('p', { class: 'small' }, txt),
      st === 'desligado' ? h('button', { class: 'mini', onclick: async () => { if (!(await ativarPush(app))) toast('As notificações não foram permitidas.'); desenhar(); } }, '🔔 Ativar avisos') : '',
      st === 'ativo' ? h('button', { class: 'mini', onclick: async () => { await desativarPush(app); toast('🔕 Avisos desligados neste aparelho.'); desenhar(); } }, '🔕 Desligar') : '',
      st === 'instalar' && podeOferecer() ? h('button', { class: 'mini', onclick: () => abrirInstalar() }, '📲 Como adicionar') : '');
  };
  desenhar();
  return caixa;
}

// ------------------------------------------------------------------ Como ganhar tijolos
// Todas as formas de ganhar tijolos (os números vêm de RECOMPENSAS, os mesmos que o servidor usa)
function listaTijolos() {
  const R = RECOMPENSAS, [[d2, m2], [d1, m1]] = R.sequencia;
  const item = (emoji, txt, valor) => h('li', {}, h('span', { class: 'tj-e' }, emoji), h('span', { class: 'tj-t' }, txt), h('b', { class: 'tj-v' }, valor));
  const grupo = (titulo, ...itens) => [h('h4', { class: 'tj-g' }, titulo), h('ul', { class: 'tijolos' }, ...itens)];
  return h('div', {},
    ...grupo('🙏 Todo dia',
      item('📜', 'Lectio Divina (no ambão da Matriz)', `+${R.lectio}`),
      item('📿', 'Santo Terço (no Centro de Pastoral)', `+${R.terco}`),
      item('✏️', `Quiz das leituras, acertando ${R.quizMinAcertos} ou mais (lousa do Salão)`, `+${R.quiz}`),
      item('✝️', 'Confessionário: exame de consciência e ato de contrição (1 vez por dia)', `+${R.confissao}`)),
    ...grupo('🤝 Em comunidade (é onde se ganha mais)',
      item('🌸', `Fase concluída: +${R.faseMembro} por irmão necessário na fase, para cada um que cumpriu (mesmo depois que ela passou) · ${d1} dias seguidos ×${String(m1).replace('.', ',')} · ${d2} dias ×${m2} · festa do padroeiro ×${R.festa}`, `+${R.faseMembro} × irmãos`),
      item('🌼', 'Dia perfeito: se todo o grupo cumprir as missões, o bônus da fase dobra', `×${R.diaPerfeito}`),
      item('💛', `Lembrar um irmão no Quadro das Fases, se ele cumprir as missões no dia (até ${R.lembretesPorDia} por dia)`, `+${R.lembrete}`),
      item('📲', `Chamar no WhatsApp quem sumiu (no Quadro das Fases), se a pessoa voltar e cumprir as missões em até ${R.chamarSumidoDias} dias`, `+${R.chamarSumido}`),
      item('🙏', `Rezar por uma intenção de outra pessoa no Livro de Intenções (até ${R.intencoesPorDia} por dia)`, `+${R.intencao}`),
      item('✉️', `Convidar alguém: quando a pessoa completar ${R.conviteDias} dias de missão, vocês dois ganham`, `+${R.convite}`),
      item('🎂', 'No seu aniversário, cada parabéns dos irmãos (até 10)', `+${R.parabens}`),
      item('🏆', 'Meta do mês cumprida pelo grupo, para cada um', `+${R.metaMes}`)),
    ...grupo('⛪ Missa (das 6h às 22h, a cada 2 horas)',
      item('⛪', 'Participar da missa inteira respondendo às aclamações (1 vez por dia; no domingo vale o dobro)', `+${R.missa}`),
      item('👥', `Cada irmão na mesma missa (até ${R.missaComunidadeMax})`, '+1'),
      item('🕊️', 'Comunhão espiritual durante a missa', `+${R.missaComunhao}`)),
    ...grupo('📅 Tempos litúrgicos',
      item('⭐', 'Novena de Natal no presépio (15 a 23/12)', `+${R.novena}`),
      item('✝️', 'Via Sacra na igreja (sextas da Quaresma)', `+${R.viaSacra}`)),
    ...grupo('🎣 Lago (quando o bairro tiver um)',
      item('🐟', 'Peixe dourado, que é raro', `+${R.peixeDourado}`),
      item('🎣', `Pesca milagrosa: o grupo chega a ${R.pescaMilagrosa} peixes no mês, para cada um`, `+${R.pescaMilagrosaPremio}`)));
}
export function openTijolos(app) {
  const me = app.state?.members.find(m => m.id === app.me?.id);
  openModal('🧱 Como ganhar tijolos', h('div', { class: 'tijolos-painel' },
    h('p', {}, 'Você tem ', h('b', {}, `${me?.bricks ?? 0} 🧱`), '. Com os tijolos o grupo constrói a cidade no Bairro da Paróquia: casas, padaria, roda gigante, lago… Sozinho se ganha pouco, em comunidade se ganha muito!'),
    listaTijolos()), { wide: true });
}

// "visto hoje às 14:32", "ontem às 9:10", "12/12 às 20:05"
function vistoEm(ts, tz = 'America/Sao_Paulo') {
  if (!ts) return 'Último acesso: —';
  const dia = d => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(ts);
  const hoje = dia(Date.now()), ontem = dia(Date.now() - 86400000), d = dia(ts);
  const quando = d === hoje ? 'hoje' : d === ontem ? 'ontem' : new Intl.DateTimeFormat('pt-BR', { timeZone: tz, day: '2-digit', month: '2-digit' }).format(ts);
  return `Visto ${quando} às ${hora}`;
}

// Ranking de quem mais ganhou tijolos na semana (domingo a sábado) e no mês
let abaRanking = 'semana';
function rankingTijolos(app) {
  const r = app.state.ranking; if (!r) return '';
  const membro = id => app.state.members.find(m => m.id === id);
  const caixa = h('div', { class: 'ranking' });
  const desenhar = () => {
    const lista = r[abaRanking] || [];
    const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    const periodo = abaRanking === 'semana' ? `Semana que começou ${formatDate(r.inicioSemana)}` : `Mês de ${MESES[Number(r.mesAtual.slice(5)) - 1]}`;
    const medalha = i => ['🥇', '🥈', '🥉'][i] || `${i + 1}º`;
    const linha = (x, i) => {
      const m = membro(x.id); if (!m) return '';
      return h('li', { class: x.id === app.me.id ? 'eu' : '' }, h('span', { class: 'pos' }, medalha(i)), avatarThumb(m.avatar, 2),
        h('span', { class: 'nome' }, m.name, x.id === app.me.id ? h('small', {}, ' (você)') : ''), h('b', {}, `${x.n} 🧱`));
    };
    const meuI = lista.findIndex(x => x.id === app.me.id);
    const passados = abaRanking === 'semana' ? r.semanaPassada : r.mesPassado;
    caixa.replaceChildren(
      h('div', { class: 'ranking-topo' }, h('h3', {}, '🏆 Quem mais ganhou tijolos'),
        h('div', { class: 'tabs' }, [['semana', 'Semana'], ['mes', 'Mês']].map(([id, nome]) =>
          h('button', { class: abaRanking === id ? 'on' : '', onclick: () => { abaRanking = id; desenhar(); } }, nome)))),
      h('p', { class: 'muted small' }, `${periodo}. Em caso de empate, fica na frente quem chegou primeiro.`),
      lista.length ? h('ol', { class: 'ranking-lista' }, lista.slice(0, 10).map(linha), meuI >= 10 ? linha(lista[meuI], meuI) : '')
        : h('p', { class: 'center muted' }, 'Ninguém ganhou tijolos ainda neste período. Reze e seja o primeiro!'),
      passados?.length ? h('p', { class: 'muted small' }, `${abaRanking === 'semana' ? 'Semana passada' : 'Mês passado'}: `,
        ...passados.map((x, i) => `${medalha(i)} ${membro(x.id)?.name || '?'} (${x.n})  `)) : '');
  };
  desenhar();
  return caixa;
}

function linkConvite(codigo) { return `${location.origin}/?convite=${codigo}`; }
function partilhar(texto) {
  navigator.clipboard?.writeText(texto).then(() => toast('📋 Texto copiado! Cole no grupo do WhatsApp.')).catch(() => {});
  window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener');
}
async function partilharResumo(app) {
  const r = app.state.resumoSemana;
  let codigo = '';
  try { codigo = (await app.request({ t: 'perfilGet' }, 'perfil', 5000)).codigo; } catch { }
  const texto = `🙏 *Servos* — resumo da semana\n\n` +
    `📿 ${r.tercos} terços rezados\n📜 ${r.lectios} Lectio Divina\n✏️ ${r.quizzes} quizzes\n⛪ ${r.missas} participações na missa\n🙏 ${r.intencoes} intenções no Livro\n🌸 ${r.fases} de 7 dias com a fase concluída\n🏗️ ${r.obras} obras terminadas no bairro\n` +
    (app.state.sequencia >= 2 ? `🔥 ${app.state.sequencia} dias seguidos!\n` : '') +
    `\nVenha rezar com a gente!${codigo ? ` Entre pelo link: ${linkConvite(codigo)}` : ''}`;
  partilhar(texto);
}

// ------------------------------------------------------------------ Confessionário
// Um momento de preparação: exame de consciência e ato de contrição. O que a pessoa escreve não sai do aparelho.
const EXAME = [
  ['Com Deus', ['Reservei um tempo para rezar, ou deixei a oração para depois?', 'Participei da Missa no domingo?', 'Usei o nome de Deus com respeito?']],
  ['Com o próximo', ['Fui paciente e carinhoso com a minha família?', 'Falei mal de alguém, menti ou guardei mágoa?', 'Ajudei quem precisava, ou fechei os olhos?']],
  ['Comigo mesmo', ['Cuidei do meu corpo, do meu tempo e do que vejo e ouço?', 'Fui honesto nos estudos, no trabalho e no que é dos outros?', 'Deixei o orgulho ou a preguiça mandarem em mim?']],
];
const ATO_DE_CONTRICAO = 'Meu Deus, porque sois infinitamente bom e Vos amo de todo o meu coração, pesa-me de Vos ter ofendido e, com o auxílio da Vossa divina graça, proponho firmemente emendar-me e nunca mais Vos tornar a ofender. Peço e espero o perdão das minhas culpas pela Vossa infinita misericórdia. Amém.';
let confissao = null;
export function openConfissao(app) {
  const botao = h('button', { class: 'primary', onclick: () => { botao.disabled = true; app.send({ t: 'confissao' }); } }, `🙏 Rezei o ato de contrição (+${RECOMPENSAS.confissao} 🧱)`);
  const status = h('p', { class: 'muted small center' });
  confissao = { botao, status };
  const body = h('div', { class: 'confissao' },
    h('p', { class: 'aviso-confissao' }, '✝ Este é um momento de preparação. O sacramento da Confissão é celebrado pessoalmente, com um padre. Faça aqui o seu exame de consciência e, quando puder, procure a confissão na paróquia.'),
    h('h3', {}, 'Exame de consciência'),
    h('p', { class: 'muted small' }, 'Leia com calma, em silêncio, pedindo luz ao Espírito Santo.'),
    ...EXAME.map(([titulo, perguntas]) => h('div', { class: 'exame' }, h('b', {}, titulo), h('ul', {}, perguntas.map(q => h('li', {}, q))))),
    h('textarea', { class: 'anotacao', rows: 3, placeholder: 'Se quiser, escreva aqui só para você. Isto não é enviado nem salvo: some ao fechar.' }),
    h('h3', {}, 'Ato de contrição'),
    h('blockquote', { class: 'oracao' }, ATO_DE_CONTRICAO),
    h('p', { class: 'muted small center' }, '“Se confessarmos os nossos pecados, Ele é fiel e justo para nos perdoar.” (1Jo 1,9)'),
    h('div', { class: 'actions' }, botao),
    status);
  openModal('Confessionário', body, { onClose: () => { confissao = null; } });
  app.send({ t: 'confissaoInfo' });
}
export function onConfissao(app, m) {
  if (!confissao) return;
  if (m.feita) {
    confissao.botao.disabled = true;
    confissao.botao.textContent = '🙏 Você já rezou aqui hoje';
    confissao.status.textContent = m.t === 'confissaoOk' ? `Que a paz de Deus fique com você. +${m.tijolos} 🧱` : 'Volte amanhã. E não se esqueça de procurar a confissão com o padre.';
  }
}

// ------------------------------------------------------------------ Lago da pesca
function albumPeixes(album) {
  return h('div', { class: 'peixes' }, Object.entries(PEIXES).map(([id, p]) => {
    const n = album[id] || 0;
    return h('div', { class: 'peixe' + (n ? ' tem' : '') + (p.raro ? ' raro' : '') },
      h('span', { class: 'peixe-icone', style: n ? `background:${p.cor}` : '' }, n ? p.emoji : '?'),
      h('b', {}, n ? p.nome : '???'), h('small', {}, n ? `× ${n}` : (p.raro ? 'raro' : 'não pescado')));
  }));
}
// Minijogo: lança o anzol, espera a boia afundar (o "!") e puxa na hora certa
let pesca = null;
export function openPesca(app, lotId) {
  app.send({ t: 'atividade', tipo: 'pesca', lotId });
  const cv = h('canvas', { width: 240, height: 110, class: 'pesca-cv' });
  const status = h('p', { class: 'pesca-status' }, 'Lance o anzol e espere a boia afundar.');
  const botao = h('button', { class: 'primary pesca-btn', onclick: () => acaoPesca(app) }, '🎣 Lançar o anzol');
  const info = h('p', { class: 'muted small' });
  const album = h('div', {});
  pesca = { estado: 'parado', cv, status, botao, info, album, restam: null, mes: app.state?.pescaMes || 0, mordeuEm: 0, timer: null, raf: 0 };
  const body = h('div', { class: 'pesca' }, cv, status, botao, info,
    h('details', { class: 'outras' }, h('summary', {}, '📖 Álbum de peixes'), album),
    h('p', { class: 'muted small' }, `“Lançai a rede à direita do barco e achareis.” (Jo 21,6) · ✨ Peixe dourado: +${RECOMPENSAS.peixeDourado} 🧱 · O grupo junto quer chegar a ${RECOMPENSAS.pescaMilagrosa} peixes no mês (a pesca milagrosa): +${RECOMPENSAS.pescaMilagrosaPremio} 🧱 para cada um.`));
  openModal('🎣 Lago da Pesca', body, { onClose: () => { clearTimeout(pesca?.timer); cancelAnimationFrame(pesca?.raf); pesca = null; app.send({ t: 'atividade', tipo: null }); } });
  atualizarInfoPesca();
  app.send({ t: 'pescaInfo' });
  const desenhar = now => { if (!pesca) return; desenharPesca(now); pesca.raf = requestAnimationFrame(desenhar); };
  pesca.raf = requestAnimationFrame(desenhar);
}
function acaoPesca(app) {
  if (!pesca) return;
  if (pesca.estado === 'parado') { pesca.estado = 'lancando'; pesca.botao.disabled = true; app.send({ t: 'pescaLancar' }); return; }
  if (pesca.estado === 'esperando' || pesca.estado === 'mordeu') { clearTimeout(pesca.timer); pesca.estado = 'puxando'; app.send({ t: 'pescaPuxar' }); }
}
function atualizarInfoPesca() {
  if (!pesca) return;
  pesca.info.textContent = `${pesca.restam == null ? '' : `🎣 ${pesca.restam} ${pesca.restam === 1 ? 'lançamento' : 'lançamentos'} hoje · `}🐟 Peixes do grupo neste mês: ${pesca.mes} / ${RECOMPENSAS.pescaMilagrosa}`;
}
export function onPesca(app, m) {
  if (!pesca) return;
  if (m.restam != null) pesca.restam = m.restam;
  if (m.mes != null) pesca.mes = m.mes;
  if (m.album) pesca.album.replaceChildren(albumPeixes(m.album));
  if (m.t === 'pescaLancada') {
    pesca.estado = 'esperando'; pesca.botao.disabled = false; pesca.botao.textContent = '🪝 Puxar!';
    pesca.status.textContent = 'Espere a boia afundar… e puxe na hora!';
    pesca.timer = setTimeout(() => {
      if (!pesca || pesca.estado !== 'esperando') return;
      pesca.estado = 'mordeu'; pesca.mordeuEm = performance.now(); pesca.botao.classList.add('agora');
      pesca.status.textContent = '❗ Mordeu! Puxa!';
      navigator.vibrate?.(120);
      pesca.timer = setTimeout(() => { if (pesca?.estado === 'mordeu') { pesca.estado = 'puxando'; app.send({ t: 'pescaPuxar' }); } }, 1600);
    }, m.espera);
  }
  if (m.t === 'pescaResultado') {
    pesca.estado = 'parado'; pesca.botao.classList.remove('agora'); pesca.botao.disabled = false; pesca.botao.textContent = '🎣 Lançar de novo';
    const p = m.peixe && PEIXES[m.peixe];
    pesca.status.textContent = m.fim ? 'Por hoje chega de pesca. Volte amanhã! 🌅'
      : m.cedo ? '😅 Puxou cedo demais: o peixe se assustou.'
      : m.tarde ? '💨 Demorou: o peixe levou a isca.'
      : p ? `${p.emoji} Você pescou: ${p.nome}!${m.tijolos ? ` +${m.tijolos} 🧱` : ''}` : '';
    pesca.peixe = p ? { cor: p.cor, ate: performance.now() + 1500 } : null;
    if (m.fim || pesca.restam === 0) { pesca.botao.disabled = true; pesca.botao.textContent = 'Volte amanhã'; }
  }
  if (m.t === 'pescaInfo' && pesca.restam === 0) { pesca.botao.disabled = true; pesca.botao.textContent = 'Volte amanhã'; pesca.status.textContent = 'Por hoje chega de pesca. Volte amanhã! 🌅'; }
  atualizarInfoPesca();
}
function desenharPesca(now) {
  const c = pesca.cv.getContext('2d'), W = 240, H = 110;
  const R = (x, y, w, h, cor) => { c.fillStyle = cor; c.fillRect(Math.round(x), Math.round(y), w, h); };
  R(0, 0, W, H, '#5aa9e6');
  for (let i = 0; i < 9; i++) R((i * 47 + now / 40) % (W + 20) - 20, 18 + (i % 4) * 22, 10, 1, '#a9dbf8');
  R(0, 92, W, 18, '#9b6a42'); for (let x = 0; x < W; x += 16) R(x, 92, 1, 18, '#6b432a');  // píer
  const bx = 150, linhaY = 40;
  let by = linhaY + Math.sin(now / 400) * 1.5, afunda = 0;
  if (pesca.estado === 'mordeu') { afunda = 6 + Math.sin(now / 50) * 2; by = linhaY + afunda; }
  c.strokeStyle = '#f5f5f5'; c.lineWidth = 1; c.beginPath(); c.moveTo(40, 4); c.quadraticCurveTo(110, 10, bx + 3, by); c.stroke();
  if (pesca.estado !== 'parado' && pesca.estado !== 'lancando') {
    R(bx, by - 4, 7, 4, '#e74c3c'); R(bx, by, 7, 3, '#ffffff');
    if (afunda) for (let i = 0; i < 3; i++) { const r = ((now / 8 + i * 12) % 36); c.strokeStyle = 'rgba(255,255,255,' + (1 - r / 36) + ')'; c.beginPath(); c.ellipse(bx + 3, linhaY + 2, r, r / 3, 0, 0, 7); c.stroke(); }
    if (pesca.estado === 'mordeu') { c.fillStyle = '#fff'; c.font = 'bold 22px sans-serif'; c.fillText('!', bx + 1, by - 10); }
  }
  if (pesca.peixe && now < pesca.peixe.ate) { // peixe saindo da água
    const k = 1 - (pesca.peixe.ate - now) / 1500, fx = bx - k * 90, fy = linhaY - Math.sin(k * Math.PI) * 32;
    R(fx, fy, 14, 6, pesca.peixe.cor); R(fx + 14, fy - 1, 4, 8, pesca.peixe.cor); R(fx + 2, fy + 1, 2, 2, '#111');
  }
}

// ------------------------------------------------------------------ Mural da Palavra
export function openMural(app, aba = 'hoje') {
  const s = app.state;
  const list = aba === 'hoje' ? (s.mural || []) : (s.muralSemana || []);
  const tabs = h('div', { class: 'tabs' },
    h('button', { class: aba === 'hoje' ? 'on' : '', onclick: () => openMural(app, 'hoje') }, 'Hoje'),
    h('button', { class: aba === 'semana' ? 'on' : '', onclick: () => openMural(app, 'semana') }, 'Palavras da semana'));
  const body = h('div', { class: 'mural' }, tabs,
    h('p', { class: 'muted' }, aba === 'hoje' ? `Palavras que tocaram o coração dos irmãos hoje (${formatDate(s.today)}).` : 'O que Deus falou ao grupo nos últimos 7 dias.'),
    list.length
      ? h('div', { class: 'notes' }, list.map((e, i) => h('div', { class: 'note-card c' + (i % 4) }, h('p', {}, `“${e.palavra}”`), e.ref ? h('small', { class: 'ref' }, e.ref) : '', h('small', {}, '— ' + e.name + (e.data && aba === 'semana' ? ` · ${formatDate(e.data, false)}` : '')))))
      : h('p', { class: 'center muted' }, 'Ninguém compartilhou ainda. Faça a Lectio Divina no ambão da Matriz e seja o primeiro!'));
  openModal('Mural da Palavra', body, { wide: true });
}

// ------------------------------------------------------------------ Sacrário
export function openSacrario() {
  openModal('Diante do Santíssimo', h('div', { class: 'sacrario' },
    h('div', { class: 'big-emoji' }, '✨'),
    h('p', { class: 'guide' }, 'Jesus está aqui. Faça uma pausa, respire, e reze a Comunhão Espiritual:'),
    h('blockquote', {}, 'Meu Jesus, eu creio que estais presente no Santíssimo Sacramento. Amo-vos sobre todas as coisas e desejo receber-vos em minha alma. Já que agora não posso receber-vos sacramentalmente, vinde ao menos espiritualmente ao meu coração. Como se já vos tivesse recebido, eu vos abraço e me uno todo a vós. Não permitais que jamais me separe de vós. Amém.'),
    h('p', { class: 'center muted' }, 'Graças e louvores se deem a todo momento ao Santíssimo e Diviníssimo Sacramento!')));
}

// ------------------------------------------------------------------ Ajuda
export function openHelp() {
  openModal('Como jogar', h('div', { class: 'help' },
    h('h3', {}, '🎮 Andar'),
    h('p', {}, 'Use as setas ou W A S D; aperte duas juntas (ex.: ↑ e →) para andar na diagonal. No celular, toque no lugar para onde quer ir.'),
    h('p', {}, '🪑 Para sentar, chegue perto de um banco, sofá ou cadeira e aperte E (ou toque nele). Qualquer seta faz levantar.'),
    h('h3', {}, '🎙️ Conversar por voz'),
    h('p', {}, 'Dá para conversar com os irmãos pelo microfone! Sentem juntos no mesmo banco, sofá ou mesa, na mesma cabine da roda gigante ou na beira do lago. No Salão Paroquial, basta entrar: todo mundo lá dentro pode conversar. Aí aparece o botão ', h('b', {}, '🎙️ Conversar por voz'), '.'),
    h('p', {}, 'Na primeira vez, o navegador pede para usar o microfone: toque em Permitir. Você pode silenciar ou sair da conversa quando quiser. A voz vai direto entre os aparelhos e nada é gravado.'),
    h('h3', {}, '🙏 Missão de cada dia'),
    h('ul', {},
      h('li', {}, h('b', {}, 'Lectio Divina: '), 'no ambão da Igreja Matriz, com o Evangelho do dia.'),
      h('li', {}, h('b', {}, 'Santo Terço: '), 'diante de Nossa Senhora, no Centro de Pastoral.'),
      h('li', {}, h('b', {}, 'Quiz das leituras: '), 'na lousa do Salão Paroquial (faça depois da Lectio!).')),
    h('p', {}, 'Cada dia é uma fase. A fase passa quando uma parte do grupo cumpre as missões: no começo 60%, e a porcentagem sobe conforme o grupo avança (até 90%). Se todos rezarem, é dia perfeito e o bônus dobra. Quem tira um dia de descanso (2 por mês) ou some por 48h não conta.'),
    h('h3', {}, '🧱 Tijolos: sozinho se ganha pouco, em comunidade se ganha muito'),
    h('p', { class: 'muted small' }, 'Toque no contador de tijolos (no painel das missões) para ver esta lista a qualquer hora.'),
    listaTijolos(),
    h('h3', {}, '🏗️ Construir a cidade'),
    h('p', {}, `No Bairro da Paróquia, escolha um lote e comece uma obra. A sua casa: você paga no máximo metade, o resto vem dos irmãos. Obras comunitárias com ${MUTIRAO_MIN}+ pessoas viram mutirão (cada tijolo vale 2). Quando as ruas de cima estiverem quase cheias, a cidade cresce para o sul.`),
    h('h3', {}, '⛪ Missa e tempos litúrgicos'),
    h('p', {}, 'Das 6h às 22h, a cada 2 horas, tem missa na Igreja Matriz. A cidade acompanha o ano litúrgico: coroa do Advento, presépio e Novena de Natal (15 a 23/12), Natal, Reis Magos, Via Sacra nas sextas da Quaresma, Páscoa, Mês de Maria… e anoitece às 18h.'),
    h('h3', {}, '👤 Meu caminho'),
    h('p', {}, 'Títulos (Peregrino → Discípulo → Servo → Missionário → Apóstolo), medalhas, o Álbum com a festa ou o santo de cada dia que você rezou, a loja de acessórios e o seu código de convite.'),
    ...(podeOferecer() ? [h('h3', {}, '📲 Jogo no celular'),
      h('p', {}, 'Coloque o Servos na tela inicial e abra com um toque, como um aplicativo. ',
        h('button', { class: 'primary', onclick: () => { closeModal(); abrirInstalar(); } }, '📲 Instalar no celular'))] : []),
    h('h3', {}, '⌨️ Atalhos'),
    h('p', {}, h('kbd', {}, 'E'), ' ou ', h('kbd', {}, 'Espaço'), ' interagir/sentar · ', h('kbd', {}, 'Enter'), ' chat · ', h('kbd', {}, 'Esc'), ' fechar janelas')));
}

// ------------------------------------------------------------------ Comunhão espiritual (durante a missa do jogo)
export function openComunhao() {
  openModal('Comunhão espiritual', h('div', { class: 'sacrario' },
    h('div', { class: 'big-emoji' }, '🕊️'),
    h('p', { class: 'palavra-show' }, '“O Corpo de Cristo.” — Amém.'),
    h('p', { class: 'guide' }, 'Na missa do jogo fazemos a comunhão espiritual. Feche os olhos por um instante e reze:'),
    h('blockquote', {}, 'Meu Jesus, eu creio que estais presente no Santíssimo Sacramento. Amo-vos sobre todas as coisas e desejo receber-vos em minha alma. Já que agora não posso receber-vos sacramentalmente, vinde ao menos espiritualmente ao meu coração. Como se já vos tivesse recebido, eu vos abraço e me uno todo a vós. Não permitais que jamais me separe de vós. Amém.'),
    h('p', { class: 'center muted small' }, 'A comunhão sacramental é na Santa Missa da sua paróquia. Que esta oração aumente o desejo de recebê-lo!'),
    h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: closeModal }, 'Amém'))));
}

export function openAvatar(app) {
  const ed = avatarEditor(app.me.avatar);
  openModal('Meu personagem', h('div', {}, ed.el,
    h('div', { class: 'actions' },
      h('button', { onclick: closeModal }, 'Cancelar'),
      h('button', { class: 'primary', onclick: () => { app.send({ t: 'avatar', avatar: ed.value }); closeModal(); } }, 'Salvar'))));
}

// ------------------------------------------------------------------ Quiz
export async function openQuiz(app) {
  const s = app.state;
  const me = s.members.find(m => m.id === app.me.id) || {};
  const body = h('div', { class: 'quiz' }, h('p', { class: 'muted center' }, 'Preparando as perguntas de hoje… (na primeira vez do dia pode levar alguns segundos)'));
  openModal('Quiz das leituras', body, { wide: true });

  let data;
  try { data = await app.request({ t: 'quizGet' }, 'quiz'); } catch { data = { erro: 'O servidor demorou para responder. Tente de novo.' }; }
  if (!body.isConnected) return;
  if (data.erro) { body.replaceChildren(h('p', { class: 'center' }, data.erro)); return; }

  const perguntas = data.perguntas;
  const respostas = [];
  let i = 0;
  // as leituras do dia ficam à mão durante o quiz (para quem rezou outra passagem na Lectio, ou quer conferir)
  let leiturasEl = '';
  try {
    const lit = await loadLiturgia(s.today);
    const L = lit?.leituras || {};
    const html = [...(L.primeiraLeitura || []).map(l => leituraHtml(l)), ...(L.salmo || []).map(l => leituraHtml(l, 'salmo')),
      ...(L.segundaLeitura || []).map(l => leituraHtml(l)), ...(L.evangelho || []).map(l => leituraHtml(l))].join('');
    if (html) leiturasEl = h('details', { class: 'outras leituras-quiz' }, h('summary', {}, '📖 Ler as leituras do dia'), h('div', { html }));
  } catch { /* sem liturgia: o quiz segue sem o botão */ }
  if (!body.isConnected) return;

  const mostrarResultado = (res, ganhos) => {
    body.replaceChildren(
      h('div', { class: 'done-msg' },
        h('div', { class: 'big-emoji' }, res.acertos === res.total ? '🏆' : res.acertos >= 3 ? '🌟' : '📖'),
        h('h3', {}, `Você acertou ${res.acertos} de ${res.total}`),
        ganhos != null ? h('p', {}, ganhos ? `+${ganhos} 🧱 por acertar ${data.minAcertos || 4} ou mais!` : `Com ${data.minAcertos || 4} acertos você ganharia um tijolo. Amanhã tem mais!`) : h('p', { class: 'muted' }, 'Você já fez o quiz de hoje. Veja as respostas:')),
      h('ol', { class: 'quiz-review' }, perguntas.map((p, k) => {
        const it = res.itens[k];
        const ok = it.correta === it.escolhida;
        return h('li', { class: ok ? 'ok' : 'erro' },
          h('p', { class: 'q' }, p.pergunta), p.citacao ? h('p', { class: 'citacao' }, p.citacao) : '',
          h('p', {}, ok ? '✔ ' : '✘ ', h('b', {}, p.opcoes[it.correta]), !ok && it.escolhida >= 0 ? h('span', { class: 'muted' }, ` (você marcou: ${p.opcoes[it.escolhida]})`) : ''),
          h('p', { class: 'muted small' }, it.explicacao));
      })),
      h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: closeModal }, 'Voltar ao jogo')));
  };

  if (data.resultado) return mostrarResultado(data.resultado, null);

  const render = () => {
    const p = perguntas[i];
    body.replaceChildren(
      h('div', { class: 'quiz-top' }, h('span', {}, `Pergunta ${i + 1} de ${perguntas.length}`),
        h('div', { class: 'quiz-dots' }, perguntas.map((_, k) => h('i', { class: k < i ? 'past' : k === i ? 'cur' : '' })))),
      !me.lectio && i === 0 ? h('p', { class: 'note' }, '💡 Dica: faça a Lectio Divina antes, no ambão da Matriz, ou leia as leituras logo abaixo. Fica bem mais fácil!') : '',
      leiturasEl,
      h('h3', { class: 'quiz-q' }, p.pergunta),
      p.citacao ? h('p', { class: 'citacao' }, p.citacao) : '',
      h('div', { class: 'quiz-opts' }, p.opcoes.map((o, k) => h('button', {
        class: 'opt', onclick: async () => {
          respostas[i] = k;
          if (i < perguntas.length - 1) { i++; render(); return; }
          body.replaceChildren(h('p', { class: 'muted center' }, 'Corrigindo…'));
          try {
            const r = await app.request({ t: 'quizSubmit', answers: respostas }, 'quizResult');
            mostrarResultado(r, r.repetido ? null : r.ganhos);
          } catch { body.replaceChildren(h('p', { class: 'center' }, 'Não consegui enviar. Tente de novo.')); }
        },
      }, h('b', {}, 'ABCD'[k]), o))),
      i > 0 ? h('div', { class: 'actions' }, h('button', { onclick: () => { i--; render(); } }, '← Voltar')) : '');
  };
  render();
}

// ------------------------------------------------------------------ Lotes e obras
// ------------------------------------------------------------------ Lotes e obras
export function openLote(app, lotId) {
  const s = app.state;
  const lot = lotById(lotId);
  if (!lot) return;
  const me = s.members.find(m => m.id === app.me.id) || {};
  const bricks = me.bricks || 0;
  const b = s.buildings?.[lotId];
  const fases = s.completedCount;
  const ativos = app.visaoCidade ? 99 : s.members.filter(m => m.active).length; // modo de teste: sem trava de membros
  const lib = lotLiberado(lot, fases, s.buildings);
  let titulo, body;

  if (!b && !lib.ok) {
    titulo = 'Terreno bloqueado';
    body = h('div', { class: 'center' }, h('div', { class: 'big-emoji' }, '🔒'), h('p', {}, lib.motivo),
      h('p', { class: 'muted' }, 'Cada dia que todos rezam e cada obra terminada fazem a cidade crescer.'));
  } else if (!b) {
    titulo = 'Terreno livre';
    const temCasa = Object.values(s.buildings || {}).some(x => x.type === 'casa' && x.ownerId === app.me.id);
    const obrasMinhas = Object.values(s.buildings || {}).filter(x => !x.done && x.startedBy === app.me.id).length;
    body = h('div', {},
      h('p', {}, 'O que vamos construir aqui? Escolher é de graça: depois você e os irmãos doam tijolos até a obra ficar pronta.'),
      obrasMinhas >= MAX_OBRAS_POR_PESSOA ? h('p', { class: 'note' }, `Você já tem ${obrasMinhas} obras em andamento. Termine uma antes de começar outra.`) : '',
      h('div', { class: 'catalog' }, Object.entries(BUILDINGS).map(([type, d]) => {
        const motivo = fases < d.fases ? `🔒 ${d.fases} fases`
          : ativos < (d.membros || 1) ? `🔒 ${d.membros} membros ativos`
          : d.pessoal && temCasa ? 'Você já tem casa' : '';
        const disabled = !!motivo || obrasMinhas >= MAX_OBRAS_POR_PESSOA;
        return h('button', {
          class: 'build-card' + (disabled ? ' off' : ''), disabled,
          onclick: ev => confirmar(ev, `Começar ${d.nome} (${d.custo} 🧱)?`, () => app.send({ t: 'build', lotId, type })),
        }, h('span', { class: 'e' }, d.emoji), h('b', {}, d.nome), h('small', {}, motivo || `${d.custo} 🧱`), h('span', { class: 'd' }, d.desc));
      })),
      ativos < 10 ? h('p', { class: 'muted small' }, `✉️ Algumas construções precisam de mais membros no grupo. Convide pessoas pelo seu código em 👤 Meu caminho.`) : '');
  } else {
    const d = BUILDINGS[b.type];
    const nome = d.pessoal ? `Casa de ${b.ownerName}` : d.nome;
    titulo = `${d.emoji} ${nome}`;
    const ajudantes = Object.values(b.contributors || {}).sort((x, y) => y.amount - x.amount);
    const lista = ajudantes.length
      ? h('ul', { class: 'helpers' }, ajudantes.map(x => h('li', {}, h('span', {}, x.name), h('b', {}, `${x.amount} 🧱`))))
      : h('p', { class: 'muted' }, 'Ninguém doou tijolos ainda.');
    if (b.done) {
      const minha = b.ownerId === app.me.id;
      const loja = minha ? h('div', {}, h('h3', {}, d.pessoal ? '🎨 Decorar a casa' : `🎨 Decorar: ${d.nome}`),
        h('div', { class: 'catalog' }, Object.entries(DECORACOES).map(([item, it]) => {
          const tem = (b.decor || []).includes(item);
          return h('button', { class: 'build-card' + (tem ? ' off' : ''), disabled: tem || bricks < it.custo,
            onclick: ev => confirmar(ev, `Comprar ${it.nome} por ${it.custo} 🧱?`, () => app.send({ t: 'comprar', tipo: 'decoracao', item, lotId })) },
          h('span', { class: 'e' }, { cerca: '🏡', flores: '🌼', luzes: '💡', arvore: '🌳' }[item]), h('b', {}, it.nome), h('small', {}, tem ? '✔ Já tem' : `${it.custo} 🧱`));
        }))) : '';
      // pintura da casa: o dono escolhe telhado e parede, vê a prévia e paga em tijolos
      const pintura = minha && b.type === 'casa' && VISUAL_NOVO ? (() => {
        // a escolha sobrevive quando o painel é redesenhado (ele se refaz a cada atualização do jogo)
        const sel = (escolhaPintura[lotId] ||= { telhado: b.cor?.telhado || 'vermelho', parede: b.cor?.parede || 'creme' });
        const previa = h('canvas', { width: 192, height: 160, class: 'previa-casa' });
        const desenhar = () => { const g = previa.getContext('2d'); g.clearRect(0, 0, 192, 160); const cv = casaPintada(sel); if (cv) g.drawImage(cv, 0, 0); };
        // confirmação no próprio botão (a janelinha do navegador nem sempre aparece): o 1º toque pergunta, o 2º pinta
        let confirmando = false;
        const rotulo = () => (confirmando ? `Confirmar: pintar por ${CORES_CASA.custo} 🧱?` : `Pintar por ${CORES_CASA.custo} 🧱`);
        const botao = h('button', { class: 'primary', onclick: () => {
          if (!confirmando) { confirmando = true; botao.textContent = rotulo(); botao.classList.add('confirmar'); return; }
          confirmando = false; botao.textContent = 'Pintando…'; botao.disabled = true;
          app.send({ t: 'comprar', tipo: 'pintura', lotId, ...sel });
        } }, rotulo());
        const atualizar = () => {
          confirmando = false; botao.textContent = rotulo(); botao.classList.remove('confirmar');
          botao.disabled = (b.cor?.telhado === sel.telhado && b.cor?.parede === sel.parede) || bricks < CORES_CASA.custo;
          if (bricks < CORES_CASA.custo) botao.textContent = `Faltam ${CORES_CASA.custo - bricks} 🧱 para pintar`;
        };
        const linha = (tipo, cores) => h('div', { class: 'cores-casa' }, Object.entries(cores).map(([k, [nome, cor]]) => h('button', {
          class: 'cor-casa' + (sel[tipo] === k ? ' on' : ''), title: nome, 'aria-label': nome, style: `background:${cor}`,
          onclick: ev => { sel[tipo] = k; ev.currentTarget.parentNode.querySelectorAll('.cor-casa').forEach(x => x.classList.toggle('on', x === ev.currentTarget)); desenhar(); atualizar(); },
        })));
        setTimeout(desenhar); atualizar();
        return h('div', { class: 'pintar-casa' }, h('h3', {}, '🖌️ Pintar a casa'), previa,
          h('p', { class: 'muted small' }, 'Telhado'), linha('telhado', CORES_CASA.telhados),
          h('p', { class: 'muted small' }, 'Parede'), linha('parede', CORES_CASA.paredes), botao);
      })() : '';
      // mobília da casa: o dono compra; os irmãos podem dar de presente
      const moveis = b.type === 'casa' ? h('div', {}, h('h3', {}, '🛋️ Mobília'),
        h('p', { class: 'muted small' }, minha ? 'A casa começa vazia. Compre os móveis com tijolos; eles aparecem no lugar certo lá dentro.' : `Quer ajudar? Dê um móvel de presente para a casa de ${b.ownerName}.`),
        h('div', { class: 'catalog' }, Object.entries(MOVEIS_CASA).map(([item, it]) => {
          const tem = (b.moveis || []).includes(item);
          return h('button', { class: 'build-card' + (tem ? ' off' : ''), disabled: tem || bricks < it.custo,
            onclick: ev => confirmar(ev, minha ? `Comprar ${it.nome} por ${it.custo} 🧱?` : `Dar ${it.nome} de presente (${it.custo} 🧱)?`, () => app.send({ t: 'comprar', tipo: 'movel', item, lotId })) },
          h('span', { class: 'e' }, it.emoji), h('b', {}, it.nome), h('small', {}, tem ? '✔ Já tem' : minha ? `${it.custo} 🧱` : `🎁 ${it.custo} 🧱`));
        }))) : '';
      body = h('div', {}, h('p', { class: 'muted' }, d.desc),
        h('p', {}, `Ficou pronta em ${new Date(b.completedAt).toLocaleDateString('pt-BR')}. Obra iniciada por ${b.startedByName}.`),
        pintura, moveis, h('h3', {}, 'Quem construiu'), lista, loja);
    } else {
      const falta = b.cost - b.progress;
      const pct = Math.round((b.progress / b.cost) * 100);
      const souDono = d.pessoal && b.ownerId === app.me.id;
      const jaPaguei = b.contributors?.[app.me.id]?.amount || 0;
      const limiteDono = souDono && !app.visaoCidade ? Math.max(0, Math.floor(b.cost * DONO_PAGA_MAX) - jaPaguei) : Infinity;
      const pessoas = new Set([...Object.keys(b.contributors || {}), app.me.id]).size;
      const mutirao = !d.pessoal && pessoas >= MUTIRAO_MIN;
      const max = Math.min(bricks, limiteDono, mutirao ? Math.ceil(falta / 2) : falta);
      const doar = n => app.send({ t: 'contribute', lotId, amount: n });
      // escolher quantos tijolos: campo com − e +, atalhos e o botão que mostra o total
      const escolha = (() => {
        if (max <= 0) return null;
        const verbo = n => (souDono ? `Colocar ${n} ${n === 1 ? 'tijolo' : 'tijolos'}` : `Doar ${n} ${n === 1 ? 'tijolo' : 'tijolos'}`);
        const inp = h('input', { type: 'number', min: 1, max, step: 1, value: Math.min(10, max), inputmode: 'numeric', class: 'qtd-tijolos', 'aria-label': 'Quantidade de tijolos' });
        const erro = h('p', { class: 'erro-campo' });
        const extra = h('p', { class: 'muted small' });
        const enviar = h('button', { class: 'primary' });
        const valor = () => Number(inp.value);
        const valido = () => Number.isInteger(valor()) && valor() >= 1 && valor() <= max;
        const atualizar = () => {
          erro.textContent = '';
          enviar.textContent = valido() ? verbo(valor()) : (souDono ? 'Colocar tijolos' : 'Doar tijolos');
          extra.textContent = mutirao && valido() ? `🤝 No mutirão, ${valor()} ${valor() === 1 ? 'tijolo vale' : 'tijolos valem'} ${valor() * 2} na obra.` : '';
        };
        const definir = n => { inp.value = Math.max(1, Math.min(max, n)); atualizar(); };
        inp.oninput = atualizar;
        inp.onkeydown = e => { if (e.key === 'Enter') enviar.click(); };
        enviar.onclick = () => {
          if (!valido()) { erro.textContent = `Escolha um número de 1 a ${max}.`; inp.focus(); return; }
          enviar.disabled = true; doar(valor());
        };
        atualizar();
        const atalhos = [5, 10, 25].filter(n => n < max);
        return h('div', { class: 'escolha-tijolos' },
          h('div', { class: 'qtd-linha' },
            h('button', { class: 'mini', 'aria-label': 'Menos um', onclick: () => definir((valor() || 1) - 1) }, '−'), inp,
            h('button', { class: 'mini', 'aria-label': 'Mais um', onclick: () => definir((valor() || 0) + 1) }, '+'),
            ...atalhos.map(n => h('button', { class: 'mini', onclick: () => definir(n) }, String(n))),
            h('button', { class: 'mini', onclick: () => definir(max) }, `Tudo (${max})`)),
          erro, extra, h('div', { class: 'actions left' }, enviar));
      })();
      body = h('div', {},
        h('p', { class: 'muted' }, d.desc),
        h('div', { class: 'obra-bar' }, h('div', { style: `width:${pct}%` }), h('span', {}, `${b.progress} / ${b.cost} 🧱`)),
        h('p', {}, `Obra iniciada por ${b.startedByName}. Faltam ${falta} tijolos.`),
        souDono && !app.visaoCidade ? h('p', { class: 'note' }, `🏠 Você pode pagar até ${Math.floor(b.cost * DONO_PAGA_MAX)} tijolos da sua casa (já pagou ${jaPaguei}). O resto vem da ajuda dos irmãos: peça ajuda no chat!`) : '',
        !d.pessoal ? h('p', { class: mutirao ? 'note ok' : 'muted small' }, mutirao ? '🤝 Mutirão ativo: cada tijolo que você doar vale 2!' : `🤝 Quando ${MUTIRAO_MIN} pessoas diferentes doarem, vira mutirão: cada tijolo passa a valer 2.`) : '',
        h('p', { class: 'small' }, `Você tem ${bricks} 🧱.`),
        max > 0
          // na própria casa, o dono "coloca" tijolos; na obra dos outros, "doa"
          ? escolha
          : h('p', { class: 'note' }, bricks <= 0 ? 'Você está sem tijolos. ' : 'Você já fez a sua parte nesta casa. Agora é a vez dos irmãos! ', h('button', { class: 'link', onclick: () => openTijolos(app) }, 'Como ganhar tijolos')),
        h('h3', {}, 'Quem está ajudando'), lista,
        (b.startedBy === app.me.id || me.isAdmin)
          ? h('p', { class: 'center' }, h('button', { class: 'link', onclick: ev => confirmar(ev, 'Cancelar esta obra? Os tijolos voltam para quem doou.', () => app.send({ t: 'cancelBuild', lotId })) }, 'Cancelar obra'))
          : '');
    }
  }
  // redesenhado com o mesmo lote aberto (atualização do jogo): continua na mesma altura da rolagem
  const antes = $('#modal .panel')?.dataset.lot === lotId ? $('#modal .panel-body')?.scrollTop : 0;
  const panel = openModal(titulo, body, { wide: !b && lib.ok || (b?.done && (b.ownerId === app.me.id || b.type === 'casa')) });
  panel.dataset.lot = lotId;
  if (antes) panel.querySelector('.panel-body').scrollTop = antes;
}

// ------------------------------------------------------------------ Livro de Intenções
export async function openIntencoes(app, data) {
  if (!data) {
    openModal('Livro de Intenções', h('p', { class: 'muted center' }, 'Abrindo o livro…'), { wide: true });
    $('#modal .panel').dataset.painel = 'intencoes';
    try { data = await app.request({ t: 'intencoesGet' }, 'intencoes', 8000); } catch { return; }
    if ($('#modal .panel')?.dataset.painel !== 'intencoes') return;
  }
  const texto = h('textarea', { rows: 2, maxlength: 220, placeholder: 'Pela saúde de…, pelo meu trabalho, pela minha família…' });
  const anon = h('input', { type: 'checkbox' });
  const lista = data.lista.length ? data.lista.map(i => h('div', { class: 'intencao' + (i.minha ? ' minha' : '') },
    h('p', {}, i.texto),
    h('small', { class: 'muted' }, `${i.quem} · ${formatDate(i.date, false)} · 🙏 ${i.rezaram} ${i.rezaram === 1 ? 'pessoa rezou' : 'pessoas rezaram'}`),
    i.minha ? (i.nomes?.length ? h('small', { class: 'ok' }, ` · ${i.nomes.join(', ')}`) : '')
      : h('button', { class: 'mini', disabled: i.euRezei, onclick: () => app.send({ t: 'rezarIntencao', id: i.id }) }, i.euRezei ? '✔ Rezei' : '🙏 Rezei por esta intenção')))
    : [h('p', { class: 'center muted' }, 'O livro ainda está em branco. Deixe a primeira intenção!')];
  const body = h('div', { class: 'intencoes' },
    h('p', { class: 'guide' }, '“Rezai uns pelos outros.” (Tg 5,16) Deixe aqui o seu pedido de oração e reze pelos pedidos dos irmãos.'),
    h('div', { class: 'nova-intencao' }, texto,
      h('div', { class: 'actions left' }, h('label', { class: 'check' }, anon, 'Não mostrar meu nome'),
        h('button', { class: 'primary', onclick: () => app.send({ t: 'intencao', texto: texto.value, anon: anon.checked }) }, 'Deixar minha intenção'))),
    h('p', { class: 'muted small' }, `Rezar por uma intenção de um irmão: +${data.premio} 🧱 (até ${data.limite} por dia; hoje: ${data.rezasHoje}). Quem pediu fica sabendo que você rezou.`),
    h('div', { class: 'lista-intencoes' }, lista));
  const panel = openModal('Livro de Intenções', body, { wide: true });
  panel.dataset.painel = 'intencoes';
}

// ------------------------------------------------------------------ Presépio: Novena e Natal
export function openPresepio(app) {
  const s = app.state, tl = tempoLiturgico(s.today), pr = s.presepio;
  const me = s.members.find(m => m.id === app.me.id) || {};
  if (tl.novena) {
    const n = NOVENA[tl.novena - 1];
    const amem = h('button', { class: 'primary', disabled: true }, 'Amém (30)');
    let falta = 30;
    const timer = setInterval(() => { falta--; if (falta <= 0) { clearInterval(timer); amem.disabled = !!me.novena; amem.textContent = me.novena ? '✔ Rezada hoje' : 'Amém 🙏'; } else amem.textContent = `Amém (${falta})`; }, 1000);
    amem.onclick = () => { app.send({ t: 'novena' }); closeModal(); };
    openModal(`Novena de Natal · ${tl.novena}º dia`, h('div', { class: 'sacrario' },
      h('div', { class: 'big-emoji' }, '⭐'),
      h('h3', { class: 'center' }, n.titulo), h('p', { class: 'center muted' }, n.ref),
      h('blockquote', {}, n.texto),
      h('p', { class: 'guide' }, 'Reze com calma:'),
      h('blockquote', {}, ORACAO_NOVENA),
      h('p', { class: 'muted small center' }, `${pr?.hoje ? `Hoje ${pr.hoje} ${pr.hoje === 1 ? 'irmão já rezou' : 'irmãos já rezaram'} a novena. ` : ''}Rezar a novena: +${RECOMPENSAS.novena} 🧱.`),
      h('div', { class: 'actions' }, me.novena ? h('p', { class: 'ok' }, '✔ Você já rezou a novena hoje.') : amem)), { onClose: () => clearInterval(timer) });
    return;
  }
  if (pr?.antesDaNovena) { // Advento, antes da novena: o estábulo espera
    openModal('Presépio', h('div', { class: 'sacrario' },
      h('div', { class: 'big-emoji' }, '🕯️'),
      h('h3', { class: 'center' }, 'O presépio espera o Menino Jesus'),
      h('blockquote', {}, '“Preparai o caminho do Senhor, endireitai suas veredas.” (Mc 1,3)'),
      h('p', { class: 'center' }, `De ${NOVENA_INICIO} a 23 de dezembro rezamos aqui, diante do presépio, a Novena de Natal. Cada dia de novena vale +${RECOMPENSAS.novena} 🧱.`),
      h('p', { class: 'guide center' }, 'Faça um momento de silêncio e prepare o seu coração para o Natal.'),
      h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: closeModal }, 'Amém'))));
    return;
  }
  openModal('Presépio', h('div', { class: 'sacrario' },
    h('div', { class: 'big-emoji' }, pr?.reis ? '👑⭐👶' : '⭐👶'),
    h('h3', { class: 'center' }, pr?.reis ? 'Os Reis Magos vieram adorar o Menino' : 'Feliz e santo Natal!'),
    h('blockquote', {}, pr?.reis
      ? '“Entrando na casa, viram o menino com Maria, sua mãe. Ajoelharam-se diante dele e o adoraram. Depois abriram seus cofres e lhe ofereceram presentes: ouro, incenso e mirra.” (Mt 2,11)'
      : '“Hoje, na cidade de Davi, nasceu para vós um Salvador, que é o Cristo Senhor.” (Lc 2,11)'),
    h('p', { class: 'guide center' }, 'Faça um momento de silêncio diante do presépio e agradeça a Deus pelo dom de Jesus.'),
    h('div', { class: 'actions' }, h('button', { class: 'primary', onclick: closeModal }, 'Amém'))));
}

// ------------------------------------------------------------------ Via Sacra
export function openViaSacra(app) {
  const s = app.state, tl = tempoLiturgico(s.today);
  const me = s.members.find(m => m.id === app.me.id) || {};
  if (!tl.viaSacra) {
    openModal('Via Sacra', h('div', { class: 'sacrario' }, h('div', { class: 'big-emoji' }, '✝️'),
      h('p', { class: 'center' }, 'A Via Sacra é rezada aqui nas sextas-feiras da Quaresma e na Sexta-feira Santa.'),
      h('p', { class: 'center muted' }, `Nesses dias, rezar as 14 estações vale +${RECOMPENSAS.viaSacra} 🧱.`)));
    return;
  }
  let i = 0, minT = null;
  const titulo = h('h3', { class: 'terco-title' }), med = h('p', { class: 'terco-text' }), prog = h('div', { class: 'terco-prog' });
  const back = h('button', {}, '◀'), next = h('button', { class: 'primary' }, 'Próxima estação ▶');
  const render = () => {
    titulo.textContent = `${i + 1}ª estação: ${ESTACOES[i]}`;
    med.textContent = ORACAO_ESTACAO + '\n\n' + MEDITACAO_ESTACAO[i] + '\n\nPai Nosso… Ave Maria… Glória…';
    prog.textContent = `${i + 1} / 14`; back.disabled = i === 0;
    next.textContent = i === 13 ? 'Concluir a Via Sacra ✝️' : 'Próxima estação ▶';
    next.disabled = true; clearTimeout(minT); minT = setTimeout(() => { next.disabled = false; }, 5000);
  };
  back.onclick = () => { if (i > 0) { i--; render(); } };
  next.onclick = () => { if (i < 13) { i++; render(); } else { app.send({ t: 'viaSacra' }); closeModal(); } };
  openModal('Via Sacra', h('div', { class: 'terco' },
    me.viaSacra ? h('p', { class: 'note ok' }, '✔ Você já rezou a Via Sacra hoje.') : '',
    titulo, h('div', { class: 'terco-scroll' }, med), h('div', { class: 'actions' }, back, prog, next)), { wide: true, onClose: () => clearTimeout(minT) });
  render();
}

// ------------------------------------------------------------------ Meu caminho (perfil)
let abaPerfil = 'caminho';
export async function openPerfil(app, data) {
  if (typeof data === 'string') { abaPerfil = data; data = null; }
  if (!data) {
    openModal('Meu caminho', h('p', { class: 'muted center' }, 'Carregando…'), { wide: true });
    $('#modal .panel').dataset.painel = 'perfil';
    try { data = await app.request({ t: 'perfilGet' }, 'perfil', 8000); } catch { return; }
    if ($('#modal .panel')?.dataset.painel !== 'perfil') return;
  }
  const st = data.stats, t = data.titulo;
  const abas = [['caminho', '🧭 Caminho'], ['album', '📔 Álbum'], ['convidar', '✉️ Convidar'], ['loja', '🛍️ Loja'], ['ajustes', '⚙️ Ajustes']];
  const tabs = h('div', { class: 'tabs abas' }, abas.map(([id, nome]) => h('button', { class: abaPerfil === id ? 'on' : '', onclick: () => { abaPerfil = id; openPerfil(app, data); } }, nome)));
  let conteudo;
  if (abaPerfil === 'caminho') {
    const prox = t.proximo;
    const pct = prox ? Math.round(((data.totalDias - t.dias) / (prox.dias - t.dias)) * 100) : 100;
    conteudo = h('div', {},
      h('div', { class: 'titulo-box' }, h('span', { class: 'big-emoji' }, t.emoji), h('div', {}, h('h3', {}, t.nome), h('p', { class: 'muted' }, `${data.totalDias} ${data.totalDias === 1 ? 'dia' : 'dias'} com as missões cumpridas · 🔥 ${st.sequencia} ${st.sequencia === 1 ? 'dia seguido' : 'dias seguidos'}`))),
      prox ? h('div', {}, h('div', { class: 'obra-bar' }, h('div', { style: `width:${pct}%` }), h('span', {}, `Próximo: ${prox.emoji} ${prox.nome} (${data.totalDias}/${prox.dias})`))) : h('p', { class: 'ok' }, 'Você chegou ao último título. Continue firme!'),
      h('p', { class: 'muted small' }, TITULOS.map(x => `${x.emoji} ${x.nome} (${x.dias})`).join(' → ')),
      h('h3', {}, `Medalhas (${data.medalhas.length} de ${MEDALHAS.length})`),
      h('div', { class: 'medalhas' }, MEDALHAS.map(m => h('div', { class: 'medalha' + (data.medalhas.includes(m.id) ? ' ganha' : '') },
        h('span', {}, m.emoji), h('b', {}, m.nome), h('small', {}, m.desc)))),
      h('p', { class: 'muted small' }, `📜 ${st.lectios} Lectio · 📿 ${st.tercos} terços · ⛪ ${st.missas} missas · 🙏 ${st.intencoes} intenções · 🧱 ${st.doados} tijolos doados em ${st.obras} obras`),
      h('h3', {}, '🎣 Álbum de peixes'),
      albumPeixes(data.peixes || {}));
  } else if (abaPerfil === 'album') {
    const COR = { branco: '#f5f2ea', verde: '#3fae5a', roxo: '#7d3fb5', vermelho: '#c0392b', rosa: '#e79ab8' };
    conteudo = h('div', {},
      h('p', { class: 'muted' }, 'Cada dia em que você cumpre as missões ganha uma figurinha com a festa, o santo ou o dia litúrgico, e o Evangelho que você rezou.'),
      data.album.length ? h('div', { class: 'album' }, data.album.map(a => h('div', { class: 'figurinha', style: `border-color:${COR[String(a.cor || '').toLowerCase()] || '#d4a537'}` },
        h('small', {}, formatDate(a.data)), h('b', {}, a.titulo), a.ref ? h('small', { class: 'muted' }, `📖 ${a.ref}`) : '')))
        : h('p', { class: 'center muted' }, 'Seu álbum ainda está vazio. Cumpra as missões de hoje para ganhar a primeira figurinha!'));
  } else if (abaPerfil === 'convidar') {
    const link = linkConvite(data.codigo);
    const msg = `🙏 Vem rezar comigo no *Servos*! Todo dia a gente faz a Lectio Divina, reza o Terço e constrói juntos uma cidade. Entre pelo link: ${link} (meu código: ${data.codigo})`;
    conteudo = h('div', { class: 'center' },
      h('p', {}, 'Seu código de convite:'), h('div', { class: 'codigo' }, data.codigo),
      h('p', { class: 'muted small' }, link),
      h('div', { class: 'actions', style: 'justify-content:center' },
        h('button', { onclick: () => navigator.clipboard?.writeText(link).then(() => toast('📋 Link copiado!')) }, '📋 Copiar link'),
        h('button', { class: 'primary', onclick: () => partilhar(msg) }, '💬 Enviar pelo WhatsApp')),
      h('p', {}, `Quando quem você convidou completar ${RECOMPENSAS.conviteDias} dias de missão, vocês dois ganham +${RECOMPENSAS.convite} 🧱.`),
      data.convidados.length ? h('ul', { class: 'helpers', style: 'text-align:left' }, data.convidados.map(c => h('li', {}, h('span', {}, c.name), h('b', {}, c.ok ? '✔ fiel!' : `${c.dias}/${RECOMPENSAS.conviteDias} dias`)))) : h('p', { class: 'muted' }, 'Você ainda não convidou ninguém.'));
  } else if (abaPerfil === 'loja') {
    conteudo = h('div', {},
      h('p', {}, `Você tem ${data.bricks} 🧱. Acessórios para o seu personagem:`),
      h('div', { class: 'catalog' }, Object.entries(ACESSORIOS).map(([item, it]) => {
        const tem = data.itens.includes(item), usando = data.acc === item;
        return h('div', { class: 'build-card' },
          h('span', { class: 'e' }, { terco: '📿', bone: '🧢', veu: '🧕', chapeu: '👒', coroa: '🌸' }[item]), h('b', {}, it.nome),
          h('small', {}, tem ? (usando ? 'Usando' : 'Comprado') : `${it.custo} 🧱`),
          h('span', { class: 'd' }, tem
            ? h('button', { class: 'mini', onclick: () => app.send({ t: 'equipar', item: usando ? null : item }) }, usando ? 'Tirar' : 'Usar')
            : h('button', { class: 'mini', disabled: data.bricks < it.custo, onclick: ev => confirmar(ev, `${it.custo} 🧱?`, () => app.send({ t: 'comprar', tipo: 'acessorio', item })) }, 'Comprar')));
      })),
      h('p', { class: 'muted small' }, data.minhaCasa ? '🏠 Para decorar a sua casa, vá até ela no Bairro da Paróquia.' : '🏠 Quando sua casa ficar pronta, você poderá decorá-la.'));
  } else {
    const nasc = campoNascimento(data.nascimento);
    const tn = data.trocasNome || { usadas: 0, max: 2, dias: 14 };
    const restam = Math.max(0, tn.max - tn.usadas);
    const campoNome = h('input', { value: data.nome || app.me?.name || '', maxlength: 20, 'aria-label': 'Seu nome' });
    if (!restam) campoNome.disabled = true;
    const salvarNome = ev => {
      const novo = campoNome.value.trim().replace(/\s+/g, ' ');
      if (novo === data.nome) return toast('Esse já é o seu nome.');
      if (novo.length < 2) return toast('Escolha um nome com pelo menos 2 letras.');
      confirmar(ev, `Trocar para “${novo}”${restam === 1 ? ' (última troca por enquanto)' : ''}?`, () => app.send({ t: 'renomear', name: novo }));
    };
    campoNome.onkeydown = e => { if (e.key === 'Enter') campoNome.parentNode.querySelector('button')?.click(); };
    conteudo = h('div', {},
      h('h3', {}, '✏️ Seu nome'),
      h('div', { class: 'linha-form' }, campoNome, h('button', { class: 'mini', disabled: !restam, onclick: salvarNome }, 'Salvar')),
      h('p', { class: 'muted small' }, restam
        ? `É assim que o grupo te vê na cidade, no chat e no Quadro. Você pode trocar ${tn.max} vezes a cada ${tn.dias} dias (${restam === tn.max ? 'nenhuma troca usada' : `resta ${restam}`}).`
        : `Você já trocou o nome ${tn.max} vezes nos últimos ${tn.dias} dias. Poderá trocar de novo a partir de ${new Date(tn.liberaEm).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}.`),
      h('h3', {}, '🎨 Visual do jogo'),
      (() => {
        const atual = localStorage.getItem('visual') === 'classico' ? 'classico' : 'novo';
        const trocar = v => { if (v === atual) return; localStorage.setItem('visual', v); location.reload(); };
        return h('div', {},
          h('div', { class: 'linha-form' },
            h('button', { class: 'mini' + (atual === 'classico' ? ' primary' : ''), onclick: () => trocar('classico') }, atual === 'classico' ? '✔ Clássico' : 'Clássico'),
            h('button', { class: 'mini' + (atual === 'novo' ? ' primary' : ''), onclick: () => trocar('novo') }, atual === 'novo' ? '✔ Novo (teste)' : 'Novo (teste)')),
          h('p', { class: 'muted small' }, 'O visual novo tem grama, caminhos de pedra, rio, árvores, pisos e casas mais detalhados. Só muda na sua tela; o jogo recarrega ao trocar.'));
      })(),
      h('h3', {}, '🔔 Avisos no celular'),
      secaoPush(app),
      h('h3', {}, '🎂 Data de nascimento'),
      h('div', { class: 'linha-form' }, nasc, h('button', { class: 'mini', onclick: () => app.send({ t: 'nascimento', data: nasc.value }) }, 'Salvar')),
      h('p', { class: 'muted small' }, 'No seu aniversário, o grupo fica sabendo e pode te dar parabéns. Para o grupo aparece só o dia e o mês.'),
      data.googleEmail ? h('div', {}, h('h3', {}, '🔐 Conta Google'), h('p', {}, `Você entra no jogo com ${data.googleEmail}.`)) : '',
      h('h3', {}, '😴 Dia de descanso'),
      h('p', {}, `Doente, viajando ou num dia muito difícil? Você pode tirar até ${DESCANSOS_POR_MES} dias por mês. Nesse dia a fase não depende de você e a sequência do grupo não quebra. Usados este mês: ${data.descansosUsados}/${DESCANSOS_POR_MES}.`),
      data.descansandoHoje
        ? h('button', { onclick: () => app.send({ t: 'descanso', ativar: false }) }, 'Cancelar o descanso de hoje')
        : h('button', { disabled: data.cumpriuHoje || data.descansosUsados >= DESCANSOS_POR_MES, onclick: ev => confirmar(ev, 'Tirar o dia de hoje para descansar?', () => app.send({ t: 'descanso', ativar: true })) }, data.cumpriuHoje ? 'Você já cumpriu as missões hoje 🙏' : 'Tirar o dia de hoje para descansar'));
  }
  const panel = openModal('Meu caminho', h('div', { class: 'perfil' }, tabs, conteudo), { wide: true });
  panel.dataset.painel = 'perfil';
}
