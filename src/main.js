import Phaser from 'phaser';
import './estilo.css';
import CenaJogo from './cenas/CenaJogo.js';
import CenaDirecional from './cenas/CenaDirecional.js';
import { criarConfiguracoes } from './configuracoes.js';
import { criarDiagnostico } from './diagnostico.js';
import { criarEntrada } from './entrada.js';
import { medirFps } from './fps.js';
import { criarInstalacao, segurarVoltar } from './instalar.js';
import { criarInterface } from './interface.js';
import { criarMenu } from './menu.js';
import { criarOrientacao } from './orientacao.js';
import { criarAvisoDeVersao } from './versao.js';

const configuracoes = criarConfiguracoes();
const entrada = criarEntrada({
  zonaMover: document.getElementById('zona-mover'),
  botaoAtacar: document.getElementById('atacar'),
  botaoTrocar: document.getElementById('trocar'),
  opcoes: configuracoes.valores,
});

let pausado = false;
// Devolve false se não há partida em andamento para parar.
function pausar() {
  const cena = jogo.scene.getScene('jogo');
  if (pausado || cena.fase !== 'jogando') return false;
  pausado = true;
  entrada.desligar(); // solta a alavanca e as teclas que estavam seguras
  cena.scene.pause();
  return true;
}
const interfaceDoJogo = criarInterface({
  configuracoes,
  aoConfirmar(tipo, recomecar) {
    orientacao.aplicar();
    prenderVoltar();
    const cena = jogo.scene.getScene('jogo');
    pausado = false;
    if (recomecar) {
      cena.events.once(Phaser.Scenes.Events.CREATE, () => cena.comecar());
      cena.scene.restart();
    } else {
      if (tipo === 'pausa') cena.scene.resume();
      cena.comecar(); // na vitória, a mesma partida segue, com goblins novos aos poucos
    }
  },
  aoPausar: () => pausarComPainel(),
});
// Quem troca de aplicativo, de aba ou de janela volta para o jogo pausado, e só continua quando quiser.
const pausarComPainel = () => { if (pausar()) interfaceDoJogo.mostrarPainel('pausa'); };
// Sem a tela cheia, a tela pode girar no meio da luta.
const orientacao = criarOrientacao(configuracoes, interfaceDoJogo.avisar, pausarComPainel);
criarInstalacao(document.getElementById('instalar'), document.getElementById('texto-painel'));
criarAvisoDeVersao();
// O voltar fecha o menu do personagem, se estiver aberto, e pausa a partida.
const prenderVoltar = segurarVoltar(() => {
  menu.fechar();
  pausarComPainel();
});
window.addEventListener('blur', pausarComPainel);
window.addEventListener('pagehide', pausarComPainel);
document.addEventListener('visibilitychange', () => { if (document.hidden) pausarComPainel(); });

const menu = criarMenu({
  // A partida já está parada: sem isto, o jogo redesenharia o mesmo quadro o tempo todo atrás do menu.
  aoAbrir() {
    if (!pausar()) return false;
    jogo.pause();
    return true;
  },
  aoFechar() {
    jogo.resume();
    const cena = jogo.scene.getScene('jogo');
    pausado = false;
    cena.scene.resume();
    cena.comecar();
  },
  aoMudar: (mudanca) => jogo.scene.getScene('jogo').atualizarAtributos(mudanca),
});
// O cenário atrás do menu já mostra como o jogo vai ficar. A partida em andamento continua a mesma.
configuracoes.aoMudar((nome) => {
  if (nome === 'graficosSimples' || nome === 'poucaAnimacao') jogo.scene.getScene('jogo').aplicarOpcoes();
});

const jogo = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'jogo',
  backgroundColor: '#2f6130',
  pixelArt: true,
  banner: false,
  audio: { noAudio: true },
  input: { keyboard: false, mouse: false, touch: false }, // a entrada fica em entrada.js
  scale: { mode: Phaser.Scale.RESIZE },
  // Um passo de física por imagem: com passo fixo de 60 por segundo, telas de 90 ou 120 Hz
  // moveriam o herói em algumas imagens e em outras não.
  physics: { default: 'arcade', arcade: { fixedStep: false } },
  scene: [CenaJogo, CenaDirecional], // o direcional começa junto com o jogo e fica por cima
  callbacks: {
    preBoot: ({ registry }) => {
      registry.set('entrada', entrada);
      registry.set('interface', interfaceDoJogo);
      registry.set('menu', menu);
      registry.set('configuracoes', configuracoes.valores);
    },
    postBoot: ({ scene }) => {
      const cena = scene.getScene('jogo');
      const pronta = () => interfaceDoJogo.mostrarPainel('inicio');
      if (cena.sys.isActive()) pronta();
      else cena.events.once(Phaser.Scenes.Events.CREATE, pronta);
    },
  },
});

// A Phaser "suaviza" o tempo de cada imagem e, com FPS baixo, conta menos tempo do que passou: o jogo
// fica em câmera lenta ao abrir, ao voltar para ele e sem foco. Aqui vale o tempo real, até 100 ms por
// imagem, para uma travada longa não fazer ninguém saltar através de uma parede.
const MAIOR_PASSO = 100;
jogo.loop.smoothDelta = (tempo) => Math.min(tempo, MAIOR_PASSO);

// Com o jogo parado, o desenho é refeito uma vez quando o navegador pode ter apagado o anterior:
// tela de outro tamanho (girar o celular), volta de outra aba ou placa de vídeo reiniciada.
jogo.events.once(Phaser.Core.Events.READY, () => {
  const redesenhar = () => {
    if (!jogo.isPaused) return;
    jogo.resume();
    jogo.step(jogo.loop.time, 0);
    jogo.pause();
  };
  // Só depois que a câmera e o direcional se ajustaram ao tamanho novo.
  jogo.scale.on(Phaser.Scale.Events.RESIZE, () => queueMicrotask(redesenhar));
  jogo.events.on(Phaser.Core.Events.VISIBLE, redesenhar);
  jogo.renderer.on(Phaser.Renderer.Events.RESTORE_WEBGL, redesenhar);
});

medirFps(jogo, interfaceDoJogo.mostrarFps);
criarDiagnostico(jogo, configuracoes);

// Só existe no build de teste (vite build --mode teste).
if (import.meta.env.MODE === 'teste') window.jogo = jogo;
