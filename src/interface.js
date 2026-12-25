// Barra de vida, contador e painéis em HTML, por cima do jogo.
import { PADRAO, TAMANHO } from './configuracoes.js';

const ESPERA_BOTAO = 600; // evita reiniciar sem querer ao apertar atacar na hora da derrota

const PAINEIS = {
  inicio: { titulo: 'Jogo RPG', texto: 'Goblins tomaram as ruínas e as estradas. Derrote todos.', botao: 'Jogar' },
  pausa: { titulo: 'Pausa', texto: 'A partida está parada. Nada acontece até você continuar.', botao: 'Continuar' },
  derrota: { titulo: 'Você caiu', texto: 'Recue quando aparecer o "!" sobre o goblin: é o aviso do golpe.', botao: 'Tentar de novo' },
  vitoria: { titulo: 'Vitória', texto: 'Todos os goblins foram derrotados.', botao: 'Jogar de novo' },
};

export function criarInterface({ configuracoes, aoConfirmar, aoPausar }) {
  const el = (id) => document.getElementById(id);
  const painel = el('painel');
  const botao = el('botao-painel');
  let espera = 0;

  // Tecla segurada não vira clique repetido.
  botao.addEventListener('keydown', (evento) => { if (evento.repeat) evento.preventDefault(); });
  botao.addEventListener('click', () => {
    painel.hidden = true;
    document.body.classList.remove('tela-inicial');
    botao.blur();
    aoConfirmar(painel.dataset.tipo);
  });

  // Tela de configurações: troca de lugar com o menu que a abriu, para o foco nunca ir para trás dela.
  const ajustes = el('configuracoes');
  const abrir = el('abrir-configuracoes');
  const aplicarVisiveis = () => {
    el('fps').hidden = !configuracoes.valores.mostrarFps;
    el('opcao-direcional').hidden = !configuracoes.valores.diagnostico;
  };
  const guias = [...ajustes.querySelectorAll('[role="tab"]')];
  const escolherGuia = (escolhida) => {
    for (const guia of guias) {
      const ativa = guia === escolhida;
      guia.setAttribute('aria-selected', ativa);
      guia.tabIndex = ativa ? 0 : -1; // no teclado, as setas trocam de guia
      el(guia.getAttribute('aria-controls')).hidden = !ativa;
    }
  };
  guias.forEach((guia, i) => {
    guia.addEventListener('click', () => escolherGuia(guia));
    guia.addEventListener('keydown', ({ key }) => {
      const passo = { ArrowRight: 1, ArrowLeft: -1 }[key];
      if (!passo) return;
      const outra = guias[(i + passo + guias.length) % guias.length];
      escolherGuia(outra);
      outra.focus();
    });
  });
  const mostrarAjustes = (aberta) => {
    ajustes.hidden = !aberta;
    painel.hidden = aberta;
    (aberta ? el('fechar-configuracoes') : abrir).focus();
  };
  for (const opcao of ajustes.querySelectorAll('input')) {
    opcao.checked = configuracoes.valores[opcao.name];
    opcao.addEventListener('change', () => configuracoes.mudar(opcao.name, opcao.checked));
  }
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
    else if (!ajustes.hidden) mostrarAjustes(false);
    else if (painel.hidden) aoPausar();
    else if (painel.dataset.tipo === 'pausa') botao.click();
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

  return {
    usaToque: () => toque,
    ajustandoTamanho: () => !tamanhos.hidden,
    mostrarVida(vida, maxima) {
      const barra = el('vida');
      barra.setAttribute('aria-valuenow', vida);
      barra.setAttribute('aria-valuemax', maxima);
      barra.classList.toggle('baixa', vida <= maxima * 0.3);
      el('vida-cheia').style.width = `${(vida / maxima) * 100}%`;
      el('vida-texto').textContent = `${vida} / ${maxima}`;
    },
    mostrarGoblins(restantes) {
      el('goblins').textContent = `Goblins: ${restantes}`;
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
      painel.dataset.tipo = tipo;
      document.body.classList.toggle('tela-inicial', tipo === 'inicio');
      painel.hidden = false;
      const semEspera = tipo === 'inicio' || tipo === 'pausa';
      botao.disabled = !semEspera;
      clearTimeout(espera);
      espera = setTimeout(() => {
        botao.disabled = false;
        botao.focus();
      }, semEspera ? 0 : ESPERA_BOTAO);
    },
  };
}
