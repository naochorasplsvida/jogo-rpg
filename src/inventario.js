// Guia Inventário: equipamento e mochila. O item vai de um lugar a outro arrastando ou com dois toques.
import { pintarNumero } from './hud.js';
import { criarIcone } from './icones.js';
import { NOMES_STATUS, STATUS, efeitosDoItem, totalDe, valorDe } from './regras/atributos.js';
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
    numero.width = 24;
    numero.height = 9;
    caixa.title = STATUS[nome].efeito;
    caixa.append(criarIcone(icones[nome]), numero);
    return { nome, caixa, numero };
  });
  el('totais').append(...numeros.map(({ caixa }) => caixa));

  // O efeito na partida, e não os pontos de status: é o que muda nos números ao equipar.
  const descrever = (item) => ITENS[item].texto
    ?? efeitosDoItem(item, personagem.status).map(([nome, valor]) => `${STATUS[nome].efeito} +${valor}${STATUS[nome].unidade}`).join(', ');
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
      const [antes, novo] = [personagem, depois].map((dono) => valorDe(dono, nome, totalDe(dono, nome)));
      pintarNumero(numero, `${novo}${STATUS[nome].unidade}`);
      caixa.classList.toggle('sobe', novo > antes);
      caixa.classList.toggle('desce', novo < antes);
    }
  }

  function mostrar() {
    mostrarCasas();
    mostrarTotais();
    const item = escolhido === null ? null : itemEm(personagem, escolhido);
    el('nome-item').textContent = item ? ITENS[item].nome : '';
    el('bonus-item').textContent = item ? descrever(item) : '';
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

  // As medidas são tiradas no começo do arraste, e de novo só se a janela rolar ou mudar de tamanho:
  // perguntar à página a cada movimento a faz refazer contas.
  function medir() {
    const zoomDe = (elemento) => Number(getComputedStyle(elemento).zoom) || 1; // no PC a janela é ampliada
    arraste.zoom = { fantasma: zoomDe(janela), moldura: zoomDe(el('inventario').closest('.janela')) };
    arraste.areas = [...casas].map(([lugar, casa]) => {
      const { left, right, top, bottom } = casa.getBoundingClientRect();
      return { lugar, casa, left, right, top, bottom };
    });
  }
  const lugarEm = (x, y) => arraste.areas.find(({ left, right, top, bottom }) => (
    x >= left && x < right && y >= top && y < bottom
  ))?.lugar;
  // Vale o espaço sob o desenho do item; se ali não serve, o que está sob o dedo.
  const alvoDo = ({ lugar, acima }, { clientX, clientY }) => {
    const candidatos = [lugarEm(clientX, clientY - acima), lugarEm(clientX, clientY)].filter((c) => c !== undefined);
    return candidatos.find((candidato) => !impedimento(personagem, lugar, candidato)) ?? candidatos[0];
  };

  function soltar() {
    if (!arraste) return;
    arraste.fantasma?.remove();
    casas.get(arraste.lugar).classList.remove('saindo');
    arraste.moldura?.remove();
    arraste = null;
  }
  function acompanhar({ clientX, clientY }) {
    const { fantasma, moldura, acima, zoom } = arraste;
    arraste.ponto = { clientX, clientY };
    fantasma.style.transform = `translate(${clientX / zoom.fantasma - 24}px, ${(clientY - acima) / zoom.fantasma - 24}px)`;
    const alvo = alvoDo(arraste, arraste.ponto);
    if (alvo === arraste.alvo) return;
    arraste.alvo = alvo;
    const area = arraste.areas.find(({ lugar }) => lugar === alvo);
    if (area) { // em pixels inteiros da tela, senão a moldura fica borrada
      const [x, y] = [area.left, area.top].map((lado) => Math.round(lado * devicePixelRatio) / devicePixelRatio / zoom.moldura);
      moldura.style.transform = `translate(${x}px, ${y}px)`;
    }
    moldura.style.opacity = !area ? 0 : area.casa.classList.contains('apagada') ? 0.7 : 1;
  }
  window.addEventListener('pointermove', (evento) => {
    if (evento.pointerId !== arraste?.pointerId) return;
    const { clientX, clientY } = evento;
    if (!arraste.fantasma) {
      if (Math.hypot(clientX - arraste.x, clientY - arraste.y) < INICIO_ARRASTE) return;
      arraste.fantasma = criarIcone(iconeDe(itemEm(personagem, arraste.lugar)), 3);
      arraste.fantasma.className = 'fantasma';
      // A moldura do alvo só muda de lugar, sem repintar os espaços.
      arraste.moldura = criar('i', 'moldura-alvo');
      arraste.moldura.style.opacity = 0;
      el('inventario').append(arraste.moldura);
      janela.append(arraste.fantasma);
      casas.get(arraste.lugar).classList.add('saindo');
      escolher(arraste.lugar);
      medir(); // depois de escolher: o texto da faixa pode mudar a altura da janela
    }
    acompanhar(evento);
  });
  const medirDeNovo = () => {
    if (!arraste?.fantasma) return;
    medir();
    arraste.alvo = undefined;
    arraste.moldura.style.opacity = 0;
    acompanhar(arraste.ponto);
  };
  janela.addEventListener('scroll', medirDeNovo);
  window.addEventListener('resize', medirDeNovo);
  window.addEventListener('pointerup', (evento) => {
    if (evento.pointerId !== arraste?.pointerId) return;
    const { lugar, fantasma } = arraste;
    if (fantasma) medir(); // a janela pode ter rolado agora mesmo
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
