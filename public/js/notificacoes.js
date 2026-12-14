// Notificações no celular (Web Push): o lembrete de um irmão chega mesmo com o jogo fechado.
// Android/computador: pelo navegador. iPhone: só com o jogo adicionado à tela de início (iOS 16.4+).
import { instalado, ehIOS } from './instalar.js';

const ESPERA_DIAS = 2; // "Agora não": o convite para ativar volta depois de 2 dias, até a pessoa ativar
let chave = null; // chave pública do servidor (vem no welcome); sem ela o recurso fica desligado

export function configurarPush(k) { chave = k || null; }
const suportaNavegador = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// 'ativo' | 'desligado' | 'negado' | 'instalar' (iPhone fora do app) | 'indisponivel'
export async function estadoPush() {
  if (!chave) return 'indisponivel';
  if (ehIOS() && !instalado()) return 'instalar';
  if (!suportaNavegador()) return 'indisponivel';
  if (Notification.permission === 'denied') return 'negado';
  if (Notification.permission !== 'granted') return 'desligado';
  const reg = await navigator.serviceWorker.getRegistration('/');
  return (await reg?.pushManager.getSubscription()) ? 'ativo' : 'desligado';
}

function chaveBytes(b64) {
  const s = atob((b64 + '='.repeat((4 - b64.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}

// pede a permissão (precisa vir de um toque) e inscreve este aparelho
export async function ativarPush(app, teste = true) {
  if (!chave || !suportaNavegador()) return false;
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return false;
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveBytes(chave) });
  app.send({ t: 'pushInscrever', sub: sub.toJSON(), teste });
  return true;
}

export async function desativarPush(app) {
  const reg = suportaNavegador() && await navigator.serviceWorker.getRegistration('/');
  const sub = reg && await reg.pushManager.getSubscription();
  if (!sub) return;
  app.send({ t: 'pushCancelar', endpoint: sub.endpoint });
  await sub.unsubscribe().catch(() => {});
}

// ao entrar: se este aparelho já está inscrito, confirma com o servidor (vale para quem entrou nesta conta)
export async function sincronizarPush(app) {
  if (!chave || !suportaNavegador() || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker.getRegistration('/');
  const sub = await reg?.pushManager.getSubscription();
  if (sub) app.send({ t: 'pushInscrever', sub: sub.toJSON(), teste: false });
}

// ---------------------------------------------------------------- cartão depois do login
let cartao = null, sugerido = false;
const fechar = () => { cartao?.remove(); cartao = null; };
const adiado = () => Date.now() - Number(localStorage.getItem('pushAdiado') || 0) < ESPERA_DIAS * 86400000;

function el(tag, attrs = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) e[k] = v; else e.setAttribute(k, v); }
  e.append(...filhos);
  return e;
}

export function sugerirPush(app) {
  if (sugerido) return;
  sugerido = true;
  let tentativas = 0;
  const tentar = async () => {
    if (document.getElementById('instalar') || document.querySelector('#modal:not([hidden])')) { // espera o cartão de instalar / a janela aberta
      if (++tentativas < 30) setTimeout(tentar, 4000);
      return;
    }
    if (adiado() || (await estadoPush()) !== 'desligado' || Notification.permission !== 'default') return;
    fechar();
    cartao = el('div', { id: 'avisopush', class: 'cartao-flutuante', role: 'dialog', 'aria-label': 'Ativar avisos no celular' },
      el('div', { class: 'instalar-topo' }, el('span', { class: 'cartao-emoji' }, '🔔'),
        el('div', {}, el('b', {}, 'Receber os lembretes dos irmãos?'), el('div', {}, 'Quando alguém lembrar você de rezar, chega um aviso aqui, mesmo com o jogo fechado.'))),
      el('div', { class: 'instalar-acoes' },
        el('button', { class: 'primary', onclick: async () => { fechar(); if (!(await ativarPush(app))) localStorage.setItem('pushAdiado', String(Date.now())); } }, '🔔 Ativar'),
        el('button', { onclick: () => { localStorage.setItem('pushAdiado', String(Date.now())); fechar(); } }, 'Agora não')));
    document.body.append(cartao);
  };
  setTimeout(tentar, 9000);
}
