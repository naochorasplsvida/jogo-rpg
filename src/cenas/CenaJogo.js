import Phaser from 'phaser';
import { ARTE, MARGEM, carregarFolhas, criarTexturas, pintarChao } from '../arte.js';
import { criarAmbiente, criarTexturasDaAgua } from '../ambiente.js';
import { criarBau } from '../bau.js';
import {
  ARCO, criarFlecha, danoNoEscudo, fazerSangrar, forcaDaCarga, lentidaoDaCarga, mapaDaFlecha, moverFlecha, sangrar,
} from '../regras/arco.js';
import {
  ARREMESSO, buscarArma, cancelarArremesso, chaoLivre, criarArremesso, decidirBusca, mirarArremesso, oQueArremessa, perceberFuga, podeArremessar,
  seguirArremesso, sortearIntervalo,
} from '../regras/arremesso.js';
import { desenharSoNaVista } from '../vista.js';
import { ALTURA_MURO, TILE, lerMapa } from '../regras/mapa.js';
import { desenhoDoSetor, setorDe } from '../regras/direcao.js';
import { PASSADA, PASSADA_HEROI, PASSADA_HEROI_LADO, avancarPassos, criarPassos } from '../regras/passos.js';
import { calcularAtributos, criarPersonagem, manterProporcao, sortearGolpe } from '../regras/atributos.js';
import { armaEmUso, armaReserva, guardarItem, trocarArma } from '../regras/itens.js';
import { danoDoGoblin, mutar, sortearMutacoes, velocidadeDoGoblin, xpDoGoblin } from '../regras/mutacoes.js';
import { XP, ganharXp, xpParaSubir } from '../regras/progresso.js';
import {
  BUSCA, SOM, atividade, buscar, cienteDoHeroi, estranhar, fugirDoLocal, gritar, ouvir, perderHeroi, receberPista, sortearPista,
} from '../regras/busca.js';
import { VISAO, blocosMaisProximos, goblinRevela } from '../regras/visao.js';
import { contornarTroncos, criarDesvio, pararNosGoblins, semInvadir } from '../regras/movimento.js';
import { calcularDistancias, caminhoLivre, proximoPasso, tileEm } from '../regras/navegacao.js';
import { AVISO, alturaDosAvisos } from '../regras/avisos.js';
import { NASCIMENTO, escolherNascimento, sortearTipo } from '../regras/nascimento.js';
import {
  CONTRA, ESCUDO, GOBLIN, HEROI, PRIMEIROS, SEM_ATORDOAR, aparar, atacaComEscudo, atordoar, atordoarHeroi, baterComEscudo,
  contraGolpearComEscudo, criarGoblin, criarLutador, escolherAlvo, estaDeFrente, golpeAcerta, olhar, pensarGoblin,
  perceberGolpe, planejarContraGolpe, reagir, seguirContraGolpe, sofrerDano,
} from '../regras/combate.js';

const CORPO = { largura: 10, altura: 8, x: 3, y: 8 }; // só os pés colidem
const FOLGA = 5;
const PEITO = 4; // a flecha voa esta altura acima dos pés
const DURACAO_GOLPE = 150;
const SOLTAR_DIAGONAL = 80;
const SUBIDA = { levelUp: 1400, maisUm: 1000 }; // quanto dura cada aviso ao subir de nível
// Deitado, o "Level UP" fica no alto, entre o contador de goblins e o FPS (em px da página, com a HUD no tamanho normal).
const NO_ALTO = { centro: 46, esquerda: 300, direita: 140 };
const LONGE = { duracao: 900, repetir: 2000 }; // com o botão segurado, o aviso só volta depois de um tempo
// Onde fica a mão direita do goblin em cada desenho, e para onde a arma aponta em repouso.
const MAOS = {
  frente: { x: -3.5, y: 4, angulo: 2.2 },
  costas: { x: 3.5, y: 4, angulo: 0.9 },
  lado: { x: 0.5, y: 4, angulo: 0.25 },
  'frente-lado': { x: -4, y: 4, angulo: 1.2 },
  'costas-lado': { x: 2.5, y: 4, angulo: 0.5 },
};
// O escudo fica preso ao outro braço, sempre do lado para onde o goblin olha. Só de costas o corpo o cobre.
const MAO_DO_ESCUDO = {
  frente: { x: 4, y: 3 }, costas: { x: -4, y: 2 }, lado: { x: 3, y: 3 },
  'frente-lado': { x: 4, y: 3 }, 'costas-lado': { x: -4, y: 2 },
};
// Defendendo, ele traz o escudo para a frente do corpo, sem tampar os dois olhos.
const ESCUDO_EM_GUARDA = {
  frente: { x: 0.5, y: 4 }, costas: { x: -5, y: 1 }, lado: { x: 5, y: 1 },
  'frente-lado': { x: 3.5, y: 3 }, 'costas-lado': { x: 5, y: 0 },
};
// De onde sai o braço de cada mão no soco. `atras`: o corpo o cobre.
const OMBROS = [
  {
    frente: { x: 4, y: 1 }, costas: { x: 4, y: 2, atras: true }, lado: { x: 2, y: 2 },
    'frente-lado': { x: 3, y: 1 }, 'costas-lado': { x: 3, y: 2, atras: true },
  },
  {
    frente: { x: -4, y: 1 }, costas: { x: -4, y: 2, atras: true }, lado: { x: 3, y: 1, atras: true },
    'frente-lado': { x: -2, y: 2 }, 'costas-lado': { x: 3, y: -1, atras: true },
  },
];
const LARGURA_DESENHO = 16; // quanto um personagem ocupa no mapa; desenhos maiores são reduzidos para caber
// Tempos da defesa: o escudo vai ao encontro da espada, é empurrado para trás e volta à guarda.
const DEFESA = { encontro: 40, recuo: 130 };
const INVESTIDA = { ida: 75, volta: 50 }; // velocidades do goblin sem arma ao socar
const GIRO_DO_ARREMESSO = Math.PI * 5; // por segundo
const LINHA_DO_AVISO = 600; // quanto dura a linha entre dois goblins, com a visão deles à mostra
const CORES_DA_ATIVIDADE = { passeando: 0xffffff, procurando: 0x7fd4ff, perseguindo: 0xff7a5c, confuso: 0xd9a6ff, arma: 0xffd84d };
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
    this.esperaAtual = HEROI.esperaAtaque; // de que tamanho é a espera em curso: muda com a arma
    this.cargaDesde = null; // quando começou a puxar o arco
    this.paradoDesde = 0; // null enquanto anda
    this.flechas = [];
    this.arremessos = []; // armas dos goblins voando ou no chão
    this.proximoArremesso = 0; // o intervalo vale para o grupo todo
    this.chamados = []; // quem avisou quem, para mostrar
    this.tocandoSemParar = false; // o último golpe foi um toque dado assim que a espera acabou
    this.venceu = false; // depois da vitória, novos goblins aparecem e ela não se repete
    this.proximoGoblin = 0;
    this.atordoamento = SEM_ATORDOAR; // o herói não anda nem ataca
    this.personagem = criarPersonagem(); // vale para a partida: uma nova começa do nível 1
    this.atributos = calcularAtributos(this.personagem);
    this.menu = this.registry.get('menu');
    this.menu.recomecar(this.personagem);
    this.nivelNaHud = this.personagem.nivel; // sobe só depois dos avisos
    this.subidaDesde = null; // quando começaram os avisos de Level UP
    this.miraAte = 0;
    this.socoAte = 0;
    this.maoDoSoco = 1; // alterna a cada soco
    this.diagonal = { x: 0, y: 0, ate: 0 }; // última direção diagonal em que andou
    this.longeAte = 0; // até quando o "Muito longe" fica sobre o herói
    this.toqueAte = 0; // até quando vale um toque dado com o goblin quase ao alcance
    this.acaoAte = 0;
    this.entrada = this.registry.get('entrada');
    this.interface = this.registry.get('interface');
    this.opcoes = this.registry.get('configuracoes'); // muda junto com a tela de configurações
    this.menosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  preload() {
    carregarFolhas(this);
  }

  create() {
    this.mapa = lerMapa();
    this.pintarArte();
    if (!this.textures.exists('agua-0')) criarTexturasDaAgua(this, this.mapa);
    this.criarCenario();

    this.heroi = this.criarPersonagem('heroi', this.mapa.heroi);
    this.heroi.lutador = criarLutador(this.atributos.vidaMaxima);
    this.mapaDaFlecha = mapaDaFlecha(this.mapa);
    this.arco = this.add.image(0, 0, ARTE, 'arco-0').setVisible(false);
    this.flechaNoArco = this.add.image(0, 0, ARTE, 'flecha').setVisible(false);
    this.espada = this.add.image(0, 0, ARTE, 'espada').setOrigin(0, 0.5).setVisible(false);
    this.braco = this.add.image(0, 0, ARTE, 'braco').setOrigin(0, 0.5).setVisible(false);

    this.goblins = this.mapa.goblins.map((posicao, i) => this.criarGoblin(posicao, PRIMEIROS[i % PRIMEIROS.length], posicao));
    this.physics.add.collider(this.heroi, this.obstaculos);
    // A lista é a mesma a partida toda: quem entra nela depois também colide.
    this.physics.add.collider(this.goblins, this.obstaculos);
    this.physics.add.collider(this.goblins, this.goblins);
    // Depois de todas as colisões: um goblin empurrado por outro não entra em parede, água ou borda.
    this.physics.world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, this.segurarGoblins, this);

    this.avisos = this.add.graphics().setDepth(10000);
    this.visoes = this.add.graphics().setDepth(9998);
    this.invisivel = this.add.image(0, 0, ARTE, 'palavra-invisivel').setOrigin(0.5, 0).setDepth(10000.5).setVisible(false);
    this.longe = this.add.image(0, 0, ARTE, 'muito-longe').setOrigin(0.5, 1).setDepth(9999.5).setVisible(false);
    this.levelUp = this.add.image(0, 0, ARTE, 'level-up').setScrollFactor(0).setDepth(10002).setVisible(false);
    this.maisUm = this.add.image(0, 0, ARTE, 'mais-um').setOrigin(0.5, 1).setDepth(10001).setVisible(false);
    this.tonto = this.add.image(0, 0, ARTE, 'tonto-0').setOrigin(0.5, 1).setDepth(9999.6).setVisible(false);
    this.faiscas = this.add.particles(0, 0, ARTE, {
      frame: 'pixel',
      speed: { min: 25, max: 80 }, lifespan: 380, scale: { start: 1, end: 0 }, emitting: false,
    }).setDepth(9999);

    this.configurarCamera();
    if (!this.scene.isActive('direcional')) this.scene.launch('direcional'); // continua ao recomeçar
    this.interface.mostrarVida(this.atributos.vidaMaxima, this.atributos.vidaMaxima);
    this.interface.mostrarGoblins(this.goblins.length);
    this.interface.mostrarTroca(armaReserva(this.personagem));
    this.mostrarXp();
  }

  pintarArte() {
    const { graficosSimples } = this.opcoes;
    if (this.registry.get('arteSimples') === graficosSimples) return;
    criarTexturas(this, graficosSimples, this.opcoes.tamanhoDirecional);
    pintarChao(this, 'chao', this.mapa, graficosSimples);
    this.registry.set('arteSimples', graficosSimples);
  }

  // Vale na hora, sem recomeçar: a arte é repintada nas mesmas texturas, e a partida não muda.
  aplicarOpcoes() {
    this.pintarArte();
    this.ambiente.aplicarOpcoes();
    this.bau.aplicarOpcoes();
    for (const { sombra } of [this.heroi, ...this.goblins]) sombra.setVisible(!this.opcoes.graficosSimples);
  }

  // Chamada pelo menu do personagem. `vidaNova` é a que vem cheia, de pontos novos em Constituição; no resto,
  // a vida só mantém a proporção, senão pôr e tirar um item viraria cura grátis.
  atualizarAtributos({ vidaNova = 0 } = {}) {
    this.atributos = calcularAtributos(this.personagem);
    const { lutador } = this.heroi;
    const { vidaMaxima } = this.atributos;
    manterProporcao(lutador, vidaMaxima - vidaNova);
    lutador.vida += vidaNova;
    lutador.vidaMaxima = vidaMaxima;
    this.interface.mostrarVida(lutador.vida, vidaMaxima);
    this.interface.mostrarTroca(armaReserva(this.personagem));
  }

  comecar() {
    if (this.fase === 'fim') this.proximoGoblin = this.agora + NASCIMENTO.primeiro; // continuou depois da vitória
    // Os primeiros já estão no mapa antes do Jogar; sortear só agora respeita as chances recém-escolhidas.
    if (this.fase === 'espera') for (const goblin of this.goblins) this.mutar(goblin, sortearMutacoes(this.opcoes, Boolean(goblin.escudo)));
    this.fase = 'jogando';
    this.cargaDesde = null; // o botão foi solto pela pausa, e não para atirar
    this.entrada.ligar();
  }

  criarCenario() {
    const { largura, altura, celulas, fechado } = this.mapa;
    this.add.image(-MARGEM, -MARGEM, 'chao').setOrigin(0).setDepth(-1);
    this.altos = []; // árvores e muros: ficam transparentes quando alguém passa por trás
    this.trechos = [];
    const arvores = [];
    celulas.forEach((linha, y) => linha.forEach((letra, x) => {
      const centro = (x + 0.5) * TILE;
      const base = (y + 1) * TILE;
      if (letra === 'T') {
        const tronco = this.add.image(centro, base, ARTE, 'tronco').setOrigin(0.5, 1).setDepth(base - 3);
        const copa = this.add.image(centro, base - 14, ARTE, 'copa').setOrigin(0.5, 1).setDepth(base - 2.9);
        [tronco, copa].forEach(desenharSoNaVista);
        arvores.push({ x: centro, y: base, copa });
        this.altos.push({ x: centro, meia: 17, topo: base - 52, base, imagens: [copa, tronco] });
      } else if (letra === '#') {
        const muro = (dx, dy) => celulas[y + dy]?.[x + dx] === '#';
        const vizinhos = (muro(-1, 0) ? 1 : 0) + (muro(1, 0) ? 2 : 0) + (muro(0, -1) ? 4 : 0) + (muro(0, 1) ? 8 : 0);
        const imagem = this.add.image(x * TILE, base, ARTE, `muro-${vizinhos}`).setOrigin(0, 1).setDepth(base);
        const contorno = this.add.image(x * TILE, base, ARTE, `contorno-${vizinhos}`)
          .setOrigin(0, 1).setDepth(base + 0.1).setAlpha(0);
        [imagem, contorno].forEach(desenharSoNaVista);
        // Os pedaços lado a lado formam um trecho, que acende o contorno inteiro até as portas.
        if (!muro(-1, 0)) this.trechos.push({ contornos: [], blocos: [], aberto: false });
        const trecho = this.trechos.at(-1);
        trecho.contornos.push(contorno);
        const bloco = { x: centro, meia: 12, topo: base - ALTURA_MURO, base, imagens: [imagem], trecho };
        trecho.blocos.push(bloco);
        this.altos.push(bloco);
      }
    }));
    this.ambiente = criarAmbiente(this, this.mapa, arvores, this.opcoes);
    this.bau = criarBau(this, this.mapa.bau, this.opcoes, (item) => this.receberItem(item));
    this.entrada.definirPainel(this.bau.contem);

    // Camada invisível, usada só para as colisões.
    const dados = celulas.map((linha, y) => linha.map((_, x) => (fechado(x, y) ? 0 : -1)));
    const mapaColisao = this.make.tilemap({ data: dados, tileWidth: TILE, tileHeight: TILE });
    this.obstaculos = mapaColisao.createLayer(0, mapaColisao.addTilesetImage('solido'));
    this.obstaculos.setCollision(0).setVisible(false);
    this.physics.world.setBounds(0, 0, largura * TILE, altura * TILE);
  }

  criarPersonagem(tipo, { x, y }) {
    const sombra = this.add.ellipse(x, y, 11, 5, 0x14101c, 0.35).setDepth(0).setVisible(!this.opcoes.graficosSimples);
    // A posição do mapa é a dos pés; o desenho fica acima dela.
    const personagem = this.physics.add.sprite(x, y - 4, ARTE, `${tipo}-frente-parado`);
    personagem.body.setSize(CORPO.largura, CORPO.altura, false).setOffset(CORPO.x, CORPO.y);
    this.vestir(personagem, `${tipo}-frente-parado`);
    return Object.assign(personagem, {
      tipo, sombra, lado: 'frente', piscarAte: 0, desvio: criarDesvio(), passos: criarPassos(), ultimo: { x, y: y - 4 },
    });
  }

  // Um desenho com mais pixels ocupa o mesmo espaço no mapa, e o corpo da colisão não muda.
  vestir(personagem, quadro) {
    personagem.setFrame(quadro);
    const escala = LARGURA_DESENHO / personagem.frame.width;
    if (personagem.scaleX === escala) return;
    personagem.setScale(escala);
    personagem.body.setSize(CORPO.largura / escala, CORPO.altura / escala, false)
      .setOffset(CORPO.x / escala, CORPO.y / escala).updateFromGameObject();
  }

  temDiagonais({ tipo }) {
    return this.textures.get(ARTE).has(`${tipo}-frente-lado-parado`);
  }

  criarGoblin(posicao, { arma, escudo }, casa = null) {
    const goblin = this.criarPersonagem('goblin', posicao);
    goblin.lutador = criarGoblin({ escudo, casa });
    goblin.empurrao = { x: 0, y: 0, ate: 0 };
    goblin.mutacoes = [];
    goblin.arma = this.add.image(0, 0, ARTE, arma);
    this.armar(goblin, arma);
    goblin.escudo = escudo ? this.add.image(0, 0, ARTE, 'escudo-0') : null;
    goblin.golpeDeEscudo = false; // se o ataque atual é com o escudo
    goblin.defesaAte = 0; // até quando o escudo fica erguido
    goblin.golpeAte = 0;
    goblin.livre = { x: goblin.body.x, y: goblin.body.y }; // última posição fora de paredes
    goblin.desenhoDoEscudo = 'escudo';
    return goblin;
  }

  armar(goblin, arma) {
    const punho = arma === 'punho';
    goblin.nomeArma = arma;
    goblin.arma.setFrame(punho && goblin.mutacoes.includes('resistente') ? 'punho-resistente' : arma)
      .setOrigin(punho ? 0.5 : 0.17, 0.5); // segura pelo cabo
  }

  mutar(goblin, mutacoes) {
    goblin.mutacoes = mutacoes;
    mutar(goblin.lutador, mutacoes);
    goblin.desenhoDoEscudo = mutacoes.includes('reforcado') ? 'escudo-reforcado' : 'escudo';
    goblin.escudo?.setFrame(`${goblin.desenhoDoEscudo}-0`);
    goblin.tipo = ['goblin', ...mutacoes.filter((nome) => nome !== 'reforcado')].join('-'); // esta só muda o escudo
    if (!this.temDiagonais(goblin)) goblin.lado = goblin.lado.replace(/^(frente|costas)-lado$/, '$1');
    this.vestir(goblin, `${goblin.tipo}-${goblin.lado}-parado`);
    this.armar(goblin, goblin.nomeArma);
  }

  // Depois da vitória: um goblin de cada vez, longe do herói e fora da tela. Ele vai procurar perto de onde
  // o herói está agora e, se não o achar, passeia.
  nascerGoblins() {
    if (!this.venceu || this.fase !== 'jogando') return;
    const intervalo = this.opcoes.tempoGoblins * 1000;
    this.proximoGoblin = Math.min(this.proximoGoblin, this.agora + intervalo); // o tempo pode ter diminuído
    if (this.agora < this.proximoGoblin) return;
    this.proximoGoblin = this.agora + intervalo; // com 10 vivos, a contagem recomeça
    if (this.goblins.length >= NASCIMENTO.maximo) return;
    const { worldView } = this.cameras.main;
    const lugar = escolherNascimento(this.mapa, this.distancias, pes(this.heroi), worldView, this.goblins);
    if (!lugar) {
      this.proximoGoblin = this.agora + 1000; // nenhum lugar bom agora: tenta de novo logo
      return;
    }
    const goblin = this.criarGoblin(lugar, sortearTipo(this.opcoes));
    if (!this.opcoes.heroiInvisivel) receberPista(goblin.lutador, sortearPista(this.mapa, this.distancias, pes(this.heroi)));
    this.mutar(goblin, sortearMutacoes(this.opcoes, Boolean(goblin.escudo)));
    this.goblins.push(goblin);
    this.interface.mostrarGoblins(this.goblins.length);
  }

  configurarCamera() {
    const camera = this.cameras.main;
    const ajustar = () => {
      this.tamanhoDaHud = Number(getComputedStyle(document.documentElement).getPropertyValue('--hud')) || 1;
      const menorLado = Math.min(this.scale.width, this.scale.height);
      camera.setZoom(Math.max(2, Math.round(menorLado / (QUADRADOS_VISIVEIS * TILE))));
      camera.centerOn(this.heroi.x, this.heroi.y); // ao girar o celular, o herói já aparece no lugar
    };
    ajustar();
    camera.setBounds(
      -MARGEM, -MARGEM, this.mapa.largura * TILE + MARGEM * 2, this.mapa.altura * TILE + MARGEM * 2,
    );
    camera.startFollow(this.heroi, true, 0.15, 0.15);
    // A escala vive mais que a cena: sem remover, um ouvinte se somaria a cada reinício.
    this.scale.on(Phaser.Scale.Events.RESIZE, ajustar);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, ajustar);
    });
  }

  update(_tempo, delta) {
    this.passo = delta;
    this.agora += this.passo;
    if (this.fase === 'jogando') {
      this.moverHeroi();
      this.usarBau();
      if (this.entrada.querTrocar()) this.trocarDeArma();
      if (this.agora < this.atordoamento.ate) {
        this.entrada.ataqueFeito(); // toques durante o atordoamento não ficam guardados
      } else if (this.cargaDesde !== null) {
        this.usarArco();
      } else if (this.agora >= this.proximoAtaque) {
        if (this.entrada.querAtacar() || this.agora < this.toqueAte) this.atacar();
      } else if (this.proximoAtaque - this.agora > HEROI.toqueAntecipado) {
        this.entrada.ataqueFeito(); // cedo demais: este toque não fica guardado
      }
      if (this.fase === 'jogando') this.moverFlechas();
      if (this.fase === 'jogando') this.moverArremessos();
      if (this.fase === 'jogando') this.sangrarGoblins();
      if (this.fase === 'jogando') this.atualizarGoblins(); // um contra-golpe pode ter derrubado o herói
      this.nascerGoblins();
      this.atualizarSubida();
    }
    this.ambiente.atualizar(this.agora, this.passo);
    this.desenhar();
  }

  // Toda velocidade passa por aqui, para ninguém travar nem entrar em um tronco.
  mover(personagem, x, y) {
    const { center } = personagem.body;
    const dt = Math.max(this.passo, 17) / 1000;
    let v = contornarTroncos(center, { x, y }, this.mapa.troncos, dt, personagem.desvio);
    if (personagem === this.heroi) v = pararNosGoblins(center, v, this.goblins.map(({ body }) => body.center), dt);
    personagem.setVelocity(v.x, v.y);
  }

  // Com a tecla E ou um toque no baú. A partida não para com o menu dele aberto. De longe, com o ponto à vista, só avisa que falta chegar perto.
  usarBau() {
    const origem = pes(this.heroi);
    this.bau.atualizar(origem, this.entrada.dedoNoPainel());
    const { tecla, toque } = this.entrada.interacao();
    if (!tecla && !(toque && this.bau.tocado(toque))) return;
    if (this.bau.tentarAbrir(origem) === 'longe') this.longeAte = this.agora + LONGE.duracao;
  }

  // A espera do último golpe continua valendo: trocar não serve para atacar mais rápido.
  trocarDeArma() {
    if (!trocarArma(this.personagem)) return;
    this.toqueAte = 0;
    this.longeAte = 0;
    this.cargaDesde = null;
    this.atualizarAtributos();
    this.mostrarItem(armaEmUso(this.personagem));
  }

  // O item sobe por um instante sobre o herói.
  mostrarItem(item) {
    this.itemMostrado?.destroy();
    const calmo = this.opcoes.poucaAnimacao || this.menosMovimento;
    const icone = this.add.image(0, -10, ARTE, `item-${item}`).setOrigin(0.5, 1).setDepth(9999.8);
    this.itemMostrado = icone;
    const seguir = () => icone.setPosition(Math.round(this.heroi.x), Math.round(this.heroi.y - 10 - (calmo ? 0 : 5 * icone.parte)));
    icone.parte = 0;
    seguir();
    this.tweens.add({
      targets: icone, parte: 1, alpha: { from: 1, to: 0 }, ease: 'Cubic.easeIn', duration: 700, onUpdate: seguir,
      onComplete: () => icone.destroy(),
    });
  }

  // Devolve false se não há lugar no inventário.
  receberItem(item) {
    if (!guardarItem(this.personagem, item)) return false;
    this.menu.marcarItemNovo();
    this.mostrarItem(item);
    return true;
  }

  segurarGoblins() {
    for (const goblin of this.goblins) {
      const { body } = goblin;
      const { x, y } = semInvadir(body.position, goblin.livre, body, this.mapa.fechado);
      body.position.set(x, y);
      body.updateCenter();
      goblin.livre = { x, y };
    }
  }

  // Ninguém solta duas teclas no mesmo instante. Por um momento, passar da diagonal para uma direção
  // reta vizinha não conta, e assim o herói para virado para a diagonal em que andava.
  soltandoDiagonal(x, y) {
    if (!x && !y) return false;
    if (setorDe(x, y) % 2) {
      this.diagonal = { x, y, ate: this.agora + SOLTAR_DIAGONAL };
      return false;
    }
    const { diagonal } = this;
    return this.agora < diagonal.ate && x * diagonal.x + y * diagonal.y > 0;
  }

  moverHeroi() {
    const { x, y } = this.agora < this.atordoamento.ate ? { x: 0, y: 0 } : this.entrada.direcao();
    const velocidade = this.atributos.velocidade * lentidaoDaCarga(this.forcaDoArco());
    this.mover(this.heroi, x * velocidade, y * velocidade);
    const andando = Boolean(x || y);
    this.paradoDesde = andando ? null : this.paradoDesde ?? this.agora;
    // Durante o golpe, o herói continua virado para onde mirou, mesmo andando.
    if (andando && this.agora >= this.miraAte && !this.soltandoDiagonal(x, y)) this.direcao = { x, y };
    this.animar(this.heroi, andando, this.direcao);
  }

  forcaDoArco() {
    return this.cargaDesde === null ? 0 : forcaDaCarga(this.agora - this.cargaDesde);
  }

  get firme() {
    return this.paradoDesde !== null && this.agora - this.paradoDesde >= ARCO.tempoParado;
  }

  // Puxa enquanto o botão está seguro e atira ao soltar. Um toque rápido sai na hora, fraco.
  usarArco() {
    this.cargaDesde ??= this.agora;
    this.entrada.ataqueFeito();
    const { direcao } = this.mirarArco();
    if (direcao) {
      this.direcao = direcao;
      this.miraAte = this.agora + DURACAO_GOLPE;
      this.animar(this.heroi, this.heroi.body.velocity.lengthSq() > 0, direcao);
    }
    if (!this.entrada.segurando()) this.atirar();
  }

  // Como em `mirar`, mas até mais longe, e só vale o goblin que a flecha alcança em linha reta.
  mirarArco() {
    const origem = pes(this.heroi);
    return this.mirar(origem, (alvo) => caminhoLivre(this.mapaDaFlecha, origem, alvo), ARCO.mira);
  }

  atirar() {
    const angulo = Math.atan2(this.direcao.y, this.direcao.x);
    const flecha = criarFlecha(pes(this.heroi), angulo, this.forcaDoArco(), this.firme, this.atributos);
    flecha.imagem = this.add.image(0, 0, ARTE, 'flecha').setRotation(flecha.angulo);
    this.posicionarFlecha(flecha);
    this.flechas.push(flecha);
    this.cargaDesde = null;
    this.proximoAtaque = this.agora + ARCO.espera;
    this.esperaAtual = ARCO.espera;
  }

  posicionarFlecha({ imagem, x, y }) {
    imagem.setPosition(x, y - PEITO).setDepth(y);
  }

  moverFlechas() {
    for (const flecha of [...this.flechas]) {
      const fim = moverFlecha(flecha, this.passo / 1000, this.goblins.map(pes), this.mapaDaFlecha);
      this.posicionarFlecha(flecha);
      if (fim === null) continue;
      this.flechas.splice(this.flechas.indexOf(flecha), 1);
      if (typeof fim === 'number') {
        flecha.imagem.destroy();
        this.acertarFlecha(flecha, this.goblins[fim]);
        if (this.fase !== 'jogando') return;
      } else { // fica espetada, ou no chão, e some
        this.tweens.add({ targets: flecha.imagem, alpha: 0, delay: 250, duration: 250, onComplete: () => flecha.imagem.destroy() });
      }
    }
  }

  arremessar(goblin, origem, alvo) {
    const { lutador, mutacoes } = goblin;
    const arma = oQueArremessa(lutador, goblin.nomeArma);
    const escudo = arma === 'escudo';
    const objeto = criarArremesso(origem, alvo, danoDoGoblin(arma, mutacoes));
    // O escudo volta para o braço com a durabilidade que tinha.
    Object.assign(objeto, { arma, dono: goblin, voando: true, someEm: Infinity, durabilidade: escudo ? lutador.escudo : 0 });
    objeto.imagem = this.add.image(0, 0, ARTE, escudo ? goblin.escudo.frame.name : arma).setRotation(escudo ? 0 : objeto.angulo);
    this.posicionarFlecha(objeto);
    this.arremessos.push(objeto);
    this.proximoArremesso = this.agora + sortearIntervalo();
    if (escudo) {
      lutador.escudo = 0;
      goblin.escudo.destroy();
      goblin.escudo = null;
      goblin.defesaAte = goblin.impactoEm = 0;
    } else this.armar(goblin, 'punho');
    goblin.golpeDeEscudo = false;
    goblin.golpeAte = this.agora + GOBLIN.golpe;
  }

  moverArremessos() {
    for (const objeto of [...this.arremessos]) {
      const { imagem, dono } = objeto;
      if (objeto.voando) {
        const fim = moverFlecha(objeto, this.passo / 1000, [pes(this.heroi)], this.mapaDaFlecha);
        if (!this.opcoes.poucaAnimacao && !this.menosMovimento) imagem.rotation += (this.passo / 1000) * GIRO_DO_ARREMESSO;
        this.posicionarFlecha(objeto);
        if (fim === null) continue;
        this.cairNoChao(objeto);
        if (fim === 0) this.ferirHeroi(objeto.dano);
        if (this.fase !== 'jogando') return;
      }
      if (objeto.someEm === Infinity && dono.lutador.buscaArma?.lugar !== objeto.lugar) objeto.someEm = this.agora + ARREMESSO.some;
      const resta = objeto.someEm - this.agora;
      imagem.setAlpha(Math.min(1, Math.max(0, resta / 500)));
      if (resta <= 0) this.tirarDoChao(objeto);
    }
  }

  // O dono decide aqui se vai buscar. Quem morreu ou desistiu a deixa no chão, e ela some.
  cairNoChao(objeto) {
    const { imagem, dono } = objeto;
    objeto.voando = false;
    objeto.lugar = chaoLivre(this.mapa, objeto);
    imagem.setPosition(objeto.lugar.x, objeto.lugar.y).setAngle(objeto.arma === 'escudo' ? 0 : 20).setDepth(objeto.lugar.y - 6);
    if (dono.lutador.vida > 0) decidirBusca(dono.lutador, objeto.lugar, this.agora);
  }

  tirarDoChao(objeto) {
    objeto.imagem.destroy();
    this.arremessos.splice(this.arremessos.indexOf(objeto), 1);
  }

  pegarDoChao(goblin) {
    const objeto = this.arremessos.find(({ lugar }) => lugar && lugar === goblin.lutador.buscaArma.lugar);
    goblin.lutador.buscaArma = null;
    if (objeto.arma === 'escudo') {
      goblin.lutador.escudo = objeto.durabilidade;
      goblin.escudo = this.add.image(0, 0, ARTE, `${goblin.desenhoDoEscudo}-0`);
      this.conferirEscudo(goblin);
    } else this.armar(goblin, objeto.arma);
    this.tirarDoChao(objeto);
  }

  // Não empurra nem interrompe o goblin: só tira vida.
  sangrarGoblins() {
    for (const goblin of [...this.goblins]) {
      const dano = sangrar(goblin.lutador, this.agora);
      if (!dano || !sofrerDano(goblin.lutador, dano, this.agora)) continue;
      this.faiscas.setParticleTint(0xb3263a);
      this.faiscas.explode(this.opcoes.poucaAnimacao ? 1 : 3, goblin.x, goblin.y + 2);
      if (goblin.lutador.vida <= 0) this.derrotarGoblin(goblin);
      if (this.fase !== 'jogando') return;
    }
  }

  // Vale a posição de onde a flecha saiu: o herói pode ter andado desde então.
  acertarFlecha({ origem, interrompe, podeSangrar, ...golpe }, goblin) {
    const { lutador } = goblin;
    const alvo = pes(goblin);
    const ciente = cienteDoHeroi(lutador);
    const { heroiInvisivel } = this.opcoes;
    if (!heroiInvisivel && Math.hypot(alvo.x - origem.x, alvo.y - origem.y) <= ESCUDO.insistencia.distancia) perceberGolpe(lutador, this.agora);
    const deFrente = estaDeFrente(lutador, Math.atan2(origem.y - alvo.y, origem.x - alvo.x), this.agora);
    const reacao = reagir(lutador, this.agora, Math.random(), deFrente);
    const { dano, critico } = sortearGolpe(golpe);
    if (critico) this.mostrarCritico(goblin);
    if (reacao === 'defende') this.aparar(goblin, danoNoEscudo(dano), origem, alvo);
    else if (sofrerDano(lutador, dano, this.agora)) {
      if (podeSangrar) fazerSangrar(lutador, this.agora);
      this.ferirGoblin(goblin, origem, alvo, reacao === 'continua' || !interrompe);
    }
    if (lutador.vida <= 0) return;
    if (heroiInvisivel) fugirDoLocal(lutador, this.mapa, alvo, origem, this.agora);
    else if (!ciente) estranhar(lutador, origem, this.agora);
  }

  atacar() {
    if (armaEmUso(this.personagem) === 'arco') {
      this.usarArco();
      return;
    }
    const toqueNovo = this.entrada.toqueNovo();
    this.entrada.ataqueFeito();
    const origem = pes(this.heroi);
    const livre = (alvo) => caminhoLivre(this.mapa, origem, alvo);
    const { direcao, longe } = this.mirar(origem, livre);
    if (direcao) {
      this.direcao = direcao;
      this.miraAte = this.agora + DURACAO_GOLPE;
      this.animar(this.heroi, this.heroi.body.velocity.lengthSq() > 0, this.direcao);
    }
    if (longe) {
      if (toqueNovo) this.toqueAte = this.agora + HEROI.toqueAntecipado;
      if (toqueNovo || this.agora > this.longeAte + LONGE.repetir - LONGE.duracao) this.longeAte = this.agora + LONGE.duracao;
      return; // sem golpe não há espera: ao chegar perto, já dá para atacar
    }
    this.longeAte = 0;
    this.toqueAte = 0;
    this.tocandoSemParar = toqueNovo && this.agora - this.proximoAtaque < CONTRA.folga;
    this.proximoAtaque = this.agora + HEROI.esperaAtaque;
    this.esperaAtual = HEROI.esperaAtaque;
    const insiste = this.atacandoSemParar();
    const angulo = Math.atan2(this.direcao.y, this.direcao.x);
    if (armaEmUso(this.personagem)) this.girarEspada(angulo);
    else this.socar(angulo);

    for (const goblin of [...this.goblins]) {
      const { lutador } = goblin;
      const alvo = pes(goblin);
      const distancia = Math.hypot(alvo.x - origem.x, alvo.y - origem.y);
      if (distancia > ESCUDO.insistencia.distancia || !livre(alvo)) continue;
      if (!this.opcoes.heroiInvisivel) perceberGolpe(lutador, this.agora);
      let defendeu = false;
      if (golpeAcerta(origem, angulo, alvo, HEROI)) {
        const deFrente = estaDeFrente(lutador, Math.atan2(origem.y - alvo.y, origem.x - alvo.x), this.agora);
        const reacao = reagir(lutador, this.agora, Math.random(), deFrente);
        const { dano, critico } = sortearGolpe(this.atributos);
        if (critico) this.mostrarCritico(goblin);
        defendeu = reacao === 'defende';
        if (defendeu) this.aparar(goblin, dano, origem, alvo);
        else if (sofrerDano(lutador, dano, this.agora)) this.ferirGoblin(goblin, origem, alvo, reacao === 'continua');
        if (this.opcoes.heroiInvisivel && lutador.vida > 0) fugirDoLocal(lutador, this.mapa, alvo, origem, this.agora);
      }
      if (!insiste) continue;
      const contra = contraGolpearComEscudo(lutador, this.agora);
      if (contra) this.baterDeVolta(goblin, contra, distancia);
      else if (defendeu) planejarContraGolpe(lutador, goblin.nomeArma !== 'punho', this.agora);
      if (this.fase !== 'jogando') return;
    }
  }

  // Com o botão segurado, ou tocando de novo assim que cada espera acaba.
  atacandoSemParar() {
    if (armaEmUso(this.personagem) === 'arco') return false; // só os golpes de perto são aparados
    return this.entrada.segurando()
      || (this.tocandoSemParar && this.agora < this.proximoAtaque + CONTRA.folga);
  }

  // O contra-golpe de escudo sai no mesmo instante do golpe do herói. Como o dano é pequeno, ele não dá
  // os instantes de proteção de sempre: senão, protegeria do golpe forte de outro goblin.
  baterDeVolta(goblin, { dano, atordoa }, distancia) {
    goblin.golpeDeEscudo = true;
    goblin.golpeAte = this.agora + GOBLIN.golpe;
    if (distancia <= CONTRA.alcance && this.ferirHeroi(dano, 0) && atordoa) this.atordoarHeroi();
  }

  // No mouse, o golpe vai para o cursor. No toque, para o goblin escolhido; se a espada não chega
  // nele, o herói só se vira. Sem goblin por perto, golpeia para onde já estava virado.
  mirar(origem, livre, arma = HEROI) {
    const mira = this.entrada.mira();
    if (mira) {
      const { x, y } = this.cameras.main.getWorldPoint(mira.x, mira.y);
      return { direcao: { x: x - this.heroi.x, y: y - this.heroi.y } };
    }
    const alvo = escolherAlvo(origem, this.entrada.direcao(), this.goblins.map(pes), livre, arma);
    if (!alvo) return {};
    const direcao = { x: alvo.x - origem.x, y: alvo.y - origem.y };
    return { direcao, longe: Math.hypot(direcao.x, direcao.y) > arma.alcance };
  }

  girarEspada(angulo) {
    const meio = HEROI.abertura / 2;
    this.tweens.killTweensOf(this.espada);
    this.espada.setVisible(true).setRotation(angulo - meio);
    this.tweens.add({
      targets: this.espada,
      // Com o início explícito: a Phaser guarda ângulos de -180° a 180°, e partir do valor guardado
      // faria a espada dar a volta pelo lado oposto ao mirar para a esquerda.
      rotation: { from: angulo - meio, to: angulo + meio },
      duration: DURACAO_GOLPE,
      ease: 'Cubic.easeOut',
      onComplete: () => this.espada.setVisible(false),
    });
  }

  socar(angulo) {
    this.socoAte = this.agora + DURACAO_GOLPE;
    this.maoDoSoco = 1 - this.maoDoSoco;
    this.braco.setRotation(angulo);
    this.animar(this.heroi, this.heroi.body.velocity.lengthSq() > 0, this.direcao); // já sem o braço no corpo
  }

  // O braço vai e volta sem se soltar do ombro.
  desenharSoco() {
    const socando = this.agora < this.socoAte;
    // Se a partida acabou no meio do soco, ninguém mais anima o herói: o braço volta ao corpo aqui.
    if (this.braco.visible && !socando && this.fase === 'fim') this.animar(this.heroi, false);
    this.braco.setVisible(socando);
    if (!socando) return;
    const { x, y, lado, flipX, depth } = this.heroi;
    const { rotation } = this.braco;
    const ombro = OMBROS[this.maoDoSoco][lado];
    const avanco = Math.sin((1 - (this.socoAte - this.agora) / DURACAO_GOLPE) * Math.PI) * 5 - 4.5;
    this.braco
      .setPosition(x + ombro.x * (flipX ? -1 : 1) + Math.cos(rotation) * avanco, y + ombro.y + Math.sin(rotation) * avanco)
      .setDepth(depth + (ombro.atras ? -0.05 : 0.05));
  }

  // O goblin se vira para o golpe e leva o escudo até a espada; o clarão sai quando os dois se encontram.
  aparar(goblin, dano, origem, alvo) {
    aparar(goblin.lutador, dano, this.agora);
    goblin.mira = Math.atan2(origem.y - alvo.y, origem.x - alvo.x);
    goblin.defesaAte = this.agora + ESCUDO.erguido;
    this.animar(goblin, false, { x: Math.cos(goblin.mira), y: Math.sin(goblin.mira) });
    this.posicionarEscudo(goblin);
    if (goblin.lutador.escudo) goblin.impactoEm = this.agora + DEFESA.encontro;
    else this.baterNoEscudo(goblin); // quebrou: não há o que esperar
    this.conferirEscudo(goblin);
  }

  baterNoEscudo(goblin) {
    goblin.impactoEm = 0;
    const { x, y } = goblin.escudo;
    this.mostrarImpacto(x + Math.cos(goblin.mira) * 3, y + Math.sin(goblin.mira) * 3);
    this.soltarLascas(goblin.escudo, 6);
  }

  // Fica acima da barra de vida e do "!", e por baixo dos dois se subirem mais por causa de outro goblin.
  mostrarCritico({ x, y, mutacoes, lutador }) {
    const barra = mutacoes.includes('firme') ? AVISO.comChifres : AVISO.altura;
    const exclama = this.parteDoAviso(lutador) !== null ? AVISO.exclamacao.altura + AVISO.exclamacao.vao : 0;
    const aviso = this.add.image(Math.round(x), Math.round(y) - barra - exclama - 3, ARTE, 'critico').setOrigin(0.5, 1).setDepth(9999.7);
    const calmo = this.opcoes.poucaAnimacao || this.menosMovimento;
    this.tweens.add({
      targets: aviso, y: aviso.y - (calmo ? 0 : 8), alpha: { from: 1, to: 0 }, ease: 'Cubic.easeIn', duration: 700,
      onComplete: () => aviso.destroy(),
    });
  }

  mostrarImpacto(x, y) {
    const clarao = this.add.image(x, y, ARTE, 'impacto-0').setDepth(9998);
    const calmo = this.opcoes.poucaAnimacao || this.menosMovimento;
    this.time.delayedCall(calmo ? 120 : 70, () => {
      if (calmo) clarao.destroy();
      else clarao.setFrame('impacto-1');
    });
    if (!calmo) this.tweens.add({ targets: clarao, scale: { from: 0.8, to: 1.4 }, duration: 150, onComplete: () => clarao.destroy() });
  }

  // Os pedaços saltam do escudo, caem em volta dos pés do goblin e somem depois de um tempo no chão.
  derrubarDestrocos({ x, y }, chao) {
    const calmo = this.opcoes.poucaAnimacao || this.menosMovimento;
    [0, 1, 2, 3, 1, 3].forEach((desenho, i) => {
      const fimX = x + (i - 2.5) * 5 + Phaser.Math.Between(-2, 2);
      const fimY = chao + Phaser.Math.Between(-2, 5);
      const giro = Phaser.Math.Between(-2, 2) * 90; // em quartos de volta, para os pixels continuarem retos
      const pedaco = this.add.image(fimX, fimY, ARTE, `destroco-${desenho}`).setDepth(fimY - 6).setAngle(giro);
      if (!calmo) {
        const altura = 10 + i * 2;
        pedaco.setPosition(x, y);
        this.tweens.addCounter({
          from: 0,
          to: 1,
          duration: 380 + i * 25,
          onUpdate: (tween) => {
            const parte = tween.getValue();
            pedaco.setPosition(
              x + (fimX - x) * parte,
              y + (fimY - y) * parte - Math.sin(parte * Math.PI) * altura,
            ).setAngle(giro + Math.round((1 - parte) * 4) * 90);
          },
        });
      }
      this.tweens.add({ targets: pedaco, alpha: 0, delay: 2200, duration: 500, onComplete: () => pedaco.destroy() });
    });
  }

  soltarLascas({ x, y }, quantas) {
    this.faiscas.setParticleTint(0xc98a55);
    this.faiscas.explode(this.opcoes.poucaAnimacao ? Math.ceil(quantas / 3) : quantas, x, y);
  }

  // Rachado na metade da durabilidade. Em zero, quebra, e o goblin continua lutando sem ele.
  conferirEscudo(goblin) {
    const { escudo, escudoMaximo } = goblin.lutador;
    if (!goblin.escudo) return;
    if (escudo <= escudoMaximo / 2) goblin.escudo.setFrame(`${goblin.desenhoDoEscudo}-1`);
    if (escudo > 0) return;
    this.soltarLascas(goblin.escudo, 14);
    this.derrubarDestrocos(goblin.escudo, pes(goblin).y + 3);
    goblin.escudo.destroy();
    goblin.escudo = null;
    goblin.golpeDeEscudo = false;
  }

  // `firme`: leva o dano, mas não recua nem para o ataque que já tinha começado.
  ferirGoblin(goblin, origem, alvo, firme = false) {
    this.faiscas.setParticleTint(0x7cb342);
    this.faiscas.explode(this.opcoes.poucaAnimacao ? 3 : 8, goblin.x, goblin.y);
    if (goblin.lutador.vida <= 0) {
      this.derrotarGoblin(goblin);
      return;
    }
    goblin.piscarAte = this.agora + 90;
    cancelarArremesso(goblin.lutador);
    if (firme) return;
    atordoar(goblin.lutador, this.agora);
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
    goblin.arma.destroy();
    goblin.escudo?.destroy();
    goblin.disableBody(false, false);
    this.tweens.add({
      targets: goblin, alpha: 0, angle: 90, duration: 350, onComplete: () => goblin.destroy(),
    });
    goblin.palavra?.destroy();
    goblin.lutador.buscaArma = null;
    if (!this.opcoes.heroiInvisivel) this.ganharXp(xpDoGoblin(goblin.mutacoes));
    if (this.goblins.length === 0 && this.subidaDesde === null && !this.venceu) this.terminar('vitoria');
  }

  ganharXp(quanto) {
    if (ganharXp(this.personagem, quanto)) {
      const { lutador } = this.heroi;
      lutador.vida = Math.min(lutador.vidaMaxima, lutador.vida + lutador.vidaMaxima * XP.cura);
      this.interface.mostrarVida(lutador.vida, lutador.vidaMaxima);
      this.subidaDesde ??= this.agora;
      this.menu.marcarPontos();
    }
    this.mostrarXp();
  }

  // Enquanto os avisos não terminam, a barra fica cheia e o número ainda é o de antes.
  mostrarXp() {
    const { nivel, xp } = this.personagem;
    this.interface.mostrarXp(this.nivelNaHud, this.nivelNaHud < nivel ? 1 : xp / xpParaSubir(nivel));
  }

  // "Level UP" na tela, depois "+1" sobre o herói, e só então o número da HUD sobe.
  atualizarSubida() {
    if (this.subidaDesde === null || this.agora < this.subidaDesde + SUBIDA.levelUp + SUBIDA.maisUm) return;
    this.nivelNaHud++;
    this.subidaDesde = this.nivelNaHud < this.personagem.nivel ? this.agora : null;
    this.mostrarXp();
    // Se o último goblin deu o nível, a tela de vitória espera os avisos.
    if (this.goblins.length === 0 && this.subidaDesde === null && !this.venceu) this.terminar('vitoria');
  }

  desenharSubida() {
    const passou = this.subidaDesde === null || this.fase !== 'jogando' ? Infinity : this.agora - this.subidaDesde;
    const naTela = passou < SUBIDA.levelUp;
    const sobreHeroi = !naTela && passou < SUBIDA.levelUp + SUBIDA.maisUm;
    this.levelUp.setVisible(naTela);
    this.maisUm.setVisible(sobreHeroi);
    const calmo = this.opcoes.poucaAnimacao || this.menosMovimento;
    if (naTela) {
      const { width, height, zoom } = this.cameras.main;
      const metade = this.levelUp.width * zoom; // o aviso tem o dobro do tamanho do mapa
      const hud = this.tamanhoDaHud;
      const cabeNoAlto = width > height && width >= (NO_ALTO.esquerda + NO_ALTO.direita) * hud + metade * 2;
      const x = cabeNoAlto ? Math.max(width / 2, NO_ALTO.esquerda * hud + metade) : width / 2;
      // Em telas grandes o aviso cresce com o mapa: desce o bastante para não passar do topo, nem no salto.
      const y = cabeNoAlto ? Math.max(NO_ALTO.centro * hud, this.levelUp.height * zoom * 1.1 + 6) : height * 0.26;
      const salto = calmo ? 1 : Phaser.Math.Easing.Back.Out(Math.min(1, passou / 250));
      this.levelUp
        .setPosition(width / 2 + (x - width / 2) / zoom, height / 2 + (y - height / 2) / zoom)
        .setScale(2 * salto).setAlpha(Math.min(1, (SUBIDA.levelUp - passou) / 250));
    } else if (sobreHeroi) {
      const parte = (passou - SUBIDA.levelUp) / SUBIDA.maisUm;
      this.maisUm
        .setPosition(Math.round(this.heroi.x), Math.round(this.heroi.y - (this.longe.visible ? 20 : 12) - (calmo ? 4 : parte * 10)))
        .setAlpha(Math.min(1, (1 - parte) * 4));
    }
  }

  atualizarGoblins() {
    const alvo = pes(this.heroi);
    const { x: vx, y: vy } = this.heroi.body.velocity;
    const rapidez = Math.hypot(vx, vy);
    const rumo = rapidez ? { x: vx / rapidez, y: vy / rapidez } : null;
    const tile = tileEm(alvo);
    this.podeCalcular = true; // no máximo um caminho por imagem, para não travar celulares simples
    if (tile.x !== this.tileDoHeroi?.x || tile.y !== this.tileDoHeroi?.y) {
      this.tileDoHeroi = tile;
      this.distancias = calcularDistancias(this.mapa, alvo);
      this.podeCalcular = false;
    }

    const { heroiInvisivel } = this.opcoes;
    for (const goblin of this.goblins) {
      if (heroiInvisivel) perderHeroi(goblin.lutador, alvo, rumo, this.agora);
      const origem = pes(goblin);
      const distancia = Math.hypot(alvo.x - origem.x, alvo.y - origem.y);
      const visao = { distancia, ve: !heroiInvisivel && distancia <= GOBLIN.desiste && caminhoLivre(this.mapa, origem, alvo), alvo, rumo };
      if (cienteDoHeroi(goblin.lutador)) goblin.mira = Math.atan2(alvo.y - origem.y, alvo.x - origem.x);
      const antes = goblin.lutador.estado;
      const golpeou = pensarGoblin(goblin.lutador, visao, this.agora);
      if (goblin.lutador.estado === 'preparando' && antes !== 'preparando') {
        goblin.golpeDeEscudo = atacaComEscudo(goblin.lutador, goblin.nomeArma !== 'punho');
      }
      perceberFuga(goblin.lutador, visao, origem, this.agora);
      if (seguirArremesso(goblin.lutador, visao.ve, this.agora)) this.arremessar(goblin, origem, alvo);
      else if (oQueArremessa(goblin.lutador, goblin.nomeArma) && this.agora >= this.proximoArremesso && podeArremessar(goblin.lutador, visao, this.agora)
        && !this.goblins.some(({ lutador }) => lutador.estado === 'mirando')) mirarArremesso(goblin.lutador, this.agora);
      const jaAvisou = goblin.lutador.contra?.avisou;
      const perto = visao.ve && visao.distancia <= HEROI.alcance;
      const contraGolpeou = seguirContraGolpe(goblin.lutador, { insiste: this.atacandoSemParar(), perto }, this.agora);
      if (goblin.lutador.contra?.avisou && !jaAvisou) goblin.golpeDeEscudo = goblin.lutador.contra.comEscudo;
      if (golpeou || contraGolpeou) {
        if (contraGolpeou) goblin.golpeDeEscudo = false;
        goblin.golpeAte = this.agora + GOBLIN.golpe;
        if (visao.ve && visao.distancia <= (contraGolpeou ? CONTRA.alcance : GOBLIN.alcance)) {
          const acertou = this.ferirHeroi(danoDoGoblin(goblin.nomeArma, goblin.mutacoes));
          if (acertou && goblin.golpeDeEscudo) {
            if (baterComEscudo(goblin.lutador)) this.atordoarHeroi();
            this.conferirEscudo(goblin);
          }
        }
        if (this.fase !== 'jogando') return;
      }
      if (gritar(goblin.lutador, this.agora)) {
        const lugar = () => sortearPista(this.mapa, this.distancias, alvo, Math.random(), SOM.erro);
        for (const outro of this.goblins) {
          const ouviu = ouvir(outro.lutador, Math.hypot(outro.x - goblin.x, outro.y - goblin.y), lugar);
          if (ouviu && this.opcoes.mostrarVisao) this.chamados.push({ de: goblin, para: outro, ate: this.agora + LINHA_DO_AVISO });
        }
      }
      this.moverGoblin(goblin, origem, alvo, visao);
    }
  }

  // Em guarda, o escudo só sobe quando já defende: quem acabou de se virar ainda está aberto.
  defendendo({ escudo, lutador, defesaAte, mira }) {
    if (!escudo) return false;
    return this.agora < defesaAte || (lutador.estado === 'guarda' && estaDeFrente(lutador, mira, this.agora));
  }

  // Quanto já passou do "!", de 0 a 1, no ataque normal ou no contra-golpe. Devolve null sem "!".
  parteDoAviso({ estado, ate, contra }) {
    if (estado === 'preparando') return Math.min(1, 1 - (ate - this.agora) / GOBLIN.preparo);
    if (estado === 'mirando') return Math.min(1, 1 - (ate - this.agora) / ARREMESSO.aviso);
    if (contra?.avisou) return Phaser.Math.Clamp(1 - (contra.ate - this.agora) / CONTRA.aviso, 0, 1);
    return null;
  }

  moverGoblin(goblin, origem, alvo, { distancia: ateHeroi, ve } = {}) {
    if (this.agora < goblin.empurrao.ate) {
      goblin.golpeAte = 0; // levar um golpe interrompe o ataque
      this.mover(goblin, goblin.empurrao.x, goblin.empurrao.y);
      return;
    }
    const desdeGolpe = this.agora - (goblin.golpeAte - GOBLIN.golpe);
    if (goblin.lutador.contra?.avisou) {
      const longe = Math.hypot(alvo.x - origem.x, alvo.y - origem.y) > GOBLIN.distanciaAtaque;
      const frente = { x: Math.cos(goblin.mira), y: Math.sin(goblin.mira) };
      const avanco = longe ? CONTRA.avanco : 0;
      this.mover(goblin, frente.x * avanco, frente.y * avanco);
      this.animar(goblin, longe, frente);
      return;
    }
    if (['preparando', 'mirando'].includes(goblin.lutador.estado) || this.agora < goblin.golpeAte) {
      const frente = { x: Math.cos(goblin.mira), y: Math.sin(goblin.mira) };
      let avanco = 0;
      if (goblin.nomeArma === 'punho' && this.agora < goblin.golpeAte) {
        avanco = desdeGolpe < GOBLIN.golpe * 0.4 ? INVESTIDA.ida : -INVESTIDA.volta;
      }
      this.mover(goblin, frente.x * avanco, frente.y * avanco);
      this.animar(goblin, false, frente);
      return;
    }
    const emGuarda = goblin.lutador.estado === 'guarda';
    if (emGuarda && Math.hypot(alvo.x - origem.x, alvo.y - origem.y) <= GOBLIN.distanciaAtaque) {
      goblin.setVelocity(0, 0);
      this.animar(goblin, false, { x: alvo.x - origem.x, y: alvo.y - origem.y });
      return;
    }
    let destino = null;
    const ciente = cienteDoHeroi(goblin.lutador);
    const caminho = { mapa: this.mapa, origem, folga: FOLGA, podeCalcular: this.podeCalcular };
    let busca = null;
    if (goblin.lutador.buscaArma && ['perseguindo', 'procurando', 'parado'].includes(goblin.lutador.estado)) {
      busca = buscarArma(goblin.lutador, { ...caminho, distancia: ateHeroi, ve }, this.agora);
      if (busca === 'pegou') this.pegarDoChao(goblin);
      if (busca === 'desistiu') goblin.lutador.buscaArma = null;
    }
    const indo = Boolean(busca?.ponto !== undefined && goblin.lutador.buscaArma);
    if (indo) {
      destino = busca.ponto;
      if (busca.calculou) this.podeCalcular = false;
    } else if (!ciente) {
      const { ponto, calculou } = buscar(goblin.lutador, caminho, this.agora);
      destino = ponto;
      if (calculou) this.podeCalcular = false;
    } else if (emGuarda || goblin.lutador.estado === 'perseguindo') {
      destino = caminhoLivre(this.mapa, origem, alvo, FOLGA)
        ? alvo
        : proximoPasso(this.mapa, this.distancias, origem, alvo);
    }
    const dx = destino ? destino.x - origem.x : 0;
    const dy = destino ? destino.y - origem.y : 0;
    const distancia = Math.hypot(dx, dy);
    if (distancia < 1) {
      goblin.setVelocity(0, 0);
      this.animar(goblin, false);
      return;
    }
    if (!ciente || indo) goblin.mira = Math.atan2(dy, dx); // olha para onde anda
    const velocidade = velocidadeDoGoblin(goblin.mutacoes) * (this.defendendo(goblin) ? ESCUDO.velocidade : 1)
      * (goblin.lutador.estado === 'parado' && !indo ? BUSCA.passeio.velocidade : 1);
    this.mover(goblin, (dx / distancia) * velocidade, (dy / distancia) * velocidade);
    this.animar(goblin, true, { x: dx, y: dy });
  }

  atordoarHeroi() {
    const novo = atordoarHeroi(this.atordoamento, this.agora);
    if (novo === this.atordoamento) return;
    this.atordoamento = novo;
    this.cargaDesde = null;
    this.longeAte = 0;
    this.toqueAte = 0;
  }

  // Devolve true se o dano valeu.
  ferirHeroi(dano, protecao = HEROI.invulneravel) {
    const { lutador } = this.heroi;
    if (!sofrerDano(lutador, dano, this.agora, protecao)) return false;
    this.interface.mostrarVida(lutador.vida, lutador.vidaMaxima);
    this.heroi.piscarAte = this.agora + 120;
    this.faiscas.setParticleTint(0xb3263a);
    this.faiscas.explode(this.opcoes.poucaAnimacao ? 3 : 10, this.heroi.x, this.heroi.y);
    if (!this.menosMovimento) this.cameras.main.shake(120, 0.006);
    if (lutador.vida <= 0) this.terminar('derrota');
    return true;
  }

  terminar(resultado) {
    this.venceu = resultado === 'vitoria';
    this.fase = 'fim';
    this.cargaDesde = null;
    this.entrada.desligar();
    for (const personagem of [this.heroi, ...this.goblins]) {
      personagem.setVelocity(0, 0);
      this.animar(personagem, false);
    }
    if (resultado === 'derrota') {
      this.heroi.setAngle(90);
      this.subidaDesde = null; // sem avisos na derrota: a HUD já mostra o nível certo
      this.nivelNaHud = this.personagem.nivel;
      this.mostrarXp();
    }
    this.interface.mostrarPainel(resultado);
  }

  // Sem direção, o personagem continua virado para onde estava.
  animar(personagem, andando, direcao) {
    if (personagem === this.heroi) {
      const corpo = this.agora < this.socoAte ? `heroi-soco-${this.maoDoSoco}` : 'heroi';
      personagem.tipo = this.personagem.equipados.cabeca ? corpo : `${corpo}-sem-capacete`;
    }
    if (direcao) {
      const { x, y } = direcao;
      let espelhado = false;
      let olhado;
      if (this.temDiagonais(personagem)) { // o herói e o goblin comum
        personagem.setor = setorDe(x, y, personagem.setor);
        ({ lado: personagem.lado, espelhado } = desenhoDoSetor(personagem.setor));
        olhado = personagem.setor * (Math.PI / 4);
      } else if (Math.abs(x) >= Math.abs(y)) {
        personagem.lado = 'lado';
        espelhado = x < 0;
        olhado = espelhado ? Math.PI : 0;
      } else {
        personagem.lado = y < 0 ? 'costas' : 'frente';
        olhado = y < 0 ? -Math.PI / 2 : Math.PI / 2;
      }
      personagem.setFlipX(espelhado);
      if (personagem !== this.heroi) olhar(personagem.lutador, olhado, this.agora); // vale o lado que aparece na tela
    }
    const { x, y, ultimo } = personagem;
    const distancia = Math.hypot(x - ultimo.x, y - ultimo.y);
    personagem.ultimo = { x, y };
    let passada = PASSADA;
    if (personagem === this.heroi) passada = personagem.lado === 'lado' ? PASSADA_HEROI_LADO : PASSADA_HEROI;
    let quadro = avancarPassos(personagem.passos, distancia, andando, this.passo, passada);
    // Só duas poses: um pé na frente, depois o outro.
    if (this.opcoes.poucaAnimacao && quadro !== null) quadro = quadro < 4 ? 0 : 4;
    this.vestir(personagem, `${personagem.tipo}-${personagem.lado}-${quadro ?? 'parado'}`);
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
    const { heroiInvisivel } = this.opcoes;
    this.heroi.setAlpha((protegido && Math.floor(this.agora / 80) % 2) || heroiInvisivel ? 0.45 : 1);
    this.invisivel.setVisible(heroiInvisivel && this.fase !== 'espera');
    if (heroiInvisivel) this.invisivel.setPosition(Math.round(this.heroi.x), Math.round(this.heroi.y) + (this.cargaDesde === null ? 15 : 27)); // abaixo das barras
    this.espada.setPosition(
      this.heroi.x + Math.cos(this.espada.rotation) * 7,
      this.heroi.y + 2 + Math.sin(this.espada.rotation) * 7,
    ).setDepth(this.heroi.depth + (Math.sin(this.espada.rotation) < 0 ? -0.5 : 0.5));

    this.desenharSoco();
    this.desenharArco();

    for (const goblin of this.goblins) {
      this.posicionarArma(goblin);
      if (!goblin.escudo) continue;
      this.posicionarEscudo(goblin);
      if (goblin.impactoEm && this.agora >= goblin.impactoEm) this.baterNoEscudo(goblin);
    }
    this.revelarEscondidos();
    this.mostrarVisoes();

    const restaAviso = this.fase === 'jogando' ? this.longeAte - this.agora : 0;
    this.longe.setVisible(restaAviso > 0);
    if (restaAviso > 0) {
      this.longe.setPosition(Math.round(this.heroi.x), Math.round(this.heroi.y) - 11).setAlpha(Math.min(1, restaAviso / 200));
    }

    const tonto = this.fase === 'jogando' && this.agora < this.atordoamento.ate;
    this.tonto.setVisible(tonto);
    if (tonto) {
      const quadro = this.opcoes.poucaAnimacao || this.menosMovimento ? 0 : Math.floor(this.agora / 120) % 2;
      this.tonto.setFrame(`tonto-${quadro}`).setPosition(Math.round(this.heroi.x), Math.round(this.heroi.y) - 9);
    }

    this.desenharSubida();
    this.avisos.clear();
    const espera = (this.proximoAtaque - this.agora) / this.esperaAtual;
    if (espera > 0 && this.fase === 'jogando') {
      // Barrinha sob o herói: quando enche, dá para atacar de novo.
      const { x, y } = pes(this.heroi);
      this.avisos.fillStyle(0x1a1423).fillRect(Math.round(x) - 7, Math.round(y) + 7, 14, 3);
      this.avisos.fillStyle(0xf0c14b).fillRect(Math.round(x) - 6, Math.round(y) + 8, 12 * (1 - espera), 1);
    }
    if (this.cargaDesde !== null) this.desenharForca();
    const comAviso = this.goblins.map((goblin) => {
      const { lutador } = goblin;
      const exclama = this.fase === 'jogando' && this.parteDoAviso(lutador) !== null;
      const duvida = this.fase === 'jogando' && !exclama && this.agora < lutador.duvidaAte;
      const lado = exclama && lutador.contra !== null ? this.ladoDoAviso(goblin) : 0;
      return {
        x: Math.round(goblin.x), y: Math.round(goblin.y), lutador, exclama: (exclama || duvida) && !lado, noLado: lado, duvida,
        largura: goblin.mutacoes.includes('resistente') ? 20 : 14, chifres: goblin.mutacoes.includes('firme'),
      };
    }).filter(({ lutador, exclama, noLado }) => lutador.vida < lutador.vidaMaxima || exclama || noLado);
    const topos = alturaDosAvisos(comAviso);
    comAviso.forEach(({ x, lutador, largura }, i) => {
      const esquerda = x - largura / 2;
      const topo = topos[i];
      if (lutador.vida < lutador.vidaMaxima) {
        this.avisos.fillStyle(0x1a1423).fillRect(esquerda, topo, largura, 3);
        this.avisos.fillStyle(0xd8404f);
        this.avisos.fillRect(esquerda + 1, topo + 1, ((largura - 2) * lutador.vida) / lutador.vidaMaxima, 1);
        if (lutador.sangra) { // uma gota ao lado da barra
          const gota = esquerda + largura + 1;
          this.avisos.fillStyle(0x1a1423).fillRect(gota + 1, topo - 2, 2, 1).fillRect(gota, topo - 1, 4, 4);
          this.avisos.fillStyle(0xff4557).fillRect(gota + 1, topo - 1, 1, 1).fillRect(gota + 1, topo, 2, 2);
        }
      }
    });
    // Depois de todas as barras: nenhuma pode tapar o "!" de outro goblin.
    comAviso.forEach(({ x, lutador, exclama, noLado, largura, duvida }, i) => {
      const topo = topos[i];
      if (duvida) { // "?": perdeu o herói de vista
        const { altura, vao } = AVISO.exclamacao;
        const ax = x - AVISO.duvida.largura / 2;
        const ay = topo - altura - vao;
        const partes = [[1, 1, 4, 1], [0, 2, 2, 1], [4, 2, 2, 2], [2, 4, 3, 1], [2, 5, 2, 1], [2, 7, 2, 1]]; // grosso como o "!"
        // A borda segue o contorno, sem as quinas: um quadrado inteiro pesava demais.
        this.avisos.fillStyle(0x1a1423);
        for (const [px, py, l, a] of partes) {
          this.avisos.fillRect(ax + px - 1, ay + py, l + 2, a).fillRect(ax + px, ay + py - 1, l, a + 2);
        }
        this.avisos.fillStyle(0xbfe4ff);
        for (const [px, py, l, a] of partes) this.avisos.fillRect(ax + px, ay + py, l, a);
        return;
      }
      if (exclama || noLado) {
        // Laranja no contra-golpe: não é o aviso de que dá para desviar.
        const contra = lutador.contra !== null;
        const { largura: largo, altura, vao } = AVISO.exclamacao;
        const ax = x - largo / 2 + noLado * (largura / 2 + 4);
        const ay = noLado ? topo + 1 : topo - altura - vao;
        this.avisos.fillStyle(0x1a1423).fillRect(ax, ay, largo, altura);
        this.avisos.fillStyle(contra ? 0xff7a2f : 0xffd84d).fillRect(ax + 1, ay + 1, 2, 4);
        this.avisos.fillRect(ax + 1, ay + 6, 2, 2);
      }
    });
  }

  // Para testes: até onde cada goblin vê, o que está fazendo e a linha de quem avisou outro.
  mostrarVisoes() {
    const mostrar = this.opcoes.mostrarVisao && this.fase === 'jogando';
    this.visoes.clear();
    for (const goblin of this.goblins) {
      goblin.palavra?.setVisible(mostrar);
      if (!mostrar) continue;
      const { x, y } = pes(goblin);
      const fazendo = atividade(goblin.lutador);
      const cor = CORES_DA_ATIVIDADE[fazendo];
      this.visoes.fillStyle(cor, 0.06).fillCircle(x, y, GOBLIN.visao).lineStyle(1, cor, 0.5).strokeCircle(x, y, GOBLIN.visao);
      goblin.palavra ??= this.add.image(0, 0, ARTE, 'palavra-passeando').setOrigin(0.5, 0).setDepth(9999.4);
      goblin.palavra.setFrame(`palavra-${fazendo}`).setTint(cor).setPosition(Math.round(x), Math.round(y) + 5);
    }
    this.chamados = this.chamados.filter(({ de, para, ate }) => this.agora < ate && this.goblins.includes(de) && this.goblins.includes(para));
    if (!mostrar) return;
    this.visoes.lineStyle(2, 0xffffff, 0.9);
    for (const { de, para } of this.chamados) this.visoes.lineBetween(de.x, de.y, para.x, para.y);
  }

  // Na mão só enquanto puxa: a corda vai com a força, e a flecha recua junto.
  desenharArco() {
    const puxando = this.cargaDesde !== null;
    this.arco.setVisible(puxando);
    this.flechaNoArco.setVisible(puxando);
    if (!puxando) return;
    const forca = this.forcaDoArco();
    const angulo = Math.atan2(this.direcao.y, this.direcao.x);
    const depth = this.heroi.depth + (Math.sin(angulo) < -0.3 ? -0.5 : 0.5);
    const por = (imagem, distancia) => imagem
      .setPosition(this.heroi.x + Math.cos(angulo) * distancia, this.heroi.y + 2 + Math.sin(angulo) * distancia)
      .setRotation(angulo);
    por(this.arco.setFrame(`arco-${Math.min(2, Math.floor(forca * 3))}`), 6).setDepth(depth);
    por(this.flechaNoArco, 9 - forca * 4).setDepth(depth + 0.01);
  }

  // Sob o herói e abaixo do arco, que ao mirar para baixo chega até ali. Fica no mesmo lugar em todas as direções,
  // para não pular enquanto a mira gira. Branca na força máxima; as pontas azuis dizem que,
  // parado, a mira está mais firme.
  desenharForca() {
    const { x, y } = pes(this.heroi);
    const forca = this.forcaDoArco();
    const esquerda = Math.round(x) - 11;
    const topo = Math.round(y) + 16;
    this.avisos.fillStyle(0x1a1423).fillRect(esquerda, topo, 22, 5);
    this.avisos.fillStyle(forca < 1 ? 0xff9226 : 0xffffff).fillRect(esquerda + 1, topo + 1, Math.round(20 * forca), 3);
    if (!this.firme) return;
    this.avisos.fillStyle(0x1a1423).fillRect(esquerda - 3, topo - 1, 3, 7).fillRect(esquerda + 22, topo - 1, 3, 7);
    this.avisos.fillStyle(0x6fc3ff).fillRect(esquerda - 2, topo, 2, 5).fillRect(esquerda + 22, topo, 2, 5);
  }

  // Com o goblin logo abaixo do herói, o "!" sobre a cabeça taparia o herói: vai para um dos lados dela,
  // longe dele e do escudo. Devolve 0 quando cabe em cima.
  ladoDoAviso({ x, y, escudo }) {
    const dx = this.heroi.x - x;
    const dy = y - this.heroi.y;
    if (Math.abs(dx) >= 10 || dy <= 0 || dy >= 32) return 0;
    if (Math.abs(dx) > 3) return dx > 0 ? -1 : 1;
    return escudo?.x > x ? -1 : 1;
  }

  // A arma fica na mão. Só sai dela no ataque: recua no aviso, corta para a frente e volta.
  posicionarArma(goblin) {
    const { arma, mira, lado, lutador } = goblin;
    const mao = MAOS[lado];
    const giro = goblin.flipX ? -1 : 1;
    const punho = goblin.nomeArma === 'punho';
    const repouso = goblin.flipX ? Math.PI - mao.angulo : mao.angulo;
    const aviso = this.parteDoAviso(lutador);
    const preparando = aviso !== null;
    const golpeando = this.agora < goblin.golpeAte;

    let angulo = repouso;
    let avanco = 0;
    if (golpeando) {
      const parte = 1 - (goblin.golpeAte - this.agora) / GOBLIN.golpe;
      avanco = Math.sin(parte * Math.PI) * (punho ? 7 : 3.5); // pouco, para a arma não se soltar da mão
      angulo = mira + giro * (Math.min(1, parte * 1.8) * 1.9 - 1.2);
    } else if (preparando) {
      avanco = punho ? -2 * aviso : 0;
      angulo = Phaser.Math.Angle.RotateTo(repouso, mira - giro * 1.2, aviso * Math.PI);
    }
    arma
      .setVisible(!punho || ((golpeando || preparando) && !goblin.golpeDeEscudo))
      .setPosition(goblin.x + mao.x * giro, goblin.y + mao.y)
      .setRotation(punho ? mira : angulo)
      .setFlipY(goblin.flipX)
      .setDepth(goblin.depth + (lado === 'costas' ? -0.1 : 0.1));
    if (avanco) {
      arma.x += Math.cos(mira) * avanco;
      arma.y += Math.sin(mira) * avanco;
    }
  }

  // O escudo acompanha a mão, avança para aparar um golpe e bate de frente no ataque de escudo.
  posicionarEscudo(goblin) {
    const { escudo, mira, lado, lutador } = goblin;
    const aviso = this.parteDoAviso(lutador);
    let mao = MAO_DO_ESCUDO[lado];
    let avanco = 0;
    if (goblin.golpeDeEscudo && this.agora < goblin.golpeAte) {
      avanco = Math.sin((1 - (goblin.golpeAte - this.agora) / GOBLIN.golpe) * Math.PI) * 4; // mais que isso, o escudo se solta do braço
    } else if (goblin.golpeDeEscudo && aviso !== null) {
      avanco = -2 * aviso;
    } else if (lutador.estado === 'guarda' && (lutador.contra?.avisou || this.agora < goblin.golpeAte)) {
      // Contra-golpe com a mão ou a arma: o escudo sai da frente para o golpe aparecer.
    } else if (this.defendendo(goblin)) {
      mao = ESCUDO_EM_GUARDA[lado];
      const desdeGolpe = this.agora - (goblin.defesaAte - ESCUDO.erguido);
      if (desdeGolpe < DEFESA.encontro) avanco = 2;
      else if (desdeGolpe < DEFESA.recuo) avanco = -1.5;
    }
    escudo
      .setPosition(
        goblin.x + mao.x * (goblin.flipX ? -1 : 1) + (avanco && Math.cos(mira) * avanco),
        goblin.y + mao.y + (avanco && Math.sin(mira) * avanco),
      )
      .setDepth(goblin.depth + (lado.startsWith('costas') ? -0.05 : 0.05)); // a arma passa na frente dele
  }

  revelarEscondidos() {
    const heroi = pes(this.heroi);
    const perseguido = this.goblins.some(({ lutador }) => cienteDoHeroi(lutador));
    const andando = this.heroi.body.velocity.lengthSq() > 0;
    if (andando || perseguido || this.agora < this.proximoAtaque) {
      this.acaoAte = this.agora + VISAO.permanencia;
    }
    const quantos = this.agora < this.acaoAte ? VISAO.blocosEmAcao : VISAO.blocosParado;

    const reveladores = [this.heroi, ...this.goblins.filter((goblin) => {
      const { x, y } = pes(goblin);
      return goblinRevela(goblin.lutador.estado, Math.hypot(x - heroi.x, y - heroi.y));
    })];
    const transparentes = new Set();
    for (const trecho of this.trechos) trecho.aberto = false;
    for (const alto of this.altos) {
      for (const { x, y } of reveladores) {
        const esconde = Math.abs(x - alto.x) < alto.meia && y + 8 > alto.topo && y + 4 < alto.base - 3;
        if (!esconde) continue;
        const { trecho } = alto;
        if (!trecho) {
          transparentes.add(alto);
          continue;
        }
        trecho.aberto = true;
        const centros = trecho.blocos.map((bloco) => bloco.x);
        for (const i of blocosMaisProximos(centros, x, quantos)) transparentes.add(trecho.blocos[i]);
      }
    }

    const parte = 1 - Math.exp(-this.passo / 75); // mesma rapidez em qualquer taxa de imagens
    const aproximar = (imagem, alvo) => {
      const alpha = Phaser.Math.Linear(imagem.alpha, alvo, parte);
      imagem.setAlpha(Math.abs(alpha - alvo) < 0.01 ? alvo : alpha);
    };
    for (const alto of this.altos) {
      for (const imagem of alto.imagens) aproximar(imagem, transparentes.has(alto) ? 0.25 : 1);
    }
    for (const { contornos, aberto } of this.trechos) {
      for (const contorno of contornos) aproximar(contorno, aberto ? 1 : 0);
    }
  }
}

// Posição dos pés, usada em distâncias, caminhos e ordem de desenho.
function pes(personagem) {
  return { x: personagem.x, y: personagem.y + 4 };
}
