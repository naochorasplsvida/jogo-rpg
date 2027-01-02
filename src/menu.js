// Menu do personagem: abre por cima da partida, que fica pausada.
import { pintarNumero } from './hud.js';
import { ligarGuias } from './guias.js';
import { criarIcone } from './icones.js';
import { criarInventario } from './inventario.js';
import {
  NOMES_STATUS, STATUS, confirmarRascunho, criarRascunho, efeitoDosItens, podeSomar, pontosLivres, pontosNoRascunho, pontosUsados,
  resetarStatus, totalDe, valorDe, vidaDoRascunho,
} from './regras/atributos.js';

const ICONE_DO_STATUS = { forca: 'arma', constituicao: 'coracao', agilidade: 'botas', sorte: 'trevo' };
const TECLA = 'KeyI';
const ESPERA_DA_PERGUNTA = 500; // ms

// `aoAbrir` devolve false se agora não dá para abrir; `aoMudar` avisa que os status da partida mudaram.
export function criarMenu({ aoAbrir, aoFechar, aoMudar }) {
  const el = (id) => document.getElementById(id);
  const janela = el('personagem');
  const abridor = el('abrir-personagem');
  const guiaInventario = el('guia-inventario');
  let dados = null; // o personagem da partida
  let rascunho = criarRascunho();
  let itemNovo = false; // chegou um item, e o inventário ainda não foi aberto

  // O rosto no botão e na guia Status acompanha o capacete. Os desenhos ficam prontos: trocar é só pôr o outro.
  const rostos = [abridor, janela.querySelector('.resumo')].map((lugar) => {
    const [com, sem] = [criarIcone('heroi'), criarIcone('heroiSemCapacete')];
    lugar.prepend(com);
    return { com, sem };
  });
  const mostrarRosto = () => {
    const usa = dados.equipados.cabeca ? 'com' : 'sem';
    for (const rosto of rostos) {
      const outro = rosto[usa === 'com' ? 'sem' : 'com'];
      if (outro.isConnected) outro.replaceWith(rosto[usa]);
    }
  };
  el('fechar-personagem').append(criarIcone('fechar'));
  ligarGuias(janela);

  const criar = (tipo, classe, texto = '') => {
    const elemento = document.createElement(tipo);
    elemento.className = classe;
    elemento.textContent = texto;
    return elemento;
  };
  const linhas = NOMES_STATUS.map((nome) => {
    const linha = criar('div', 'status');
    linha.dataset.status = nome;
    const efeito = criar('span', 'efeito');
    const menos = criar('button', 'passo menos');
    const mais = criar('button', 'passo mais');
    menos.type = mais.type = 'button';
    menos.setAttribute('aria-label', `Tirar ponto de ${STATUS[nome].nome}`);
    mais.setAttribute('aria-label', `Pôr ponto em ${STATUS[nome].nome}`);
    const numero = criar('canvas', 'numero');
    numero.width = 24;
    numero.height = 9;
    // O número entre os botões são só os pontos que o jogador distribuiu. O valor final soma os itens, e embaixo
    // dele fica quanto vem deles, na mesma unidade da descrição de cada item.
    const valores = criar('span', 'valores');
    const bonus = criar('small', 'bonus');
    valores.append(efeito, bonus);
    menos.addEventListener('click', () => { rascunho[nome]--; mostrar(); });
    mais.addEventListener('click', () => { rascunho[nome]++; mostrar(); });
    linha.append(criarIcone(ICONE_DO_STATUS[nome]), criar('b', '', STATUS[nome].nome), valores, menos, numero, mais);
    return { nome, linha, efeito, menos, mais, numero, bonus };
  });
  el('lista-status').append(...linhas.map(({ linha }) => linha));

  // Trocar um item só mexe no inventário. A vida e a guia Status, que estão cobertas, se atualizam uma vez,
  // ao ver a guia Status ou ao fechar o menu.
  let pendente = false;
  const atualizar = () => {
    if (!pendente) return;
    pendente = false;
    aoMudar();
    mostrarStatus();
    mostrarRosto();
  };
  const guiaStatus = el('guia-status');
  guiaStatus.addEventListener('click', atualizar);
  guiaStatus.addEventListener('focus', atualizar);

  const inventario = criarInventario({
    janela,
    icones: ICONE_DO_STATUS,
    criar,
    aoMudar() { pendente = true; },
  });

  function mostrarStatus() {
    pintarNumero(el('nivel-personagem'), dados.nivel);
    pintarNumero(el('pontos-livres'), pontosLivres(dados) - pontosNoRascunho(rascunho));
    for (const { nome, efeito, menos, mais, numero, bonus } of linhas) {
      const { efeito: rotulo, unidade, maximo } = STATUS[nome];
      const antes = totalDe(dados, nome);
      const depois = totalDe(dados, nome, rascunho);
      efeito.textContent = `${rotulo} ${valorDe(dados, nome, antes)}${unidade}`;
      if (depois > antes) efeito.append(' → ', criar('i', '', `${valorDe(dados, nome, depois)}${unidade}`));
      else if (antes >= maximo) efeito.append(' (máximo)');
      pintarNumero(numero, dados.status[nome] + rascunho[nome]);
      const dosItens = efeitoDosItens(dados, nome, rascunho);
      bonus.textContent = dosItens ? `+${dosItens}${unidade} dos itens` : '';
      menos.disabled = !rascunho[nome];
      mais.disabled = !podeSomar(dados, rascunho, nome);
    }
    el('confirmar-status').disabled = !pontosNoRascunho(rascunho);
    el('resetar-status').disabled = !pontosUsados(dados);
  }

  function mostrar() {
    mostrarStatus();
    inventario.mostrar();
    marcarPontos();
  }

  // Quadradinho verde no botão enquanto houver pontos para usar; bolinha amarela com um item novo.
  function marcarPontos() {
    const livres = pontosLivres(dados);
    abridor.classList.toggle('com-pontos', livres > 0);
    abridor.classList.toggle('com-item-novo', itemNovo);
    guiaInventario.classList.toggle('com-item-novo', itemNovo);
    const avisos = [livres && `${livres} pontos para usar`, itemNovo && 'item novo'].filter(Boolean);
    abridor.setAttribute('aria-label', ['Personagem', ...avisos].join(', '));
  }

  const verInventario = () => {
    if (!itemNovo || guiaInventario.getAttribute('aria-selected') !== 'true') return;
    itemNovo = false;
    marcarPontos();
  };
  // Depois de `ligarGuias`, que já trocou a guia. Pelo teclado, a troca chega como foco.
  guiaInventario.addEventListener('click', verInventario);
  guiaInventario.addEventListener('focus', verInventario);

  el('confirmar-status').addEventListener('click', () => {
    const vidaNova = vidaDoRascunho(dados, rascunho);
    if (!confirmarRascunho(dados, rascunho)) return;
    aoMudar({ vidaNova });
    mostrar();
    el('fechar-personagem').focus(); // o botão que tinha o foco acabou de desligar
  });

  // Resetar os status: escolhe manter ou não os pontos, e não manter pede uma confirmação a mais.
  // `passo`: null (fechado), 'escolher' ou 'perder'.
  let passoDoReset = null;
  let perguntou = 0; // um toque duplo em "Não manter" não pode confirmar a perda sem a pergunta ser lida
  const mostrarReset = (passo) => {
    passoDoReset = passo;
    perguntou = performance.now();
    el('reset').hidden = !passo;
    el('status').classList.toggle('resetando', Boolean(passo));
    if (!passo) return;
    const usados = pontosUsados(dados);
    const pontos = usados === 1 ? '1 ponto' : `${usados} pontos`;
    const perder = passo === 'perder';
    el('texto-reset').textContent = perder
      ? `Perder ${pontos}? Não dá para desfazer.`
      : 'Os quatro status voltam ao início. Nível, XP e itens continuam. O que fazer com os pontos já usados?';
    el('reset-manter').hidden = perder;
    el('reset-manter').textContent = `Manter: ${pontos} para usar de novo`;
    el('reset-perder').textContent = perder ? `Sim, perder ${pontos}` : `Não manter: perder ${pontos}`;
    el('reset-voltar').textContent = perder ? 'Voltar' : 'Cancelar';
    el(perder ? 'reset-voltar' : 'reset-manter').focus();
  };
  const resetar = (manter) => {
    if (!resetarStatus(dados, manter)) return;
    rascunho = criarRascunho();
    aoMudar();
    mostrarReset(null);
    mostrar();
    el('fechar-personagem').focus();
  };
  el('resetar-status').addEventListener('click', () => mostrarReset('escolher'));
  el('reset-manter').addEventListener('click', () => resetar(true));
  el('reset-perder').addEventListener('click', () => {
    if (passoDoReset !== 'perder') mostrarReset('perder');
    else if (performance.now() - perguntou >= ESPERA_DA_PERGUNTA) resetar(false);
  });
  el('reset-voltar').addEventListener('click', () => {
    if (passoDoReset === 'perder') return mostrarReset('escolher');
    mostrarReset(null);
    el('resetar-status').focus();
  });

  // O botão que abre reage ao encostar, e o clique desse mesmo toque chega depois, já em cima da janela.
  // Só vale o clique que também começou nela.
  let encostou = false;
  janela.addEventListener('pointerdown', () => { encostou = true; }, true);
  janela.addEventListener('click', (evento) => { if (evento.detail && !encostou) evento.stopPropagation(); }, true);

  const abrir = () => {
    if (!janela.hidden || !aoAbrir()) return;
    mostrar();
    encostou = false;
    janela.hidden = false;
    verInventario();
    janela.querySelector('[aria-selected="true"]').focus();
  };
  const fechar = () => {
    if (janela.hidden) return;
    janela.hidden = true;
    mostrarReset(null);
    inventario.fechar();
    atualizar();
    document.activeElement?.blur();
    aoFechar();
  };
  // Reage já ao encostar: com o outro dedo na alavanca, o navegador não gera clique.
  abridor.addEventListener('pointerdown', (evento) => {
    evento.preventDefault();
    evento.stopPropagation(); // no PC, clicar aqui não é um ataque
    abrir();
  });
  abridor.addEventListener('click', abrir);
  el('fechar-personagem').addEventListener('click', fechar);
  // Antes dos outros ouvintes: o Esc que fecha o menu não pode também pausar o jogo.
  window.addEventListener('keydown', (evento) => {
    if (evento.repeat || evento.ctrlKey || evento.metaKey || evento.altKey) return;
    if (evento.code === TECLA) janela.hidden ? abrir() : fechar();
    else if (evento.key === 'Escape' && !janela.hidden) {
      evento.stopImmediatePropagation();
      fechar();
    }
  }, true);

  return {
    fechar,
    marcarPontos,
    marcarItemNovo() {
      itemNovo = true;
      marcarPontos();
    },
    // Partida nova, personagem novo.
    recomecar(personagem) {
      dados = personagem;
      rascunho = criarRascunho();
      itemNovo = false;
      pendente = false;
      inventario.recomecar(personagem);
      mostrarRosto();
      marcarPontos();
    },
  };
}
