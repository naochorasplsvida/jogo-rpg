// Painel temporário para descobrir de onde vêm as quedas de FPS no celular. Desligado, nada aqui roda:
// os ouvintes só existem enquanto a opção está ligada.
import Phaser from 'phaser';

const INTERVALO = 500;
export const DURACAO = 10_000; // o teste para sozinho, para o print não entrar na medida
const EVENTOS = ['pointerdown', 'pointermove'];
const ESCUTA = { capture: true, passive: true };
// Para o FPS o pior é o menor valor; para o resto, o maior.
const LINHAS = [
  ['fps', 'FPS', Math.min],
  ['espera', 'Entre imagens (ms)', Math.max],
  ['trabalho', 'Dentro do jogo (ms)', Math.max],
  ['toques', 'Eventos de toque', Math.max],
  ['atraso', 'Atraso do toque (ms)', Math.max],
];

export function criarDiagnostico(jogo, configuracoes) {
  const { PRE_STEP, POST_RENDER, VISIBLE } = Phaser.Core.Events;
  let painel = null;
  let agora; // medidas do meio segundo atual
  let piores;
  let inicioTrecho;
  let inicioTeste;
  let inicioImagem;

  const novoTrecho = () => {
    agora = { imagens: 0, espera: 0, trabalho: 0, toques: 0, atraso: 0 };
    inicioTrecho = performance.now();
  };
  const zerar = () => {
    piores = {};
    inicioTeste = performance.now();
    novoTrecho();
    painel.dataset.estado = 'medindo';
    for (const [nome] of LINHAS) escrever(nome, '–', '–');
    escreverEstado(DURACAO);
  };
  const escrever = (nome, atual, pior) => {
    const [celulaAtual, celulaPior] = painel.querySelectorAll(`[data-nome="${nome}"] td`);
    celulaAtual.textContent = atual;
    if (pior !== undefined) celulaPior.textContent = pior;
  };
  const escreverEstado = (falta) => {
    const teste = falta > 0 ? `Medindo: ${Math.ceil(falta / 1000)} s` : 'Pronto: tire o print';
    const direcional = configuracoes.valores.esconderDirecional ? 'escondido' : 'visível';
    painel.querySelector('p').textContent = `${teste} · direcional ${direcional}`;
  };

  const aoComecarImagem = () => {
    const instante = performance.now();
    if (inicioImagem) agora.espera = Math.max(agora.espera, instante - inicioImagem);
    inicioImagem = instante;
  };
  const aoTerminarImagem = () => {
    const instante = performance.now();
    if (!inicioImagem) return; // ligado no meio de uma imagem
    agora.imagens++;
    agora.trabalho = Math.max(agora.trabalho, instante - inicioImagem);
    if (instante - inicioTrecho < INTERVALO) return;

    const valores = { ...agora, fps: (agora.imagens * 1000) / (instante - inicioTrecho) };
    const medindo = painel.dataset.estado === 'medindo';
    for (const [nome, , escolher] of LINHAS) {
      const valor = Math.round(valores[nome]);
      if (medindo) piores[nome] = piores[nome] === undefined ? valor : escolher(piores[nome], valor);
      escrever(nome, valor, medindo ? piores[nome] : undefined);
    }
    if (medindo) {
      const falta = DURACAO - (instante - inicioTeste);
      if (falta <= 0) painel.dataset.estado = 'pronto';
      escreverEstado(falta);
    }
    novoTrecho();
  };
  const aoTocar = (evento) => {
    agora.toques++;
    agora.atraso = Math.max(agora.atraso, performance.now() - evento.timeStamp);
  };
  // O tempo com o jogo escondido não é uma queda.
  const aoVoltar = () => {
    inicioImagem = 0;
    novoTrecho();
  };

  const ligar = () => {
    painel = document.createElement('div');
    painel.id = 'diagnostico';
    painel.innerHTML = `<table><thead><tr><th></th><th>Agora</th><th>Pior</th></tr></thead><tbody>${
      LINHAS.map(([nome, rotulo]) => `<tr data-nome="${nome}"><th>${rotulo}</th><td></td><td></td></tr>`).join('')
    }</tbody></table><p></p><button type="button" tabindex="-1">Zerar</button>`;
    painel.querySelector('button').addEventListener('pointerdown', (evento) => {
      evento.preventDefault();
      evento.stopPropagation(); // no PC, clicar aqui não é um ataque
      zerar();
    });
    document.getElementById('pausar').before(painel);
    inicioImagem = 0;
    zerar();
    jogo.events.on(PRE_STEP, aoComecarImagem);
    jogo.events.on(POST_RENDER, aoTerminarImagem);
    jogo.events.on(VISIBLE, aoVoltar);
    for (const tipo of EVENTOS) window.addEventListener(tipo, aoTocar, ESCUTA);
  };
  const desligar = () => {
    jogo.events.off(PRE_STEP, aoComecarImagem);
    jogo.events.off(POST_RENDER, aoTerminarImagem);
    jogo.events.off(VISIBLE, aoVoltar);
    for (const tipo of EVENTOS) window.removeEventListener(tipo, aoTocar, ESCUTA);
    painel.remove();
    painel = null;
  };

  const aplicar = () => {
    const { diagnostico, esconderDirecional } = configuracoes.valores;
    document.body.classList.toggle('sem-direcional', diagnostico && esconderDirecional);
    if (diagnostico && !painel) ligar();
    else if (!diagnostico && painel) desligar();
    else if (painel) zerar(); // trocar o direcional começa outra medida
  };
  configuracoes.aoMudar((nome) => { if (nome === 'diagnostico' || nome === 'esconderDirecional') aplicar(); });
  aplicar();
}
