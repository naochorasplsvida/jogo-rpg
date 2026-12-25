import Phaser from 'phaser';
import { criarTexturas, pintarChao } from '../arte.js';
import { TILE, lerMapa } from '../regras/mapa.js';
import { calcularDistancias, caminhoLivre, proximoPasso, tileEm } from '../regras/navegacao.js';
import {
  GOBLIN, HEROI, atordoar, criarGoblin, criarLutador, golpeAcerta, pensarGoblin, sofrerDano,
} from '../regras/combate.js';

const CORPO = { largura: 10, altura: 8, x: 3, y: 8 }; // só os pés colidem
const FOLGA = 5;
const DURACAO_GOLPE = 150;
const QUADRADOS_VISIVEIS = 12; // no lado menor da tela

export default class CenaJogo extends Phaser.Scene {
  constructor() {
    super('jogo');
  }

  init() {
    this.agora = 0; // relógio próprio: para junto com o jogo
    this.fase = 'espera'; // espera, jogando ou fim
    this.goblins = [];
    this.tileDoHeroi = null;
    this.direcao = { x: 0, y: 1 };
    this.proximoAtaque = 0;
    this.miraAte = 0;
    this.entrada = this.registry.get('entrada');
    this.interface = this.registry.get('interface');
    this.menosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  create() {
    this.mapa = lerMapa();
    if (!this.textures.exists('chao')) {
      criarTexturas(this);
      pintarChao(this, 'chao', this.mapa);
    }
    this.criarCenario();

    this.heroi = this.criarPersonagem('heroi', this.mapa.heroi);
    this.heroi.lutador = criarLutador(HEROI.vida);
    this.espada = this.add.image(0, 0, 'espada').setOrigin(0, 0.5).setVisible(false);

    this.goblins = this.mapa.goblins.map((posicao) => {
      const goblin = this.criarPersonagem('goblin', posicao);
      goblin.lutador = criarGoblin();
      goblin.empurrao = { x: 0, y: 0, ate: 0 };
      return goblin;
    });
    this.physics.add.collider([this.heroi, ...this.goblins], this.obstaculos);
    this.physics.add.collider(this.goblins, this.goblins);

    this.avisos = this.add.graphics().setDepth(10000);
    this.faiscas = this.add.particles(0, 0, 'pixel', {
      speed: { min: 25, max: 80 }, lifespan: 380, scale: { start: 1, end: 0 }, emitting: false,
    }).setDepth(9999);

    this.configurarCamera();
    this.interface.mostrarVida(HEROI.vida, HEROI.vida);
    this.interface.mostrarGoblins(this.goblins.length);
  }

  comecar() {
    this.fase = 'jogando';
    this.entrada.ligar();
  }

  criarCenario() {
    const { largura, altura, celulas, solido } = this.mapa;
    this.add.image(0, 0, 'chao').setOrigin(0).setDepth(-1);
    celulas.forEach((linha, y) => linha.forEach((letra, x) => {
      if (letra !== 'T') return;
      const base = (y + 1) * TILE;
      this.add.image((x + 0.5) * TILE, base, 'arvore').setOrigin(0.5, 1).setDepth(base - 3);
    }));

    // Camada invisível, usada só para as colisões.
    const dados = celulas.map((linha, y) => linha.map((_, x) => (solido(x, y) ? 0 : -1)));
    const mapaColisao = this.make.tilemap({ data: dados, tileWidth: TILE, tileHeight: TILE });
    this.obstaculos = mapaColisao.createLayer(0, mapaColisao.addTilesetImage('chao'));
    this.obstaculos.setCollision(0).setVisible(false);
    this.physics.world.setBounds(0, 0, largura * TILE, altura * TILE);
  }

  criarPersonagem(tipo, { x, y }) {
    const sombra = this.add.ellipse(x, y, 11, 5, 0x14101c, 0.35).setDepth(0);
    // A posição do mapa é a dos pés; o desenho fica acima dela.
    const personagem = this.physics.add.sprite(x, y - 4, `${tipo}-frente-0`);
    personagem.body.setSize(CORPO.largura, CORPO.altura, false).setOffset(CORPO.x, CORPO.y);
    return Object.assign(personagem, { tipo, sombra, lado: 'frente', piscarAte: 0 });
  }

  configurarCamera() {
    const camera = this.cameras.main;
    const ajustar = () => {
      const menorLado = Math.min(this.scale.width, this.scale.height);
      camera.setZoom(Math.max(2, Math.floor(menorLado / (QUADRADOS_VISIVEIS * TILE))));
    };
    ajustar();
    camera.setBounds(0, 0, this.mapa.largura * TILE, this.mapa.altura * TILE);
    camera.startFollow(this.heroi, true, 0.15, 0.15);
    // A escala vive mais que a cena: sem remover, um ouvinte se somaria a cada reinício.
    this.scale.on(Phaser.Scale.Events.RESIZE, ajustar);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, ajustar);
    });
  }

  update(_tempo, delta) {
    this.agora += Math.min(delta, 50);
    if (this.fase === 'jogando') {
      this.moverHeroi();
      if (this.entrada.querAtacar() && this.agora >= this.proximoAtaque) this.atacar();
      this.atualizarGoblins();
    }
    this.desenhar();
  }

  moverHeroi() {
    const { x, y } = this.entrada.direcao();
    this.heroi.setVelocity(x * HEROI.velocidade, y * HEROI.velocidade);
    const andando = Boolean(x || y);
    // Durante o golpe, o herói continua virado para onde mirou, mesmo andando.
    if (andando && this.agora >= this.miraAte) this.direcao = { x, y };
    this.animar(this.heroi, andando, this.direcao);
  }

  atacar() {
    this.entrada.ataqueFeito();
    this.proximoAtaque = this.agora + HEROI.esperaAtaque;
    const origem = pes(this.heroi);
    const mira = this.entrada.mira();
    if (mira) {
      const { x, y } = this.cameras.main.getWorldPoint(mira.x, mira.y);
      this.direcao = { x: x - this.heroi.x, y: y - this.heroi.y };
      this.miraAte = this.agora + DURACAO_GOLPE;
      this.animar(this.heroi, this.heroi.body.velocity.lengthSq() > 0, this.direcao);
    }
    const angulo = Math.atan2(this.direcao.y, this.direcao.x);
    this.girarEspada(angulo);

    for (const goblin of [...this.goblins]) {
      const alvo = pes(goblin);
      if (!golpeAcerta(origem, angulo, alvo, HEROI) || !caminhoLivre(this.mapa, origem, alvo)) continue;
      if (sofrerDano(goblin.lutador, HEROI.dano, this.agora)) this.ferirGoblin(goblin, origem, alvo);
    }
  }

  girarEspada(angulo) {
    const meio = HEROI.abertura / 2;
    this.tweens.killTweensOf(this.espada);
    this.espada.setVisible(true).setRotation(angulo - meio);
    this.tweens.add({
      targets: this.espada,
      rotation: angulo + meio,
      duration: DURACAO_GOLPE,
      ease: 'Cubic.easeOut',
      onComplete: () => this.espada.setVisible(false),
    });
  }

  ferirGoblin(goblin, origem, alvo) {
    this.faiscas.setParticleTint(0x7cb342);
    this.faiscas.explode(8, goblin.x, goblin.y);
    if (goblin.lutador.vida <= 0) {
      this.derrotarGoblin(goblin);
      return;
    }
    atordoar(goblin.lutador, this.agora);
    goblin.piscarAte = this.agora + 90;
    const distancia = Math.hypot(alvo.x - origem.x, alvo.y - origem.y) || 1;
    goblin.empurrao = {
      x: ((alvo.x - origem.x) / distancia) * 120,
      y: ((alvo.y - origem.y) / distancia) * 120,
      ate: this.agora + 110,
    };
  }

  derrotarGoblin(goblin) {
    this.goblins.splice(this.goblins.indexOf(goblin), 1);
    this.interface.mostrarGoblins(this.goblins.length);
    goblin.sombra.destroy();
    goblin.disableBody(false, false);
    goblin.anims.stop();
    this.tweens.add({
      targets: goblin, alpha: 0, angle: 90, duration: 350, onComplete: () => goblin.destroy(),
    });
    if (this.goblins.length === 0) this.terminar('vitoria');
  }

  atualizarGoblins() {
    const alvo = pes(this.heroi);
    const tile = tileEm(alvo);
    if (tile.x !== this.tileDoHeroi?.x || tile.y !== this.tileDoHeroi?.y) {
      this.tileDoHeroi = tile;
      this.distancias = calcularDistancias(this.mapa, alvo);
    }

    for (const goblin of this.goblins) {
      const origem = pes(goblin);
      const visao = {
        distancia: Math.hypot(alvo.x - origem.x, alvo.y - origem.y),
        ve: caminhoLivre(this.mapa, origem, alvo),
      };
      if (pensarGoblin(goblin.lutador, visao, this.agora) && visao.ve && visao.distancia <= GOBLIN.alcance) {
        this.ferirHeroi();
        if (this.fase !== 'jogando') return;
      }
      this.moverGoblin(goblin, origem, alvo);
    }
  }

  moverGoblin(goblin, origem, alvo) {
    if (this.agora < goblin.empurrao.ate) {
      goblin.setVelocity(goblin.empurrao.x, goblin.empurrao.y);
      return;
    }
    let destino = null;
    if (goblin.lutador.estado === 'perseguindo') {
      destino = caminhoLivre(this.mapa, origem, alvo, FOLGA)
        ? alvo
        : proximoPasso(this.mapa, this.distancias, origem);
    }
    const dx = destino ? destino.x - origem.x : 0;
    const dy = destino ? destino.y - origem.y : 0;
    const distancia = Math.hypot(dx, dy);
    if (distancia < 1) {
      goblin.setVelocity(0, 0);
      this.animar(goblin, false);
      return;
    }
    goblin.setVelocity((dx / distancia) * GOBLIN.velocidade, (dy / distancia) * GOBLIN.velocidade);
    this.animar(goblin, true, { x: dx, y: dy });
  }

  ferirHeroi() {
    const { lutador } = this.heroi;
    if (!sofrerDano(lutador, GOBLIN.dano, this.agora, HEROI.invulneravel)) return;
    this.interface.mostrarVida(lutador.vida, lutador.vidaMaxima);
    this.heroi.piscarAte = this.agora + 120;
    this.faiscas.setParticleTint(0xb3263a);
    this.faiscas.explode(10, this.heroi.x, this.heroi.y);
    if (!this.menosMovimento) this.cameras.main.shake(120, 0.006);
    if (lutador.vida <= 0) this.terminar('derrota');
  }

  terminar(resultado) {
    this.fase = 'fim';
    this.entrada.desligar();
    for (const personagem of [this.heroi, ...this.goblins]) {
      personagem.setVelocity(0, 0);
      this.animar(personagem, false);
    }
    if (resultado === 'derrota') this.heroi.setAngle(90);
    this.interface.mostrarPainel(resultado);
  }

  // Sem direção, o personagem continua virado para onde estava.
  animar(personagem, andando, direcao) {
    if (direcao) {
      const { x, y } = direcao;
      if (Math.abs(x) >= Math.abs(y)) personagem.lado = 'lado';
      else personagem.lado = y < 0 ? 'costas' : 'frente';
      personagem.setFlipX(personagem.lado === 'lado' && x < 0);
    }
    if (!andando) {
      personagem.anims.stop();
      personagem.setTexture(`${personagem.tipo}-${personagem.lado}-0`);
      return;
    }
    personagem.play(`${personagem.tipo}-${personagem.lado}-andar`, true);
  }

  // Tudo que depende da posição atual: sombras, ordem de desenho, espada e avisos.
  desenhar() {
    for (const personagem of [this.heroi, ...this.goblins]) {
      const { x, y } = pes(personagem);
      personagem.sombra.setPosition(x, y + 3);
      personagem.setDepth(y);
      if (this.agora < personagem.piscarAte) {
        personagem.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      } else {
        personagem.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      }
    }
    const protegido = this.fase === 'jogando' && this.agora < this.heroi.lutador.protegidoAte;
    this.heroi.setAlpha(protegido && Math.floor(this.agora / 80) % 2 ? 0.45 : 1);
    this.espada.setPosition(
      this.heroi.x + Math.cos(this.espada.rotation) * 7,
      this.heroi.y + 2 + Math.sin(this.espada.rotation) * 7,
    ).setDepth(this.heroi.depth + (Math.sin(this.espada.rotation) < 0 ? -0.5 : 0.5));

    this.avisos.clear();
    for (const { x, y, lutador } of this.goblins) {
      const esquerda = Math.round(x) - 7;
      const topo = Math.round(y) - 11;
      if (lutador.vida < lutador.vidaMaxima) {
        this.avisos.fillStyle(0x1a1423).fillRect(esquerda, topo, 14, 3);
        this.avisos.fillStyle(0xd8404f);
        this.avisos.fillRect(esquerda + 1, topo + 1, (12 * lutador.vida) / lutador.vidaMaxima, 1);
      }
      if (lutador.estado === 'preparando' && this.fase === 'jogando') {
        this.avisos.fillStyle(0x1a1423).fillRect(esquerda + 5, topo - 9, 4, 9);
        this.avisos.fillStyle(0xffd84d).fillRect(esquerda + 6, topo - 8, 2, 4);
        this.avisos.fillRect(esquerda + 6, topo - 3, 2, 2);
      }
    }
  }
}

// Posição dos pés, usada em distâncias, caminhos e ordem de desenho.
function pes(personagem) {
  return { x: personagem.x, y: personagem.y + 4 };
}
