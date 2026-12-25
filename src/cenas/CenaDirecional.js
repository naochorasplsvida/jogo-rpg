import Phaser from 'phaser';
import { ARTE, DIRECIONAL } from '../arte.js';

// O direcional do celular. Fica em uma cena própria, por cima do jogo: assim o zoom e o tremor da
// câmera não mexem nele. É desenhado pelo jogo, e não pela página, porque mexer em uma peça da
// página com dois dedos na tela derruba o FPS em celulares simples.
export default class CenaDirecional extends Phaser.Scene {
  constructor() {
    super('direcional');
  }

  create() {
    this.entrada = this.registry.get('entrada');
    this.interface = this.registry.get('interface');
    this.opcoes = this.registry.get('configuracoes');
    this.jogo = this.scene.get('jogo');
    this.base = this.add.image(0, 0, ARTE, 'direcional').setVisible(false);
    this.pino = this.add.image(0, 0, ARTE, 'direcional-pino').setVisible(false);
    this.calcularDescanso();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.calcularDescanso, this);
  }

  // As margens da #zona-mover já descontam o entalhe e as bordas curvas da tela.
  calcularDescanso() {
    const { paddingLeft, paddingBottom } = getComputedStyle(document.getElementById('zona-mover'));
    this.descanso = {
      x: Math.round(parseFloat(paddingLeft) + 68),
      y: Math.round(this.scale.height - parseFloat(paddingBottom) - DIRECIONAL / 2),
    };
  }

  update() {
    const escondido = this.opcoes.diagnostico && this.opcoes.esconderDirecional;
    const visivel = this.interface.usaToque() && this.jogo.fase !== 'espera' && !escondido;
    this.base.setVisible(visivel);
    this.pino.setVisible(visivel);
    if (!visivel) return;
    const { centro, pino } = this.entrada.alavanca();
    const { x, y } = centro ?? this.descanso;
    this.base.setPosition(x, y);
    this.pino.setPosition(x + pino.x, y + pino.y);
  }
}
