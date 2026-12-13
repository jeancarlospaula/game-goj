// Atalho na tela do celular: depois do login, sugere instalar o jogo como aplicativo.
// Android (Chrome): usa a janela de instalação do próprio navegador.
// iPhone: o Safari não deixa um site instalar sozinho, então mostra os 3 toques.
// Quem tocar em "Agora não" só vê o cartão de novo depois de alguns dias.

const ESPERA_DIAS = 7;
let pedido = null; // evento guardado do Chrome para abrir a janela de instalação depois

addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedido = e; });
addEventListener('appinstalled', () => { pedido = null; fecharCartao(); });

export const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const ehIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const ehCelular = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
// dá para mostrar o menu "Instalar no celular"?
export const podeOferecer = () => !instalado() && ehCelular(); // no computador, nunca

function adiadoAgora() {
  const t = Number(localStorage.getItem('instalarAdiado') || 0);
  return Date.now() - t < ESPERA_DIAS * 86400000;
}

let cartao = null;
function fecharCartao() { cartao?.remove(); cartao = null; }

function el(tag, attrs = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) e[k] = v; else e.setAttribute(k, v); }
  e.append(...filhos);
  return e;
}

function mostrarCartao(conteudo) {
  fecharCartao();
  cartao = el('div', { id: 'instalar', role: 'dialog', 'aria-label': 'Adicionar o Servos à tela inicial' }, ...conteudo);
  document.body.append(cartao);
}

const icone = () => el('img', { src: 'icone-192.png', alt: '', width: 44, height: 44, class: 'instalar-icone' });

function cartaoAndroid() {
  mostrarCartao([
    el('div', { class: 'instalar-topo' }, icone(),
      el('div', {}, el('b', {}, 'Servos na tela do celular'), el('div', {}, 'Abra o jogo com um toque, como um aplicativo.'))),
    el('div', { class: 'instalar-acoes' },
      el('button', { class: 'primary', onclick: instalarAgora }, '📲 Adicionar'),
      el('button', { onclick: agoraNao }, 'Agora não')),
  ]);
}

function cartaoIOS() {
  mostrarCartao([
    el('div', { class: 'instalar-topo' }, icone(), el('b', {}, 'Servos na tela do iPhone')),
    el('ol', { class: 'instalar-passos' },
      el('li', {}, 'Toque em ', el('span', { class: 'instalar-tecla' }, 'Compartilhar ', compartilharSvg()), ' na barra do Safari'),
      el('li', {}, 'Escolha ', el('b', {}, 'Adicionar à Tela de Início')),
      el('li', {}, 'Toque em ', el('b', {}, 'Adicionar'))),
    el('div', { class: 'instalar-acoes' }, el('button', { onclick: agoraNao }, 'Entendi')),
  ]);
}

// Android sem a janela do Chrome (outro navegador, ou o Chrome ainda não liberou)
function cartaoOutro() {
  mostrarCartao([
    el('div', { class: 'instalar-topo' }, icone(), el('b', {}, 'Servos na tela do celular')),
    el('ol', { class: 'instalar-passos' },
      el('li', {}, 'Abra o menu do navegador ', el('span', { class: 'instalar-tecla' }, '⋮'), ' (no canto de cima)'),
      el('li', {}, 'Escolha ', el('b', {}, 'Adicionar à tela inicial'), ' ou ', el('b', {}, 'Instalar app'))),
    el('div', { class: 'instalar-acoes' }, el('button', { onclick: agoraNao }, 'Entendi')),
  ]);
}

function compartilharSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('width', '14'); s.setAttribute('height', '14'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<path d="M8 1v9M5 4l3-3 3 3M3 7v7h10V7" fill="none" stroke="#1a73e8" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>';
  return s;
}

async function instalarAgora() {
  if (!pedido) { cartaoOutro(); return; }
  const p = pedido; pedido = null;
  p.prompt();
  const { outcome } = await p.userChoice.catch(() => ({}));
  if (outcome === 'accepted') fecharCartao();
  else agoraNao();
}

function agoraNao() {
  localStorage.setItem('instalarAdiado', String(Date.now()));
  fecharCartao();
}

// Pelo menu de ajuda: abre na hora, sem olhar o "agora não"
export function abrirInstalar() {
  if (instalado()) return;
  if (pedido) cartaoAndroid();
  else if (ehIOS()) cartaoIOS();
  else cartaoOutro();
}

// Depois do login: espera o jogo aparecer e sugere uma vez (se fizer sentido)
let sugerido = false;
export function sugerirInstalar() {
  if (sugerido || instalado() || adiadoAgora() || !ehCelular()) return;
  sugerido = true;
  setTimeout(() => {
    if (instalado() || cartao) return;
    if (pedido) return cartaoAndroid();
    if (ehIOS()) return cartaoIOS();
    // Android: o Chrome pode liberar a instalação um pouco depois; se não liberar, não insiste
    addEventListener('beforeinstallprompt', () => { if (!cartao && !adiadoAgora()) cartaoAndroid(); }, { once: true });
  }, 4000);
}
