// Barra de vida, contador e painéis em HTML, por cima do jogo.
import { PADRAO, TAMANHO } from './configuracoes.js';
import { ligarGuias } from './guias.js';
import { criarIcone } from './icones.js';
import { pintarContador, pintarCoracao, pintarMolduraDaVida, pintarMolduraDoXp, pintarNivel, pintarNumero } from './hud.js';
import { podeTravar } from './orientacao.js';
import { parteDoPeso } from './regras/mutacoes.js';
import { AJUSTES, avisosDosAjustes, chanceSemArma } from './regras/nascimento.js';
import { ITENS, iconeDe } from './regras/itens.js';
import { feridasDoCoracao } from './regras/progresso.js';

const ESPERA_BOTAO = 600; // evita reiniciar sem querer ao apertar atacar na hora da derrota

const PAINEIS = {
  inicio: { titulo: 'Skyflags RPG', texto: 'Goblins tomaram as ruínas e as estradas. Derrote todos.', botao: 'Jogar' },
  pausa: { titulo: 'Pausa', texto: 'A partida está parada. Nada acontece até você continuar.', botao: 'Continuar' },
  derrota: { titulo: 'Você caiu', texto: 'Recue quando aparecer o "!" sobre o goblin: é o aviso do golpe.', botao: 'Tentar de novo' },
  vitoria: { titulo: 'Vitória', texto: 'Todos os goblins foram derrotados. Se continuar, novos vão aparecer aos poucos.', botao: 'Continuar jogando' },
};

const menosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');

export function criarInterface({ configuracoes, aoConfirmar, aoPausar }) {
  const el = (id) => document.getElementById(id);
  const painel = el('painel');
  const botao = el('botao-painel');
  const recomecar = el('recomecar');
  let espera = 0;
  let venceu = false; // nesta partida
  let vidaAtual = 0;
  let maximaAtual = null;

  pintarMolduraDaVida(el('vida-moldura'));
  pintarMolduraDoXp(el('xp-moldura'));

  // Tecla segurada não vira clique repetido.
  for (const escolha of [botao, recomecar]) {
    escolha.addEventListener('keydown', (evento) => { if (evento.repeat) evento.preventDefault(); });
    escolha.addEventListener('click', () => {
      painel.hidden = true;
      document.body.classList.remove('tela-inicial');
      escolha.blur();
      const { tipo } = painel.dataset;
      const outraPartida = escolha === recomecar || tipo === 'derrota';
      if (outraPartida) venceu = false;
      aoConfirmar(tipo, outraPartida);
    });
  }

  // Tela de configurações: troca de lugar com o menu que a abriu, para o foco nunca ir para trás dela.
  const ajustes = el('configuracoes');
  const abrir = el('abrir-configuracoes');
  const aplicarVisiveis = () => {
    el('fps').hidden = !configuracoes.valores.mostrarFps;
    el('opcao-direcional').hidden = !configuracoes.valores.diagnostico;
  };
  ligarGuias(ajustes);
  // No toque, o navegador já arrasta a faixa das guias; no mouse, é preciso fazer aqui.
  const faixa = ajustes.querySelector('.guias');
  const marcarBordas = () => {
    const sobra = faixa.scrollWidth - faixa.clientWidth;
    faixa.classList.toggle('mais-antes', faixa.scrollLeft > 1);
    faixa.classList.toggle('mais-depois', faixa.scrollLeft < sobra - 1);
  };
  faixa.addEventListener('scroll', marcarBordas);
  new ResizeObserver(marcarBordas).observe(faixa);
  let arraste = null;
  faixa.addEventListener('pointerdown', ({ pointerType, button, clientX }) => {
    arraste = pointerType === 'mouse' && button === 0 ? { x: clientX, rolagem: faixa.scrollLeft, moveu: false } : null;
  });
  window.addEventListener('pointermove', ({ clientX }) => {
    if (!arraste) return;
    if (Math.abs(clientX - arraste.x) > 5) arraste.moveu = true;
    if (arraste.moveu) faixa.scrollLeft = arraste.rolagem - (clientX - arraste.x);
  });
  // Soltar o arraste em cima de uma guia não a escolhe. O clique vem logo depois de soltar.
  window.addEventListener('pointerup', () => { setTimeout(() => { arraste = null; }); });
  window.addEventListener('pointercancel', () => { arraste = null; });
  faixa.addEventListener('click', (evento) => { if (arraste?.moveu) evento.stopPropagation(); }, true);

  const mostrarAjustes = (aberta) => {
    ajustes.hidden = !aberta;
    painel.hidden = aberta;
    (aberta ? el('fechar-configuracoes') : abrir).focus();
  };
  for (const opcao of ajustes.querySelectorAll('input')) {
    opcao.checked = configuracoes.valores[opcao.name];
    opcao.addEventListener('change', () => configuracoes.mudar(opcao.name, opcao.checked));
  }
  const orientacao = ajustes.querySelector('select');
  orientacao.value = configuracoes.valores.orientacao;
  orientacao.addEventListener('change', () => configuracoes.mudar('orientacao', orientacao.value));
  el('opcao-orientacao').hidden = !podeTravar();
  configuracoes.aoMudar(aplicarVisiveis);
  aplicarVisiveis();
  abrir.addEventListener('click', () => mostrarAjustes(true));
  el('fechar-configuracoes').addEventListener('click', () => mostrarAjustes(false));

  // Tela de tamanhos: some com as configurações para os controles de verdade aparecerem no lugar deles.
  const tamanhos = el('tamanhos');
  const barras = [...tamanhos.querySelectorAll('input')];
  const aplicarTamanhos = () => {
    for (const barra of barras) {
      const valor = configuracoes.valores[barra.name];
      barra.value = valor;
      barra.previousElementSibling.textContent = `${valor}%`;
    }
    document.documentElement.style.setProperty('--tamanho-atacar', configuracoes.valores.tamanhoAtacar / 100);
  };
  for (const barra of barras) {
    barra.min = TAMANHO.menor;
    barra.max = TAMANHO.maior;
    barra.addEventListener('input', () => configuracoes.mudar(barra.name, Number(barra.value)));
  }
  configuracoes.aoMudar((nome) => { if (nome.startsWith('tamanho')) aplicarTamanhos(); });
  aplicarTamanhos();
  const mostrarTamanhos = (aberta) => {
    tamanhos.hidden = !aberta;
    ajustes.hidden = aberta;
    document.body.classList.toggle('ajustando', aberta);
    el(aberta ? 'fechar-tamanhos' : 'abrir-tamanhos').focus();
  };
  el('abrir-tamanhos').addEventListener('click', () => mostrarTamanhos(true));
  el('fechar-tamanhos').addEventListener('click', () => mostrarTamanhos(false));
  el('restaurar-tamanhos').addEventListener('click', () => {
    for (const { name } of barras) configuracoes.mudar(name, PADRAO[name]);
  });

  // Tela das chances e do tempo dos goblins novos.
  const nascimento = el('nascimento');
  const ajustesDeGoblins = [...nascimento.querySelectorAll('input')];
  const aplicarNascimento = () => {
    const { valores } = configuracoes;
    for (const barra of ajustesDeGoblins) {
      const valor = valores[barra.name];
      let texto = `${valor}${barra.name === 'tempoGoblins' ? ' s' : '%'}`;
      // O número acompanha a bolinha; a chance muda também quando se mexe nas outras mutações.
      if (barra.name.startsWith('peso')) texto = `${valor} (${parteDoPeso(valores, barra.name)}%)`;
      barra.value = valor;
      barra.setAttribute('aria-valuetext', texto);
      barra.previousElementSibling.textContent = texto;
    }
    el('sem-arma').textContent = `${chanceSemArma(valores)}%`;
    const avisos = avisosDosAjustes(valores);
    el('aviso-nascimento').textContent = avisos.length ? `Fora do recomendado: ${avisos.join(', ')}.` : '';
  };
  const outraArma = { chanceAdaga: 'chanceFaca', chanceFaca: 'chanceAdaga' };
  for (const barra of ajustesDeGoblins) {
    const { menor, maior, passo } = AJUSTES[barra.name];
    Object.assign(barra, { min: menor, max: maior, step: passo });
    barra.addEventListener('input', () => {
      const valor = Number(barra.value);
      const outra = outraArma[barra.name]; // juntas, as duas armas não passam de 100%
      if (outra && configuracoes.valores[outra] > 100 - valor) configuracoes.mudar(outra, 100 - valor);
      configuracoes.mudar(barra.name, valor);
    });
  }
  configuracoes.aoMudar((nome) => { if (nome in AJUSTES) aplicarNascimento(); });
  aplicarNascimento();
  const mostrarNascimento = (aberta) => {
    nascimento.hidden = !aberta;
    ajustes.hidden = aberta;
    el(aberta ? 'fechar-nascimento' : 'abrir-nascimento').focus();
  };
  el('abrir-nascimento').addEventListener('click', () => mostrarNascimento(true));
  el('fechar-nascimento').addEventListener('click', () => mostrarNascimento(false));
  el('restaurar-nascimento').addEventListener('click', () => {
    for (const { name } of ajustesDeGoblins) configuracoes.mudar(name, PADRAO[name]);
  });

  // Reage já ao encostar: com o outro dedo na alavanca, o navegador não gera clique.
  const pausar = el('pausar');
  pausar.addEventListener('pointerdown', (evento) => {
    evento.preventDefault();
    evento.stopPropagation(); // no PC, clicar aqui não é um ataque
    aoPausar();
  });
  pausar.addEventListener('click', aoPausar);
  window.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Escape' || evento.repeat) return;
    if (!tamanhos.hidden) mostrarTamanhos(false);
    else if (!nascimento.hidden) mostrarNascimento(false);
    else if (!ajustes.hidden) mostrarAjustes(false);
    else if (painel.hidden) aoPausar();
    else if (painel.dataset.tipo === 'pausa' && !botao.closest('[inert]')) botao.click(); // travado enquanto atualiza
  });

  // Mostra os controles de toque em telas de toque ou assim que alguém encostar o dedo.
  // Basta uma vez: mexer na página a cada toque pesa em celulares simples.
  let toque = false;
  const usarToque = () => {
    toque = true;
    document.body.classList.add('toque');
  };
  const aoTocar = (evento) => {
    if (evento.pointerType !== 'touch') return;
    window.removeEventListener('pointerdown', aoTocar);
    usarToque();
  };
  if (window.matchMedia('(pointer: coarse)').matches) usarToque();
  else window.addEventListener('pointerdown', aoTocar);

  let fimDoAviso = 0;
  return {
    // Um recado curto, que some sozinho.
    avisar(texto) {
      clearTimeout(fimDoAviso);
      el('aviso').hidden = false;
      el('aviso').textContent = texto;
      fimDoAviso = setTimeout(() => { el('aviso').hidden = true; }, 4000);
    },
    usaToque: () => toque,
    ajustandoTamanho: () => !tamanhos.hidden,
    mostrarVida(vida, maxima) {
      const barra = el('vida');
      // Equipar ou pôr pontos muda a vida máxima: isso não é dano, e a barra só se ajusta, sem animação.
      const mudouMaxima = maxima !== maximaAtual;
      barra.classList.toggle('sem-animar', mudouMaxima);
      barra.setAttribute('aria-valuenow', vida);
      barra.setAttribute('aria-valuemax', maxima);
      barra.classList.toggle('baixa', vida <= maxima * 0.3);
      for (const parte of ['vida-cheia', 'vida-rastro']) el(parte).style.transform = `scaleX(${vida / maxima})`;
      pintarNumero(el('vida-texto'), `${vida} / ${maxima}`);
      pintarCoracao(el('coracao'), feridasDoCoracao(vida, maxima));
      if (vida < vidaAtual && !mudouMaxima && !configuracoes.valores.poucaAnimacao && !menosMovimento.matches) {
        el('coracao').animate({ transform: ['scale(1)', 'scale(1.35)', 'scale(.9)', 'scale(1)'] }, 380);
        el('vida').animate({ transform: ['none', 'translateX(-4px)', 'translateX(3px)', 'translateX(-2px)', 'none'] }, 260);
      }
      vidaAtual = vida;
      maximaAtual = maxima;
    },
    // `parte` vai de 0 a 1: quanto do nível já foi feito.
    mostrarXp(nivel, parte) {
      const barra = el('xp');
      barra.setAttribute('aria-valuemax', 100);
      barra.setAttribute('aria-valuenow', Math.floor(parte * 100));
      barra.setAttribute('aria-valuetext', `Nível ${nivel}, ${Math.floor(parte * 100)}% para o próximo`);
      el('xp-cheio').style.transform = `scaleX(${parte})`;
      const numero = el('nivel');
      if (numero.textContent === String(nivel)) return;
      const subiu = nivel > Number(numero.textContent) && numero.textContent;
      pintarNivel(numero, nivel);
      if (subiu && !configuracoes.valores.poucaAnimacao && !menosMovimento.matches) {
        numero.animate({ transform: ['scale(1)', 'scale(1.7)', 'scale(1)'] }, 400);
      }
    },
    // `item` é a arma que entra ao trocar; null esconde o botão.
    mostrarTroca(item) {
      const trocar = el('trocar');
      trocar.hidden = !item;
      if (!item || trocar.dataset.item === item) return;
      trocar.dataset.item = item;
      trocar.setAttribute('aria-label', `Trocar para ${ITENS[item].nome}`);
      trocar.replaceChildren(criarIcone(iconeDe(item)));
    },
    mostrarGoblins(quantos) {
      el('goblins').setAttribute('aria-label', `Goblins: ${quantos}`);
      pintarContador(el('contador'), quantos);
    },
    mostrarFps(fps) {
      el('fps').textContent = `${fps} FPS`;
    },
    mostrarPainel(tipo) {
      el('carregando')?.remove(); // o primeiro painel só aparece com o jogo pronto
      const { titulo, texto, botao: rotulo } = PAINEIS[tipo];
      el('titulo-painel').textContent = titulo;
      el('texto-painel').textContent = texto;
      botao.textContent = rotulo;
      // Depois de vencer e continuar, a pausa é o caminho para começar outra partida.
      if (tipo === 'vitoria') venceu = true;
      recomecar.hidden = !(tipo === 'vitoria' || (tipo === 'pausa' && venceu));
      painel.dataset.tipo = tipo;
      document.body.classList.toggle('tela-inicial', tipo === 'inicio');
      painel.hidden = false;
      const semEspera = tipo === 'inicio' || tipo === 'pausa';
      botao.disabled = recomecar.disabled = !semEspera;
      clearTimeout(espera);
      espera = setTimeout(() => {
        botao.disabled = recomecar.disabled = false;
        botao.focus();
      }, semEspera ? 0 : ESPERA_BOTAO);
    },
  };
}
