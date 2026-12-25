import Phaser from 'phaser';
import './estilo.css';
import CenaJogo from './cenas/CenaJogo.js';
import { criarEntrada } from './entrada.js';
import { medirFps } from './fps.js';
import { criarInterface } from './interface.js';

const entrada = criarEntrada({
  zonaMover: document.getElementById('zona-mover'),
  alavanca: document.getElementById('alavanca'),
  botaoAtacar: document.getElementById('atacar'),
});

let jaJogou = false;
const interfaceDoJogo = criarInterface(() => {
  const cena = jogo.scene.getScene('jogo');
  if (jaJogou) {
    cena.events.once(Phaser.Scenes.Events.CREATE, () => cena.comecar());
    cena.scene.restart();
  } else {
    jaJogou = true;
    cena.comecar();
  }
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
  scene: [CenaJogo],
  callbacks: {
    preBoot: ({ registry }) => {
      registry.set('entrada', entrada);
      registry.set('interface', interfaceDoJogo);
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
