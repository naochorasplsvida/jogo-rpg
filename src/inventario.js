// Guia Inventário: equipamento e mochila. O item vai de um lugar a outro arrastando ou com dois toques.
import { pintarNumero } from './hud.js';
import { criarIcone } from './icones.js';
import { NOMES_STATUS, STATUS, totalDe } from './regras/atributos.js';
import {
  ESPACOS, ITENS, NOMES_ESPACOS, TAMANHO_MOCHILA, armaReserva, destinoNatural, espacoEmUso, iconeDe, impedimento, itemEm, moverItem,
} from './regras/itens.js';

const INICIO_ARRASTE = 8; // px que o dedo anda antes de virar arraste
const ACIMA_DO_DEDO = 40; // no toque, o item fica à vista
const SILHUETA = 'rgba(191, 191, 191, .35)'; // já no desenho: filtro e transparência no CSS custam caro no celular
const DICA = 'Toque em um item ou arraste.';

export function criarInventario({ janela, icones, criar, aoMudar }) {
  const el = (id) => document.getElementById(id);
  let personagem = null;
  let escolhido = null; // lugar do item tocado ou arrastado
  let arraste = null;
  let ignorarClique = false; // o clique que vem junto com o fim de um arraste

  const casas = new Map();
  const criarCasa = (lugar) => {
    const casa = criar('button', 'casa');
    casa.type = 'button';
    casa.addEventListener('click', ({ detail }) => { if (!detail || !ignorarClique) tocar(lugar); });
    casa.addEventListener('pointerdown', (evento) => pegar(evento, lugar));
    casas.set(lugar, casa);
    return casa;
  };
  el('equipados').prepend(...NOMES_ESPACOS.map((nome) => {
    const espaco = criar('div', 'espaco');
    espaco.append(criarCasa(nome), criar('span', '', ESPACOS[nome].nome));
    return espaco;
  }));
  el('mochila').append(...Array.from({ length: TAMANHO_MOCHILA }, (_, i) => criarCasa(i)));

  const numeros = NOMES_STATUS.map((nome) => {
    const caixa = criar('span', 'total');
    const numero = criar('canvas', 'numero');
    numero.width = 18;
    numero.height = 9;
    caixa.title = STATUS[nome].nome;
    caixa.append(criarIcone(icones[nome]), numero);
    return { nome, caixa, numero };
  });
  el('totais').append(...numeros.map(({ caixa }) => caixa));

  const descrever = (bonus) => Object.entries(bonus).map(([nome, valor]) => `${STATUS[nome].nome} +${valor}`).join(', ');
  const avisar = (texto, alerta = false) => {
    el('dica').textContent = texto;
    el('faixa').classList.toggle('alerta', alerta);
  };

  // Só refaz o desenho das casas que mudaram.
  function mostrarCasas() {
    for (const [lugar, casa] of casas) {
      const item = itemEm(personagem, lugar);
      const espaco = ESPACOS[lugar];
      if (casa.dataset.item !== String(item)) {
        casa.dataset.item = item;
        const icone = item ? iconeDe(item) : espaco?.tipo;
        casa.replaceChildren(...(icone ? [criarIcone(icone, 3, item ? null : SILHUETA)] : []));
        casa.setAttribute('aria-label', `${espaco?.nome ?? `Mochila ${lugar + 1}`}: ${item ? ITENS[item].nome : 'vazio'}`);
        casa.classList.toggle('vazia', !item);
      }
      const entreMochila = typeof lugar === 'number' && typeof escolhido === 'number'; // trocar pode, mas não se destaca
      const serve = escolhido !== null && !entreMochila && !impedimento(personagem, escolhido, lugar);
      if (espaco) casa.parentElement.classList.toggle('em-uso', Boolean(armaReserva(personagem)) && lugar === espacoEmUso(personagem));
      casa.classList.toggle('escolhida', lugar === escolhido);
      casa.classList.toggle('serve', serve);
      casa.classList.toggle('apagada', escolhido !== null && !serve && lugar !== escolhido && Boolean(espaco));
    }
  }

  // Com um item escolhido, os números já mostram como vão ficar.
  function mostrarTotais() {
    const depois = structuredClone(personagem);
    const destino = escolhido === null ? null : destinoNatural(personagem, escolhido);
    if (destino !== null) moverItem(depois, escolhido, destino);
    for (const { nome, caixa, numero } of numeros) {
      const antes = totalDe(personagem, nome);
      const novo = totalDe(depois, nome);
      pintarNumero(numero, novo);
      caixa.classList.toggle('sobe', novo > antes);
      caixa.classList.toggle('desce', novo < antes);
    }
  }

  function mostrar() {
    mostrarCasas();
    mostrarTotais();
    const item = escolhido === null ? null : ITENS[itemEm(personagem, escolhido)];
    el('nome-item').textContent = item?.nome ?? '';
    el('bonus-item').textContent = item ? item.texto ?? descrever(item.bonus) : '';
    if (!item) avisar(DICA);
    else if (typeof escolhido === 'number') avisar('Toque no espaço verde');
    else if (personagem.mochila.includes(null)) avisar('Toque em um espaço vazio');
    else avisar('Inventário cheio', true);
  }

  const escolher = (lugar) => {
    escolhido = lugar;
    mostrar();
  };

  // Se não der, nada muda de lugar e a faixa de baixo diz por quê.
  function levar(de, para) {
    const { nome } = ITENS[itemEm(personagem, de)];
    const motivo = moverItem(personagem, de, para);
    if (!motivo) {
      escolher(null);
      aoMudar();
      return;
    }
    escolher(de);
    if (motivo === 'cheio') avisar('Inventário cheio', true);
    else if (motivo === 'ocupado') avisar('Escolha um espaço vazio', true);
    else if (motivo === 'tipo') avisar(`${nome} não vai em ${ESPACOS[para].nome}`, true);
  }

  function tocar(lugar) {
    if (escolhido === lugar) escolher(null);
    else if (escolhido !== null) levar(escolhido, lugar);
    else if (itemEm(personagem, lugar)) escolher(lugar);
  }

  function pegar(evento, lugar) {
    ignorarClique = false;
    if (arraste || evento.button !== 0 || !itemEm(personagem, lugar)) return;
    const { pointerId, clientX: x, clientY: y, pointerType } = evento;
    arraste = { pointerId, lugar, x, y, acima: pointerType === 'touch' ? ACIMA_DO_DEDO : 0, fantasma: null };
  }

  const lugarEm = (x, y) => {
    const casa = document.elementFromPoint(x, y)?.closest('.casa');
    return [...casas].find(([, outra]) => outra === casa)?.[0];
  };
  // Vale o espaço sob o desenho do item; se ali não serve, o que está sob o dedo.
  const alvoDo = ({ lugar, acima }, { clientX, clientY }) => {
    const candidatos = [lugarEm(clientX, clientY - acima), lugarEm(clientX, clientY)].filter((c) => c !== undefined);
    return candidatos.find((candidato) => !impedimento(personagem, lugar, candidato)) ?? candidatos[0];
  };

  function soltar() {
    if (!arraste) return;
    arraste.fantasma?.remove();
    casas.get(arraste.lugar).classList.remove('saindo');
    if (arraste.alvo !== undefined) casas.get(arraste.alvo).classList.remove('alvo');
    arraste = null;
  }
  window.addEventListener('pointermove', (evento) => {
    if (evento.pointerId !== arraste?.pointerId) return;
    const { clientX, clientY } = evento;
    if (!arraste.fantasma) {
      if (Math.hypot(clientX - arraste.x, clientY - arraste.y) < INICIO_ARRASTE) return;
      arraste.fantasma = criarIcone(iconeDe(itemEm(personagem, arraste.lugar)), 3);
      arraste.fantasma.className = 'fantasma';
      janela.append(arraste.fantasma);
      casas.get(arraste.lugar).classList.add('saindo');
      escolher(arraste.lugar);
    }
    const zoom = Number(getComputedStyle(janela).zoom) || 1; // no PC a janela é ampliada, e o ícone está dentro dela
    arraste.fantasma.style.transform = `translate(${clientX / zoom - 24}px, ${(clientY - arraste.acima) / zoom - 24}px)`;
    const alvo = alvoDo(arraste, evento);
    if (alvo === arraste.alvo) return;
    if (arraste.alvo !== undefined) casas.get(arraste.alvo).classList.remove('alvo');
    if (alvo !== undefined) casas.get(alvo).classList.add('alvo');
    arraste.alvo = alvo;
  });
  window.addEventListener('pointerup', (evento) => {
    if (evento.pointerId !== arraste?.pointerId) return;
    const { lugar, fantasma } = arraste;
    const alvo = fantasma ? alvoDo(arraste, evento) : undefined;
    soltar();
    if (!fantasma) return; // foi um toque: o clique cuida dele
    ignorarClique = true;
    if (alvo === undefined || alvo === lugar) escolher(null);
    else levar(lugar, alvo);
  });
  // O celular cortou o toque: o item não saiu do lugar, só o desenho some.
  const cancelar = () => {
    if (!arraste) return;
    const arrastava = arraste.fantasma;
    soltar();
    if (arrastava) escolher(null);
  };
  window.addEventListener('pointercancel', ({ pointerId }) => { if (pointerId === arraste?.pointerId) cancelar(); });
  window.addEventListener('blur', cancelar);

  return {
    mostrar,
    fechar() {
      soltar();
      escolhido = null;
    },
    recomecar(novo) {
      soltar();
      escolhido = null;
      personagem = novo;
    },
  };
}
