import Phaser from 'phaser';
import './estilo.css';
import CenaJogo from './cenas/CenaJogo.js';
import { criarConfiguracoes } from './configuracoes.js';
import { criarEntrada } from './entrada.js';
import { medirFps } from './fps.js';
import { criarInterface } from './interface.js';

const entrada = criarEntrada({
  zonaMover: document.getElementById('zona-mover'),
  alavanca: document.getElementById('alavanca'),
  botaoAtacar: document.getElementById('atacar'),
});

const configuracoes = criarConfiguracoes();
let jaJogou = false;
let refazendo = false; // a cena só recomeça na imagem seguinte ao pedido

function refazerCena() {
  if (refazendo) return;
  refazendo = true;
  const cena = jogo.scene.getScene('jogo');
  cena.events.once(Phaser.Scenes.Events.CREATE, () => { refazendo = false; });
  cena.scene.restart();
}

const interfaceDoJogo = criarInterface({
  configuracoes,
  aoConfirmar() {
    const cena = jogo.scene.getScene('jogo');
    if (jaJogou) refazerCena();
    jaJogou = true;
    if (refazendo) cena.events.once(Phaser.Scenes.Events.CREATE, () => cena.comecar());
    else cena.comecar();
  },
});
// O cenário atrás do menu já mostra como o jogo vai ficar.
configuracoes.aoMudar((nome) => { if (nome !== 'mostrarFps') refazerCena(); });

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
  scene: [CenaJogo],
  callbacks: {
    preBoot: ({ registry }) => {
      registry.set('entrada', entrada);
      registry.set('interface', interfaceDoJogo);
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

medirFps(jogo, interfaceDoJogo.mostrarFps);

// Só existe no build de teste (vite build --mode teste).
if (import.meta.env.MODE === 'teste') window.jogo = jogo;
