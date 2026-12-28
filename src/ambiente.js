// Vida do cenário: água em movimento, peixe, vento nas árvores e no capim, folhas voando.
import { ARTE } from './arte.js';
import { TILE } from './regras/mapa.js';
import { desenharSoNaVista } from './vista.js';

const QUADROS_AGUA = 8;
const CORES_FUNDO = [[78, 146, 184], [58, 120, 168], [45, 100, 149]]; // do raso ao fundo
const CORES_SOMBRA = CORES_FUNDO.map((cor) => cor.map((c) => c - 9));
const COR_ONDA = [139, 191, 217];
const AREIA = 3; // largura da margem, em pixels
const VOLTA = Math.PI * 2;

// Força do vento em um ponto, de 0 a 1. As rajadas atravessam o mapa da esquerda para a direita.
export function vento(x, y, agora) {
  const rajada = Math.sin(x * 0.012 + y * 0.004 - agora * 0.0011);
  const tremor = Math.sin(x * 0.09 - agora * 0.0052);
  return Math.max(0, 0.45 + 0.4 * rajada + 0.15 * tremor);
}

// Distância, em pixels, até a margem. Zero é terra. Os cantos do lago são arredondados.
function medirLago(mapa) {
  const celulas = [];
  mapa.celulas.forEach((linha, y) => linha.forEach((letra, x) => {
    if (letra === '~') celulas.push({ x, y });
  }));
  if (!celulas.length) return null;
  const esquerda = Math.min(...celulas.map((c) => c.x));
  const topo = Math.min(...celulas.map((c) => c.y));
  const largura = (Math.max(...celulas.map((c) => c.x)) - esquerda + 1) * TILE;
  const altura = (Math.max(...celulas.map((c) => c.y)) - topo + 1) * TILE;
  const agua = (x, y) => mapa.celulas[y]?.[x] === '~';
  const distancia = new Uint8Array(largura * altura);

  for (let py = 0; py < altura; py++) {
    for (let px = 0; px < largura; px++) {
      const x = esquerda + Math.floor(px / TILE);
      const y = topo + Math.floor(py / TILE);
      if (!agua(x, y)) continue;
      const dx = (px % TILE) + 0.5 - TILE / 2;
      const dy = (py % TILE) + 0.5 - TILE / 2;
      const canto = !agua(x + Math.sign(dx), y) && !agua(x, y + Math.sign(dy));
      if (canto && Math.hypot(dx, dy) > TILE / 2) continue;
      distancia[py * largura + px] = 255;
    }
  }
  // Duas varreduras bastam para espalhar a distância a partir da margem.
  const valor = (x, y) => (x < 0 || y < 0 || x >= largura || y >= altura ? 0 : distancia[y * largura + x]);
  const varrer = (x, y, vizinhos) => {
    const i = y * largura + x;
    for (const [dx, dy] of vizinhos) distancia[i] = Math.min(distancia[i], valor(x + dx, y + dy) + 1);
  };
  for (let y = 0; y < altura; y++) for (let x = 0; x < largura; x++) varrer(x, y, [[-1, 0], [0, -1]]);
  for (let y = altura - 1; y >= 0; y--) for (let x = largura - 1; x >= 0; x--) varrer(x, y, [[1, 0], [0, 1]]);
  return { esquerda: esquerda * TILE, topo: topo * TILE, largura, altura, distancia };
}

// Cor de um pixel do lago em um quadro. As fases dão voltas inteiras, então a animação emenda.
function corDaAgua(x, y, distancia, fase) {
  if (distancia <= AREIA) return [214, 192, 134];
  const espuma = AREIA + 1.6 + 1.3 * Math.sin(x * 0.23 + y * 0.31 + fase);
  if (distancia <= espuma) return [205, 228, 232];
  const onda = Math.sin(x * 0.13 + Math.sin(y * 0.4) * 2 + fase)
    + Math.sin(y * 0.9 - x * 0.05 + fase * 2) * 0.7;
  if (onda > 1.45) return COR_ONDA;
  // Ondula o limite entre raso e fundo, que sem isso repetiria o contorno quadrado do mapa.
  const funda = distancia + 3 * Math.sin(x * 0.17 + y * 0.09) + 2 * Math.sin(y * 0.21 - x * 0.07);
  const fundo = funda < 10 ? 0 : funda < 22 ? 1 : 2;
  return (onda < -1.1 ? CORES_SOMBRA : CORES_FUNDO)[fundo];
}

export function criarTexturasDaAgua(cena, mapa) {
  const lago = medirLago(mapa);
  if (!lago) return;
  const { largura, altura, distancia } = lago;
  const quadros = [];
  for (let quadro = 0; quadro < QUADROS_AGUA; quadro++) {
    const textura = cena.textures.createCanvas(`agua-${quadro}`, largura, altura);
    // As cristas ficam em outra camada, por cima do peixe: é o que o põe dentro da água.
    const cristas = cena.textures.createCanvas(`ondas-${quadro}`, largura, altura);
    const imagem = textura.context.createImageData(largura, altura);
    const imagemCristas = cristas.context.createImageData(largura, altura);
    for (let i = 0; i < distancia.length; i++) {
      if (!distancia[i]) continue;
      const cor = corDaAgua(i % largura, Math.floor(i / largura), distancia[i], (quadro / QUADROS_AGUA) * VOLTA);
      imagem.data[i * 4] = cor[0];
      imagem.data[i * 4 + 1] = cor[1];
      imagem.data[i * 4 + 2] = cor[2];
      imagem.data[i * 4 + 3] = 255;
      if (cor === COR_ONDA) {
        imagemCristas.data.set(COR_ONDA, i * 4);
        imagemCristas.data[i * 4 + 3] = 255;
      }
    }
    textura.context.putImageData(imagem, 0, 0);
    textura.refresh();
    cristas.context.putImageData(imagemCristas, 0, 0);
    cristas.refresh();
    quadros.push(quadro);
  }
  for (const chave of ['agua', 'ondas']) {
    cena.anims.create({
      key: chave, frames: quadros.map((quadro) => ({ key: `${chave}-${quadro}` })), frameRate: 6, repeat: -1,
    });
  }
}

export function criarAmbiente(cena, mapa, arvores, opcoes) {
  const lago = medirLago(mapa);
  const aguas = [];
  if (lago) {
    for (const [chave, camada] of [['agua', -0.9], ['ondas', -0.75]]) {
      aguas.push(desenharSoNaVista(cena.add.sprite(lago.esquerda, lago.topo, `${chave}-0`).setOrigin(0).setDepth(camada).play(chave)));
    }
  }
  const peixe = lago && criarPeixe(cena, lago);
  let capins = [];
  const folhas = cena.add.particles(0, 0, ARTE, {
    frame: 'folha',
    speedX: { min: 38, max: 70 },
    speedY: { min: 4, max: 20 },
    rotate: { start: 0, end: 540 },
    alpha: { start: 0.95, end: 0 },
    tint: [0x8fbf4d, 0xc9b04a, 0x5f8f3a],
    lifespan: 4200,
    emitting: false,
  }).setDepth(9000);
  let proximaFolha = 0;
  let lagoNaTela = true;
  const animarAgua = () => {
    for (const agua of aguas) agua.anims[opcoes.poucaAnimacao || !lagoNaTela ? 'pause' : 'resume']();
  };

  const aplicarOpcoes = () => {
    if (opcoes.graficosSimples) {
      for (const capim of capins) capim.destroy();
      capins = [];
    } else if (!capins.length) {
      capins = plantarCapim(cena, mapa);
    }
    animarAgua();
    if (opcoes.poucaAnimacao) for (const { x, copa } of arvores) copa.x = x;
  };
  aplicarOpcoes();

  return {
    aplicarOpcoes,
    peixe: peixe?.sprite,
    atualizar(agora, delta) {
      const vista = cena.cameras.main.worldView;
      if (lago) { // fora da tela, a água e o peixe esperam
        const margem = 24;
        const naTela = lago.esquerda < vista.right + margem && lago.esquerda + lago.largura > vista.x - margem
          && lago.topo < vista.bottom + margem && lago.topo + lago.altura > vista.y - margem;
        if (naTela !== lagoNaTela) {
          lagoNaTela = naTela;
          animarAgua();
        }
        if (naTela) peixe?.nadar(agora, delta, opcoes.poucaAnimacao);
      }
      if (opcoes.poucaAnimacao) return; // sem vento: árvores e capim parados, nenhuma folha voando
      const perto = ({ x, y }) => x > vista.x - 30 && x < vista.right + 30 && y > vista.y - 10 && y < vista.bottom + 60;
      for (const arvore of arvores) {
        if (perto(arvore)) arvore.copa.x = arvore.x + vento(arvore.x, arvore.y, agora) * 3 - 1;
      }
      for (const capim of capins) {
        if (perto(capim)) capim.setFrame(`capim-${Math.min(2, Math.floor(vento(capim.x, capim.y, agora) * 3))}`);
      }
      if (agora >= proximaFolha) {
        proximaFolha = agora + 420;
        folhas.emitParticleAt(vista.x + Math.random() * vista.width * 0.8, vista.y + Math.random() * vista.height);
      }
    },
  };
}

function plantarCapim(cena, mapa) {
  const capins = [];
  mapa.celulas.forEach((linha, y) => linha.forEach((letra, x) => {
    // Espalhado de forma fixa, sem sorteio: o cenário fica igual a cada partida.
    const numero = (x * 73 + y * 151) % 97;
    if (letra !== '.' || numero > 20) return;
    const px = x * TILE + 3 + (numero % 10);
    const py = y * TILE + 8 + (numero % 7);
    capins.push(desenharSoNaVista(cena.add.sprite(px, py, ARTE, 'capim-0').setOrigin(0.5, 1).setDepth(py)));
  }));
  return capins;
}

function criarPeixe(cena, lago) {
  const { largura, altura, distancia, esquerda, topo } = lago;
  const FUNDURA = 12; // o peixe não chega perto da margem
  const fundo = (x, y) => distancia[Math.round(y) * largura + Math.round(x)] >= FUNDURA;
  const caminhoFundo = (a, b) => {
    for (let i = 0; i <= 20; i++) {
      if (!fundo(a.x + ((b.x - a.x) * i) / 20, a.y + ((b.y - a.y) * i) / 20)) return false;
    }
    return true;
  };
  const sortearDestino = (de) => {
    for (let i = 0; i < 40; i++) {
      const ponto = { x: Math.random() * (largura - 1), y: Math.random() * (altura - 1) };
      const longe = !de || Math.hypot(ponto.x - de.x, ponto.y - de.y) > 24;
      if (longe && fundo(ponto.x, ponto.y) && (!de || caminhoFundo(de, ponto))) return ponto;
    }
    return de;
  };

  const posicao = sortearDestino(null);
  if (!posicao) return null; // lago raso demais
  let destino = sortearDestino(posicao);
  let relogio = 0; // só anda com o lago na tela: ao reaparecer, o peixe continua de onde estava
  let proximoSalto = 3500;
  let inicioSalto = -Infinity;
  let estavaNoAr = false;
  const SALTO = 700;
  const sprite = cena.add.sprite(0, 0, ARTE, 'peixe-0').setDepth(-0.8);
  const respingo = cena.add.particles(0, 0, ARTE, {
    frame: 'pixel',
    speed: { min: 12, max: 36 }, angle: { min: 200, max: 340 }, gravityY: 90,
    lifespan: 420, tint: 0xcde4e8, emitting: false,
  }).setDepth(-0.7);

  return {
    sprite,
    nadar(agora, delta, calmo) {
      relogio += delta;
      const dx = destino.x - posicao.x;
      const dy = destino.y - posicao.y;
      const falta = Math.hypot(dx, dy);
      if (falta < 2) {
        destino = sortearDestino(posicao);
      } else {
        const passo = Math.min(falta, delta * 0.016);
        posicao.x += (dx / falta) * passo;
        posicao.y += (dy / falta) * passo;
        sprite.setFlipX(dx < 0);
      }
      const x = esquerda + posicao.x;
      const y = topo + posicao.y;
      if (!calmo && relogio >= proximoSalto) {
        proximoSalto = relogio + 5000 + Math.random() * 4000;
        inicioSalto = relogio;
        respingo.explode(7, x, y);
      }
      const salto = (relogio - inicioSalto) / SALTO;
      const noAr = salto < 1;
      if (!noAr && estavaNoAr) respingo.explode(7, x, y); // caiu de volta
      estavaNoAr = noAr;
      const altura = noAr ? Math.sin(salto * Math.PI) * 13 : 0;
      const inclinacao = noAr ? (salto - 0.5) * 1.6 : 0;
      sprite.setPosition(x, y - altura)
        .setRotation(sprite.flipX ? -inclinacao : inclinacao)
        .setDepth(noAr ? -0.72 : -0.8) // no salto passa por cima das ondas
        .setAlpha(noAr ? 1 : 0.5);
      if (noAr) sprite.setFrame(`peixe-${Math.floor(agora / 160) % 2}`);
      else sprite.setFrame(`peixe-fundo-${calmo ? 0 : Math.floor(agora / 180) % 4}`); // azulado e ondulando
    },
  };
}
