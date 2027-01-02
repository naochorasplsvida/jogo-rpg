import test from 'node:test';
import assert from 'node:assert/strict';
import { ALTURA_MURO, ARVORE, TILE, lerMapa } from '../src/regras/mapa.js';
import { ENCOSTADO, RAIO_TRONCO, contornarTroncos, criarDesvio, pararNosGoblins, semInvadir } from '../src/regras/movimento.js';
import { calcularDistancias, caminhoLivre, proximoPasso, tileEm } from '../src/regras/navegacao.js';
import { desenhoDoSetor, setorDe } from '../src/regras/direcao.js';
import { PASSADA, PASSADA_HEROI, PASSADA_HEROI_LADO, avancarPassos, criarPassos } from '../src/regras/passos.js';
import {
  BUSCA, SOM, atividade, buscar, estranhar, fugirDoLocal, gritar, ouvir, perderHeroi, receberPista, sortearPista,
} from '../src/regras/busca.js';
import { VISAO, blocosMaisProximos, goblinRevela } from '../src/regras/visao.js';
import { danoDoGoblin, mutar, parteDoPeso, sortearMutacoes, velocidadeDoGoblin, xpDoGoblin } from '../src/regras/mutacoes.js';
import {
  ARCO, criarFlecha, danoNoEscudo, fazerSangrar, forcaDaCarga, lentidaoDaCarga, mapaDaFlecha, moverFlecha, sangrar,
} from '../src/regras/arco.js';
import { BAU, corDoPonto, criarConteudo, fraseDoMenu, pontoVisivel } from '../src/regras/bau.js';
import { AVISO, alturaDosAvisos } from '../src/regras/avisos.js';
import { AJUSTES, NASCIMENTO, avisosDosAjustes, chanceSemArma, escolherNascimento, sortearTipo } from '../src/regras/nascimento.js';
import {
  STATUS, resetarStatus, vidaDoRascunho, calcularAtributos, confirmarRascunho, criarPersonagem, criarRascunho, manterProporcao, podeSomar, pontosLivres,
  sortearGolpe, efeitoDosItens, efeitosDoItem,
} from '../src/regras/atributos.js';
import {
  ITENS, TAMANHO_MOCHILA, armaEmUso, armaReserva, destinoNatural, guardarItem, moverItem, trocarArma,
} from '../src/regras/itens.js';
import { criarProgresso, feridasDoCoracao, ganharXp, xpParaSubir } from '../src/regras/progresso.js';
import {
  CONTRA, ESCUDO, GOBLIN, HEROI, PRIMEIROS, SEM_ATORDOAR, aparar, atacaComEscudo, atordoar, atordoarHeroi, baterComEscudo, criarGoblin, criarLutador,
  contraGolpearComEscudo, escolherAlvo, estaDeFrente, golpeAcerta, olhar, pensarGoblin, perceberGolpe, planejarContraGolpe,
  reagir, seguirContraGolpe, sofrerDano,
} from '../src/regras/combate.js';

const cacando = (opcoes) => ({ ...criarGoblin(opcoes), estado: 'perseguindo', viuEm: 0 });

test('mapa: todo goblin alcança o herói e nenhum o vê no começo', () => {
  const mapa = lerMapa();
  const distancias = calcularDistancias(mapa, mapa.heroi);
  assert.ok(mapa.goblins.length > 0);
  for (const goblin of mapa.goblins) {
    const { x, y } = tileEm(goblin);
    assert.ok(distancias[y * mapa.largura + x] > 0, `goblin preso em ${x},${y}`);
    const longe = Math.hypot(goblin.x - mapa.heroi.x, goblin.y - mapa.heroi.y);
    assert.ok(longe > GOBLIN.visao, `goblin perto demais em ${x},${y}`);
  }
});

test('baú: é sólido, dá para chegar até ele, e o ponto não pisca no limite', () => {
  const mapa = lerMapa();
  const { x, y } = mapa.bau.tile;
  assert.ok(mapa.fechado(x, y));
  assert.equal(mapa.celulas[y][x], '_'); // o chão continua desenhado embaixo dele
  const distancias = calcularDistancias(mapa, mapa.heroi);
  assert.ok(distancias[(y + 1) * mapa.largura + x] > 0);
  assert.equal(distancias[y * mapa.largura + x], -1); // nenhum goblin anda nem nasce ali

  const meio = (BAU.mostrarPonto + BAU.esconderPonto) / 2;
  assert.equal(pontoVisivel(false, meio), false);
  assert.equal(pontoVisivel(true, meio), true);
  assert.equal(pontoVisivel(false, BAU.mostrarPonto), true);
  assert.equal(pontoVisivel(true, BAU.esconderPonto + 1), false);
});

test('mapa: nenhuma árvore invade parede ou lago', () => {
  const { celulas } = lerMapa();
  const lista = (letras) => celulas.flatMap((linha, y) => linha.flatMap((letra, x) => (
    letras.includes(letra) ? [{ letra, x, y }] : [])));
  for (const arvore of lista('T')) {
    const centro = (arvore.x + 0.5) * TILE;
    const base = (arvore.y + 1) * TILE;
    for (const outro of lista('#~')) {
      const esquerda = outro.x * TILE;
      const pe = (outro.y + 1) * TILE;
      const topo = pe - (outro.letra === '#' ? ALTURA_MURO : TILE);
      const invade = centro + ARVORE.direita > esquerda
        && centro - ARVORE.esquerda < esquerda + TILE
        && base > topo && base - ARVORE.altura < pe;
      assert.ok(!invade, `árvore em ${arvore.x},${arvore.y} invade ${outro.letra} em ${outro.x},${outro.y}`);
    }
  }
});

// Anda em linha reta por `segundos` e devolve onde parou, conferindo que nunca entra no tronco.
function andar(inicio, direcao, troncos, segundos, quadros = 60) {
  const ponto = { ...inicio };
  const desvio = criarDesvio();
  const tamanho = Math.hypot(direcao.x, direcao.y);
  const velocidade = { x: (direcao.x / tamanho) * 82, y: (direcao.y / tamanho) * 82 };
  for (let i = 0; i < segundos * quadros; i++) {
    const v = contornarTroncos(ponto, velocidade, troncos, 1 / quadros, desvio);
    ponto.x += v.x / quadros;
    ponto.y += v.y / quadros;
    for (const t of troncos) assert.ok(Math.hypot(ponto.x - t.x, ponto.y - t.y) > RAIO_TRONCO - 1, 'entrou no tronco');
  }
  return ponto;
}

test('troncos: em qualquer direção, o herói contorna em vez de travar', () => {
  for (const quadros of [30, 60, 120]) {
    for (let graus = 0; graus < 360; graus += 15) {
      for (const lateral of [-6, 0, 6]) {
        const d = { x: Math.cos((graus * Math.PI) / 180), y: Math.sin((graus * Math.PI) / 180) };
        const inicio = { x: -d.x * 30 - d.y * lateral, y: -d.y * 30 + d.x * lateral };
        const fim = andar(inicio, d, [{ x: 0, y: 0 }], 1.2, quadros);
        assert.ok(fim.x * d.x + fim.y * d.y > 30, `travou a ${graus} graus, ${quadros} quadros`);
      }
    }
  }
});

test('troncos: contorna duas árvores coladas, mesmo mirando no vão', () => {
  const par = [{ x: -8, y: 0 }, { x: 8, y: 0 }];
  for (const x of [-9, -1, 0, 1, 9]) {
    assert.ok(andar({ x, y: 40 }, { x: 0, y: -1 }, par, 2).y < -30, `travou em x=${x}`);
  }
});

test('troncos: passa no vão entre árvores na diagonal ou com um quadrado livre, mesmo desalinhado', () => {
  for (const [dx, dy] of [[16, 16], [16, -16], [32, 0], [0, 32], [32, 16]]) {
    const par = [{ x: -dx / 2, y: -dy / 2 }, { x: dx / 2, y: dy / 2 }];
    const distancia = Math.hypot(dx, dy);
    const frente = { x: -dy / distancia, y: dx / distancia }; // atravessa o vão
    for (const quadros of [10, 30, 60, 120]) {
      for (const lado of [-5, -2, 0, 2, 5]) {
        const inicio = { x: -frente.x * 30 + (dx / distancia) * lado, y: -frente.y * 30 + (dy / distancia) * lado };
        let ponto = inicio;
        const desvio = criarDesvio();
        for (let i = 0; i < quadros * 0.95; i++) {
          const v = contornarTroncos(ponto, { x: frente.x * 82, y: frente.y * 82 }, par, 1 / quadros, desvio);
          ponto = { x: ponto.x + v.x / quadros, y: ponto.y + v.y / quadros };
          // Perto da linha entre os troncos, tem de estar no meio deles, e não dando a volta por fora.
          if (Math.abs(ponto.x * frente.x + ponto.y * frente.y) < 5) {
            const deLado = Math.abs(ponto.x * dx + ponto.y * dy) / distancia;
            assert.ok(deLado < distancia / 2, `deu a volta: vão ${dx},${dy}, lado ${lado}, ${quadros} quadros`);
          }
        }
        assert.ok(ponto.x * frente.x + ponto.y * frente.y > 25, `não passou: vão ${dx},${dy}, lado ${lado}, ${quadros} quadros`);
      }
    }
  }
});

test('troncos: ninguém se esconde entre árvores; o goblin chega e os golpes valem', () => {
  const mapa = lerMapa([
    '###########', '#.........#', '#...T.....#', '#....T....#', '#.........#', '#..T.T....#',
    '#....H....#', '#.TT......#', '#.........#', '###########',
  ]);
  const esconderijos = [];
  for (let y = 20; y < 140; y += 4) {
    for (let x = 20; x < 156; x += 4) {
      const perto = Math.min(...mapa.troncos.map((t) => Math.hypot(t.x - x, t.y - y)));
      if (perto > RAIO_TRONCO + 0.2 && perto < 14) esconderijos.push({ x, y });
    }
  }
  assert.ok(esconderijos.length > 30);
  for (const alvo of esconderijos) {
    const distancias = calcularDistancias(mapa, alvo);
    for (const inicio of [{ x: 24, y: 24 }, { x: 152, y: 24 }, { x: 24, y: 136 }, { x: 152, y: 136 }]) {
      let ponto = inicio;
      const desvio = criarDesvio();
      const chegou = () => Math.hypot(alvo.x - ponto.x, alvo.y - ponto.y) <= GOBLIN.distanciaAtaque && caminhoLivre(mapa, ponto, alvo);
      for (let i = 0; i < 600 && !chegou(); i++) {
        const destino = caminhoLivre(mapa, ponto, alvo, 5) ? alvo : proximoPasso(mapa, distancias, ponto, alvo);
        assert.ok(destino, `sem caminho em ${ponto.x},${ponto.y}`);
        const d = Math.hypot(destino.x - ponto.x, destino.y - ponto.y) || 1;
        const para = { x: ((destino.x - ponto.x) / d) * GOBLIN.velocidade, y: ((destino.y - ponto.y) / d) * GOBLIN.velocidade };
        const v = contornarTroncos(ponto, para, mapa.troncos, 1 / 60, desvio);
        ponto = { x: ponto.x + v.x / 60, y: ponto.y + v.y / 60 };
      }
      assert.ok(chegou(), `goblin de ${inicio.x},${inicio.y} não alcançou ${alvo.x},${alvo.y}; parou em ${ponto.x.toFixed(1)},${ponto.y.toFixed(1)}`);
    }
  }
});

test('mapa: recusa linhas de tamanhos diferentes e mapa sem herói', () => {
  assert.throws(() => lerMapa(['TTT', 'TH']), /mesmo comprimento/);
  assert.throws(() => lerMapa(['T.T']), /precisa de um H/);
});

test('navegação: contorna o muro em vez de atravessar', () => {
  const mapa = lerMapa(['#######', '#H.#..#', '#..#..#', '#.....#', '#######']);
  const alvo = mapa.heroi;
  const distancias = calcularDistancias(mapa, alvo);
  let ponto = { x: 5.5 * 16, y: 1.5 * 16 };
  assert.equal(caminhoLivre(mapa, ponto, alvo), false);
  for (let i = 0; i < 20 && Math.hypot(ponto.x - alvo.x, ponto.y - alvo.y) > 1; i++) {
    const proximo = proximoPasso(mapa, distancias, ponto, alvo);
    assert.ok(caminhoLivre(mapa, ponto, proximo, 5), 'passou raspando em um canto');
    ponto = proximo;
  }
  assert.deepEqual(ponto, alvo);
});

test('combate: a proteção evita dano em sequência e a vida não fica negativa', () => {
  const heroi = criarLutador(20);
  assert.equal(sofrerDano(heroi, 15, 1000, 700), true);
  assert.equal(sofrerDano(heroi, 15, 1699, 700), false);
  assert.equal(heroi.vida, 5);
  assert.equal(sofrerDano(heroi, 15, 1700, 700), true);
  assert.equal(heroi.vida, 0);
  assert.equal(sofrerDano(heroi, 15, 9999, 700), false);
});

test('combate: o golpe acerta na frente, não atrás nem longe', () => {
  const origem = { x: 0, y: 0 };
  assert.equal(golpeAcerta(origem, 0, { x: 20, y: 5 }, HEROI), true);
  assert.equal(golpeAcerta(origem, 0, { x: -20, y: 0 }, HEROI), false);
  assert.equal(golpeAcerta(origem, 0, { x: 40, y: 0 }, HEROI), false);
  assert.equal(golpeAcerta(origem, Math.PI, { x: -20, y: -1 }, HEROI), true); // virada de ±180 graus
});

test('goblin: percebe, prepara, golpeia uma vez e descansa', () => {
  const goblin = criarGoblin();
  const perto = { distancia: 10, ve: true };
  pensarGoblin(goblin, { distancia: 50, ve: false }, 0);
  assert.equal(goblin.estado, 'parado');
  pensarGoblin(goblin, perto, 0);
  pensarGoblin(goblin, perto, 0);
  assert.equal(goblin.estado, 'preparando');
  assert.equal(pensarGoblin(goblin, perto, GOBLIN.preparo - 1), false);
  assert.equal(pensarGoblin(goblin, perto, GOBLIN.preparo), true);
  assert.equal(pensarGoblin(goblin, perto, GOBLIN.preparo + 1), false);
  assert.equal(goblin.estado, 'descansando');
});

test('goblin: levar um golpe interrompe o ataque; longe demais, ele desiste', () => {
  const goblin = criarGoblin();
  goblin.estado = 'preparando';
  goblin.ate = 100;
  atordoar(goblin, 50);
  assert.equal(pensarGoblin(goblin, { distancia: 10, ve: true }, 100), false);
  pensarGoblin(goblin, { distancia: 10, ve: true }, 50 + GOBLIN.atordoado);
  assert.equal(goblin.estado, 'perseguindo');
  pensarGoblin(goblin, { distancia: GOBLIN.desiste + 1, ve: true }, 1000);
  assert.equal(goblin.estado, 'procurando');
});

test('transparência: goblin parado e longe não revela; perseguindo ou perto, sim', () => {
  assert.equal(goblinRevela('parado', VISAO.distancia + 1), false);
  assert.equal(goblinRevela('parado', VISAO.distancia), true);
  for (const estado of ['perseguindo', 'preparando', 'descansando', 'atordoado']) {
    assert.equal(goblinRevela(estado, 500), true);
  }
});

test('transparência: abre os blocos mais próximos, sem passar do fim da parede', () => {
  const centros = [8, 24, 40, 56, 72];
  assert.deepEqual(blocosMaisProximos(centros, 38, 2).sort(), [1, 2]);
  assert.deepEqual(blocosMaisProximos(centros, 38, 4).sort(), [0, 1, 2, 3]);
  assert.deepEqual(blocosMaisProximos(centros, 5, 4).sort(), [0, 1, 2, 3]);
  assert.deepEqual(blocosMaisProximos([8], 8, 4), [0]);
});

test('passos: a mesma distância dá a mesma pose, em qualquer taxa de imagens', () => {
  const andar = (velocidade, hz, segundos) => {
    const passos = criarPassos();
    let quadro;
    for (let i = 0; i < hz * segundos; i++) quadro = avancarPassos(passos, velocidade / hz, true, 1000 / hz);
    return quadro;
  };
  for (const hz of [30, 60, 90, 120]) {
    assert.equal(andar(41, hz, 1), andar(41, 144, 1));
    assert.equal(andar(82, hz, 1), andar(41, hz, 2)); // rapidez diferente, mesma distância
  }
});

test('passos: as pernas do herói não trocam de pose mais rápido que as do goblin', () => {
  const trocas = (velocidade, passada) => (velocidade / passada) * 8;
  assert.ok(trocas(HEROI.velocidade, PASSADA_HEROI) <= trocas(GOBLIN.velocidade, PASSADA));
  assert.ok(trocas(HEROI.velocidade, PASSADA_HEROI_LADO) < 12); // de lado, ainda mais calmas
});

test('passos: quem empurra uma parede para de mexer as pernas', () => {
  const passos = criarPassos();
  assert.notEqual(avancarPassos(passos, PASSADA / 4, true, 16), null);
  assert.notEqual(avancarPassos(passos, 0, true, 50), null); // uma falha curta não interrompe
  assert.equal(avancarPassos(passos, 0, true, 60), null);
  assert.equal(avancarPassos(passos, 5, false, 16), null);
});

test('mira do toque: o goblin mais perto até 4 quadrados, nunca atrás de um obstáculo', () => {
  const origem = { x: 0, y: 0 };
  const perto = { x: -40, y: 0 };
  const medio = { x: 0, y: 50 };
  const longe = { x: 65, y: 0 };
  const sempre = () => true;
  const parado = { x: 0, y: 0 };
  assert.equal(escolherAlvo(origem, parado, [longe, medio, perto], sempre), perto);
  assert.equal(escolherAlvo(origem, parado, [longe, medio, perto], (a) => a !== perto), medio);
  assert.equal(escolherAlvo(origem, parado, [longe], sempre), undefined);
  // Com dois ao alcance da espada, vale o que está para onde o jogador anda.
  const colado = { x: -12, y: 0 };
  const naFrente = { x: 25, y: 0 };
  assert.equal(escolherAlvo(origem, { x: 1, y: 0 }, [colado, naFrente], sempre), naFrente);
  assert.equal(escolherAlvo(origem, { x: 0, y: 1 }, [perto, medio], sempre), perto); // o da frente está longe da espada
  assert.equal(HEROI.mira, 4 * 16);
});

test('empurrão: ninguém entra em muro ou borda; desliza ou fica na última posição boa', () => {
  const { fechado } = lerMapa(['#####', '#H..#', '#...#', '#####']);
  const corpo = { width: 10, height: 8 };
  const mover = (x, y, livre = { x: 20, y: 20 }) => semInvadir({ x, y }, livre, corpo, fechado);
  assert.deepEqual(mover(30, 24), { x: 30, y: 24 }); // chão livre
  assert.deepEqual(mover(16, 16), { x: 16, y: 16 }); // encostado nos dois muros
  assert.deepEqual(mover(22, 12), { x: 22, y: 20 }); // desliza ao longo do muro de cima
  assert.deepEqual(mover(12, 24), { x: 20, y: 24 });
  assert.deepEqual(mover(10, 10), { x: 20, y: 20 }); // canto: fica onde estava
  assert.deepEqual(mover(-40, -40), { x: 20, y: 20 }); // fora do mapa
});

test('direção: oito desenhos, com folga para não ficar trocando entre dois vizinhos', () => {
  const desenho = (x, y) => {
    const { lado, espelhado } = desenhoDoSetor(setorDe(x, y));
    return `${lado}${espelhado ? ' espelhado' : ''}`;
  };
  assert.deepEqual(
    [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]].map(([x, y]) => desenho(x, y)),
    ['lado', 'frente-lado', 'frente', 'frente-lado espelhado', 'lado espelhado', 'costas-lado espelhado', 'costas', 'costas-lado'],
  );
  const em = (graus, atual) => setorDe(Math.cos(graus * Math.PI / 180), Math.sin(graus * Math.PI / 180), atual);
  assert.equal(em(24, 0), 0); // passou pouco do limite de 22,5 graus: fica
  assert.equal(em(21, 1), 1);
  assert.equal(em(30, 0), 1); // passou bem: troca
  assert.equal(em(-10, 7), 0);
  assert.equal(em(180, 0), 4);
});

test('goblin: com arma tira mais vida do que sem', () => {
  for (const arma of GOBLIN.armas) assert.ok(GOBLIN.dano[arma] > 0, arma);
  assert.deepEqual(GOBLIN.dano, { punho: 10, adaga: 20, faca: 25, escudo: 10 });
});

test('XP: cada nível custa mais, a sobra continua e não há limite', () => {
  assert.deepEqual([1, 2, 3].map(xpParaSubir), [20, 30, 40]);
  const progresso = criarProgresso();
  assert.equal(ganharXp(progresso, 10), 0);
  assert.equal(ganharXp(progresso, 15), 1);
  assert.deepEqual(progresso, { nivel: 2, xp: 5 });
  assert.equal(ganharXp(progresso, 70), 2); // 25 para o nível 3, 40 para o 4 e sobram 5
  assert.deepEqual(progresso, { nivel: 4, xp: 5 });
  ganharXp(progresso, 1e6);
  assert.ok(progresso.nivel > 100);
});

test('coração: inteiro só com a vida cheia e pior a cada faixa', () => {
  assert.deepEqual([100, 85, 60, 30, 0].map((vida) => feridasDoCoracao(vida, 100)), [0, 1, 2, 3, 4]);
});

test('progresso: aceita o que um dia for guardado e ignora dados estragados', () => {
  const guardado = JSON.parse(JSON.stringify({ nivel: 4, xp: 15 }));
  assert.deepEqual(criarProgresso(guardado), { nivel: 4, xp: 15 });
  for (const ruim of [null, {}, { nivel: 0, xp: 0 }, { nivel: '3', xp: 0 }, { nivel: 2, xp: -5 }, { nivel: 1, xp: 20 }]) {
    assert.deepEqual(criarProgresso(ruim), { nivel: 1, xp: 0 });
  }
});

test('escudo: defende, espera 0,8 s, aguenta 130 de dano e quebra', () => {
  const goblin = cacando({ escudo: true });
  assert.equal(goblin.escudo, 130);
  assert.equal(reagir(goblin, 1000, 0), 'defende');
  aparar(goblin, 20, 1000);
  assert.equal(goblin.escudo, 110);
  assert.equal(goblin.vida, GOBLIN.vida); // o dano foi só para o escudo
  assert.equal(reagir(goblin, 1799, 0), 'erra');
  let agora = 1800;
  let aparados = 1;
  for (; reagir(goblin, agora, 0) === 'defende'; agora += ESCUDO.espera) {
    aparar(goblin, 20, agora);
    aparados++;
  }
  assert.equal(aparados, 7);
  assert.equal(goblin.escudo, 0);
  assert.equal(reagir(cacando(), 0), 'erra'); // sem escudo
});

test('escudo: durante o "!", o goblin defende, continua o ataque ou erra', () => {
  const { defende, continua } = ESCUDO.noAviso;
  assert.ok(defende + continua < 1);
  const goblin = criarGoblin({ escudo: true });
  goblin.estado = 'preparando';
  goblin.ate = 300;
  assert.equal(reagir(goblin, 0, defende - 0.01), 'defende');
  assert.equal(reagir(goblin, 0, defende), 'continua');
  assert.equal(reagir(goblin, 0, defende + continua), 'erra');
  aparar(goblin, 20, 0);
  assert.equal(goblin.estado, 'perseguindo'); // trocou o ataque pela defesa
  assert.equal(reagir(goblin, 800, ESCUDO.chanceDeDefender - 0.01), 'defende'); // fora do "!"
  assert.equal(reagir(goblin, 800, ESCUDO.chanceDeDefender), 'erra');
  atordoar(goblin, 0);
  assert.equal(reagir(goblin, 5000, 0), 'erra');
});

test('escudo: ataques sem parar deixam o goblin em guarda até pararem ou o escudo quebrar', () => {
  const goblin = cacando({ escudo: true });
  const perto = { distancia: 15, ve: true };
  perceberGolpe(goblin, 0);
  perceberGolpe(goblin, 600);
  assert.equal(goblin.estado, 'perseguindo');
  perceberGolpe(goblin, 1200);
  assert.equal(goblin.estado, 'guarda');
  for (let agora = 1200; goblin.escudo > 20; agora += 600) { // sem os 0,8 s de espera, e sem atacar
    perceberGolpe(goblin, agora);
    assert.equal(reagir(goblin, agora, 0.99), 'defende');
    aparar(goblin, 20, agora);
    assert.equal(pensarGoblin(goblin, perto, agora + 500), false);
    assert.equal(goblin.estado, 'guarda');
  }
  aparar(goblin, 20, 5000);
  assert.deepEqual([goblin.escudo, goblin.estado], [0, 'perseguindo']);

  const calmo = cacando({ escudo: true });
  for (const agora of [0, 600, 1200]) perceberGolpe(calmo, agora);
  pensarGoblin(calmo, perto, 1200 + ESCUDO.insistencia.guarda);
  assert.equal(calmo.estado, 'perseguindo'); // o herói parou
  for (const agora of [5000, 6000, 7000, 8000]) perceberGolpe(calmo, agora);
  assert.equal(calmo.estado, 'perseguindo'); // golpes espaçados não contam
  const sem = cacando();
  for (const agora of [0, 600, 1200]) perceberGolpe(sem, agora);
  assert.equal(sem.estado, 'perseguindo');
});

test('atordoamento: 0,8 s e depois 1 s de proteção, sempre igual', () => {
  const primeiro = atordoarHeroi(SEM_ATORDOAR, 1000);
  assert.equal(primeiro.ate, 1800);
  assert.equal(atordoarHeroi(primeiro, 1700), primeiro); // já está atordoado
  assert.equal(atordoarHeroi(primeiro, 2799), primeiro); // protegido
  const segundo = atordoarHeroi(primeiro, 2800);
  assert.equal(segundo.ate, 3600); // logo depois de outro, dura o mesmo
  assert.equal(atordoarHeroi(segundo, 4599), segundo);
});

test('movimento: o herói para no goblin, desliza de lado e sempre consegue se afastar', () => {
  const dt = 1 / 60;
  const andar = (centro, velocidade, goblins, quadros = 120) => {
    const p = { ...centro };
    let menor = Infinity;
    for (let i = 0; i < quadros; i++) {
      const v = pararNosGoblins(p, velocidade, goblins, dt);
      p.x += v.x * dt;
      p.y += v.y * dt;
      menor = Math.min(menor, ...goblins.map((g) => Math.hypot(p.x - g.x, p.y - g.y)));
    }
    return { ...p, menor };
  };
  const goblin = { x: 50, y: 0 };
  for (const y of [0, 3, -6]) { // de frente, mesmo fora do centro
    const { x, menor } = andar({ x: 0, y }, { x: 82, y: 0 }, [goblin]);
    assert.ok(x < 50 && menor > ENCOSTADO - 0.1, `parou em ${x}`);
  }
  const deLado = andar({ x: 0, y: 9 }, { x: 82, y: 0 }, [goblin]);
  assert.ok(deLado.x > 100 && deLado.menor > ENCOSTADO - 0.1);
  assert.ok(andar({ x: 48, y: 0 }, { x: -82, y: 0 }, [goblin], 60).x < -20); // empurrado para dentro dele, sai
  const muralha = [-9, 0, 9].map((y) => ({ x: 50, y }));
  assert.ok(andar({ x: 0, y: 4 }, { x: 58, y: 58 }, [...muralha, { x: 40, y: 60 }]).menor > ENCOSTADO - 0.1);
  assert.ok(andar({ x: 0, y: 0 }, { x: 82, y: 0 }, [goblin], 1).x > 1.3); // longe, nada muda
  for (const lento of [0.05, 0.1]) assert.ok(pararNosGoblins({ x: 35, y: 0 }, { x: 200, y: 0 }, [goblin], lento).x * lento <= 5.01); // poucas imagens por segundo
});

const emGuarda = () => {
  const goblin = cacando({ escudo: true });
  for (const agora of [0, 600, 1200]) perceberGolpe(goblin, agora);
  return goblin;
};
const segurando = { insiste: true, perto: true };

test('contra-golpe de escudo: "!" curto e o golpe junto com o do herói, com 5 de dano', () => {
  const goblin = emGuarda();
  planejarContraGolpe(goblin, false, 1200, [CONTRA.chance, 0, 0]);
  assert.equal(goblin.contra, null); // nem todo golpe defendido tem resposta
  planejarContraGolpe(goblin, false, 1200, [0, 0, 0]);
  assert.equal(seguirContraGolpe(goblin, segurando, 1649), false);
  assert.equal(goblin.contra.avisou, false);
  seguirContraGolpe(goblin, segurando, 1650);
  assert.equal(goblin.contra.avisou, true); // 0,15 s antes do próximo golpe
  assert.deepEqual(contraGolpearComEscudo(goblin, 1800, 0.49), { dano: 5, atordoa: true });
  assert.equal(contraGolpearComEscudo(goblin, 1800), null); // um só
  planejarContraGolpe(goblin, false, 1800 + CONTRA.intervalo - 1, [0, 0, 0]);
  assert.equal(goblin.contra, null); // espera antes do seguinte
  planejarContraGolpe(goblin, false, 1800 + CONTRA.intervalo, [0, 0, 0]);
  goblin.contra.avisou = true;
  assert.deepEqual(contraGolpearComEscudo(goblin, 3600, 0.5), { dano: 5, atordoa: false });
  assert.equal(goblin.escudo, ESCUDO.durabilidade); // não gasta o escudo
});

test('contra-golpe: não sai para quem parou de atacar, está longe ou quebrou a guarda', () => {
  for (const tipo of [0, 0.99]) {
    const parou = emGuarda();
    planejarContraGolpe(parou, true, 1200, [0, tipo, 0.99]);
    assert.equal(seguirContraGolpe(parou, { insiste: false, perto: true }, 1300), false);
    assert.equal(parou.contra, null);
    const longe = emGuarda();
    planejarContraGolpe(longe, true, 1200, [0, tipo, 0.99]);
    seguirContraGolpe(longe, { insiste: true, perto: false }, 1700);
    assert.equal(longe.contra, null);
    const atordoado = emGuarda();
    planejarContraGolpe(atordoado, true, 1200, [0, tipo, 0.99]);
    seguirContraGolpe(atordoado, segurando, 1700);
    atordoar(atordoado, 1710);
    assert.equal(contraGolpearComEscudo(atordoado, 1800), null);
    assert.equal(seguirContraGolpe(atordoado, segurando, 1800), false);
    assert.equal(atordoado.contra, null);
  }
  // Soltou o botão já com o "!" do escudo: sem o golpe do herói, o dele não sai.
  const soltou = emGuarda();
  planejarContraGolpe(soltou, false, 1200, [0, 0, 0]);
  seguirContraGolpe(soltou, segurando, 1700);
  seguirContraGolpe(soltou, { insiste: false, perto: true }, 1800 + CONTRA.folga);
  assert.equal(soltou.contra, null);
  const calmo = cacando({ escudo: true });
  planejarContraGolpe(calmo, false, 0, [0, 0, 0]);
  assert.equal(calmo.contra, null); // fora da guarda
});

test('contra-golpe com a mão ou a arma: em qualquer momento até o próximo golpe do herói', () => {
  for (const [momento, sai] of [[0, 1350], [0.5, 1575], [1, 1800]]) {
    const goblin = emGuarda();
    planejarContraGolpe(goblin, true, 1200, [0, CONTRA.comEscudo.armado, momento]);
    seguirContraGolpe(goblin, segurando, sai - CONTRA.aviso);
    assert.equal(goblin.contra.avisou, true);
    assert.equal(seguirContraGolpe(goblin, segurando, sai - 1), false);
    assert.equal(contraGolpearComEscudo(goblin, sai - 1), null);
    assert.equal(seguirContraGolpe(goblin, segurando, sai), true);
    assert.equal(goblin.estado, 'guarda');
  }
});

test('golpe pelas costas não é defendido, nem se o goblin virar em cima da hora', () => {
  const goblin = emGuarda();
  const esquerda = Math.PI;
  olhar(goblin, 0, 0); // olha para a direita
  assert.equal(estaDeFrente(goblin, 0, 1000), true);
  assert.equal(estaDeFrente(goblin, -Math.PI / 2, 1000), true); // de lado ainda dá
  assert.equal(estaDeFrente(goblin, esquerda, 1000), false);
  olhar(goblin, esquerda, 1000); // virou para o herói
  assert.equal(estaDeFrente(goblin, esquerda, 1000 + ESCUDO.virada - 1), false);
  assert.equal(estaDeFrente(goblin, esquerda, 1000 + ESCUDO.virada), true);
  assert.equal(reagir(goblin, 1200, 0, false), 'erra'); // nem em guarda
  goblin.estado = 'perseguindo';
  assert.equal(reagir(goblin, 1200, 0, false), 'erra');
  assert.equal(reagir(goblin, 1200, 0, true), 'defende');
});

test('ataque de escudo: só sem arma, gasta o escudo e às vezes atordoa', () => {
  const goblin = criarGoblin({ escudo: true });
  assert.equal(atacaComEscudo(goblin, false, 0.49), true);
  assert.equal(atacaComEscudo(goblin, false, 0.5), false);
  assert.equal(atacaComEscudo(goblin, true, 0), false);
  assert.equal(baterComEscudo(goblin, 0.19), true);
  assert.equal(baterComEscudo(goblin, 0.2), false);
  assert.equal(goblin.escudo, ESCUDO.durabilidade - 2 * ESCUDO.gasto);
  goblin.escudo = 0;
  assert.equal(atacaComEscudo(goblin, false, 0), false);
});

test('tipos: o sorteio respeita as chances e os primeiros goblins já mostram todos', () => {
  const contar = (lista) => lista.reduce((c, { arma, escudo }) => {
    const tipo = `${arma === 'punho' ? 'sem' : 'com'} arma${escudo ? ' e escudo' : ''}`;
    return { ...c, [tipo]: (c[tipo] ?? 0) + 1 };
  }, {});
  const sortear = (valores) => {
    const lista = [];
    for (let a = 0; a < 100; a++) for (let e = 0; e < 100; e++) lista.push(sortearTipo(valores, (a + 0.5) / 100, (e + 0.5) / 100));
    return lista;
  };
  const parte = (lista, serve) => Math.round((lista.filter(serve).length / lista.length) * 100);
  const padrao = Object.fromEntries(Object.entries(AJUSTES).map(([nome, a]) => [nome, a.padrao]));
  const porTipo = Object.entries(contar(sortear(padrao))).map(([tipo, n]) => [tipo, Math.round(n / 100)]);
  assert.deepEqual(Object.fromEntries(porTipo), { 'sem arma': 25, 'com arma': 35, 'sem arma e escudo': 25, 'com arma e escudo': 15 });
  // Cada controle dá mesmo a porcentagem que mostra, inclusive nos extremos.
  for (const [chanceAdaga, chanceFaca, chanceEscudo] of [[0, 0, 40], [100, 0, 0], [0, 100, 100], [10, 70, 90], [60, 15, 25], [50, 50, 50]]) {
    const valores = { chanceAdaga, chanceFaca, chanceEscudo };
    const lista = sortear(valores);
    assert.deepEqual([
      parte(lista, (g) => g.arma === 'adaga'), parte(lista, (g) => g.arma === 'faca'), parte(lista, (g) => g.arma === 'punho'),
    ], [chanceAdaga, chanceFaca, chanceSemArma(valores)]);
    assert.ok(Math.abs(parte(lista, (g) => g.escudo) - chanceEscudo) <= 1, JSON.stringify(valores));
  }
  assert.deepEqual(avisosDosAjustes(padrao), []);
  assert.equal(avisosDosAjustes({ chanceAdaga: 40, chanceFaca: 25, chanceEscudo: 55, tempoGoblins: 5 }).length, 3);
  assert.equal(avisosDosAjustes({ ...padrao, tempoGoblins: 11 }).length, 1);
  assert.equal(Object.keys(contar(PRIMEIROS)).length, 4);
  assert.equal(PRIMEIROS.length, lerMapa().goblins.length);
});

test('avisos sobre os goblins: não encostam nos chifres nem uns nos outros', () => {
  const chifres = 8; // do meio do goblin até a ponta deles
  const so = alturaDosAvisos([{ x: 50, y: 50, largura: 20, exclama: true, chifres: true }])[0];
  assert.ok(50 - chifres - (so + AVISO.barra) >= 2);
  // Dois goblins encostados, em todas as posições em volta e com ou sem "!".
  const caixa = ({ x, largura, exclama }, topo) => ({
    x0: x - largura / 2, x1: x + largura / 2, fim: topo + AVISO.barra,
    comeco: topo - (exclama ? AVISO.exclamacao.altura + AVISO.exclamacao.vao : 0),
  });
  for (let dx = -20; dx <= 20; dx++) {
    for (let dy = -10; dy <= 10; dy++) {
      for (const [e1, e2] of [[true, true], [true, false], [false, true], [false, false]]) {
        const par = [{ x: 50, y: 50, largura: 20, exclama: e1, chifres: true }, { x: 50 + dx, y: 50 + dy, largura: 14, exclama: e2 }];
        const [a, b] = alturaDosAvisos(par).map((topo, i) => caixa(par[i], topo));
        assert.ok(a.x1 <= b.x0 || b.x1 <= a.x0 || a.fim < b.comeco || b.fim < a.comeco, JSON.stringify({ dx, dy, e1, e2, a, b }));
      }
    }
  }
  assert.deepEqual(alturaDosAvisos([]), []);
});

test('Firme: em metade das vezes, apanhar no "!" não cancela o ataque', () => {
  for (const escudo of [false, true]) {
    const goblin = cacando({ escudo });
    goblin.estado = 'preparando';
    assert.equal(reagir(goblin, 0, 0.99, true, 0), 'erra'); // sem a mutação
    mutar(goblin, ['firme']);
    assert.equal(reagir(goblin, 0, 0.99, true, 0.49), 'continua');
    assert.equal(reagir(goblin, 0, 0.99, false, 0.49), 'continua'); // também pelas costas
    assert.equal(reagir(goblin, 0, 0.99, true, 0.5), 'erra');
    goblin.estado = 'perseguindo'; // fora do "!", nada muda
    assert.equal(reagir(goblin, 0, 0.99, true, 0), 'erra');
  }
  const comEscudo = criarGoblin({ escudo: true });
  comEscudo.estado = 'preparando';
  mutar(comEscudo, ['firme']);
  assert.equal(reagir(comEscudo, 0, 0, true, 0), 'defende'); // o escudo vem antes
});

test('mutações: chances, no máximo duas diferentes, e o que cada uma muda', () => {
  const contar = (valores) => {
    const c = { 0: 0, 1: 0, 2: 0, afiada: 0, resistente: 0 };
    for (let i = 0; i < 20000; i++) {
      const sorteios = [(i % 100) / 100, (Math.floor(i / 100) % 100) / 100, Math.floor(i / 10000) / 2, 0];
      const lista = sortearMutacoes({ pesoAfiada: 50, pesoResistente: 50, pesoReforcado: 0, pesoAgil: 0, pesoFirme: 0, ...valores }, true, () => sorteios.shift());
      assert.equal(new Set(lista).size, lista.length);
      c[lista.length]++;
      for (const nome of lista) c[nome]++;
    }
    return Object.fromEntries(Object.entries(c).map(([nome, n]) => [nome, n / 200]));
  };
  assert.deepEqual(contar({ chanceMutacao: 40, chanceDuas: 25 }), { 0: 60, 1: 30, 2: 10, afiada: 25, resistente: 25 });
  assert.equal(contar({ chanceMutacao: 0, chanceDuas: 100 })[0], 100);
  assert.equal(contar({ chanceMutacao: 100, chanceDuas: 100 })[2], 100);
  // Os pesos: só uma ligada nunca dá duas, nenhuma ligada não dá mutação, e 75 com 25 divide em 3 para 1.
  const so = contar({ chanceMutacao: 100, chanceDuas: 100, pesoAfiada: 0 });
  assert.deepEqual([so[1], so.resistente], [100, 100]);
  assert.equal(contar({ chanceMutacao: 100, chanceDuas: 0, pesoAfiada: 0, pesoResistente: 0 })[0], 100);
  const pesos = { chanceMutacao: 100, chanceDuas: 0, pesoAfiada: 75, pesoResistente: 25, pesoReforcado: 0, pesoAgil: 0, pesoFirme: 0 };
  const afiadas = Array.from({ length: 100 }, (_, i) => {
    const sorteios = [0, 0.5, i / 100];
    return sortearMutacoes(pesos, true, () => sorteios.shift())[0];
  }).filter((nome) => nome === 'afiada');
  assert.equal(afiadas.length, 75);
  assert.equal(parteDoPeso(pesos, 'pesoAfiada'), 75);
  assert.equal(parteDoPeso({ pesoAfiada: 0, pesoResistente: 0, pesoReforcado: 0, pesoAgil: 0, pesoFirme: 0 }, 'pesoAfiada'), 0);
  assert.deepEqual(['punho', 'adaga', 'faca'].map((arma) => danoDoGoblin(arma, ['afiada'])), [13, 25, 31]);
  assert.deepEqual(['punho', 'adaga', 'faca'].map((arma) => danoDoGoblin(arma, ['resistente'])), [10, 20, 25]);
  const nascer = (mutacoes, escudo = true) => {
    const goblin = criarGoblin({ escudo });
    mutar(goblin, mutacoes);
    return [goblin.vida, goblin.vidaMaxima, goblin.escudo, goblin.escudoMaximo, Math.round(goblin.descanso)];
  };
  assert.deepEqual(nascer([]), [80, 80, 130, 130, 650]);
  assert.deepEqual(nascer(['afiada'], false), [80, 80, 0, 0, 650]);
  assert.deepEqual(nascer(['resistente', 'reforcado']), [112, 112, 195, 195, 650]);
  assert.deepEqual(nascer(['agil']), [80, 80, 130, 130, 455]);
  assert.deepEqual([velocidadeDoGoblin([]), velocidadeDoGoblin(['agil'])], [46, 57.5]);
  // Sem escudo, a de escudo nunca sai; com escudo, as quatro saem.
  const iguais = { chanceMutacao: 100, chanceDuas: 100, pesoAfiada: 50, pesoResistente: 50, pesoReforcado: 50, pesoAgil: 50, pesoFirme: 50 };
  const vistas = (temEscudo) => new Set(Array.from({ length: 100 }, (_, i) => {
    const sorteios = [0, 0, (i % 10) / 10, Math.floor(i / 10) / 10];
    const lista = sortearMutacoes(iguais, temEscudo, () => sorteios.shift());
    assert.equal(new Set(lista).size, 2);
    return lista;
  }).flat());
  assert.deepEqual([...vistas(false)].sort(), ['afiada', 'agil', 'firme', 'resistente']);
  assert.equal(vistas(true).size, 5);
  assert.deepEqual([[], ['afiada'], ['afiada', 'resistente']].map(xpDoGoblin), [10, 15, 20]);
  const padrao = Object.fromEntries(Object.entries(AJUSTES).map(([nome, a]) => [nome, a.padrao]));
  assert.equal(avisosDosAjustes({ ...padrao, chanceMutacao: 75, chanceDuas: 55 }).length, 2);
});

test('goblins novos nascem longe, fora da tela, em chão livre e com caminho até o herói', () => {
  const mapa = lerMapa();
  const chao = [];
  for (let y = 0; y < mapa.altura; y++) {
    for (let x = 0; x < mapa.largura; x++) if (!mapa.solido(x, y)) chao.push({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE });
  }
  // Tela do celular deitado e em pé, em pixels do mapa.
  for (const [width, height] of [[399, 162], [189, 373]]) {
    for (const heroi of chao) {
      const vista = {
        x: Math.min(Math.max(heroi.x - width / 2, 0), mapa.largura * TILE - width),
        y: Math.min(Math.max(heroi.y - height / 2, 0), mapa.altura * TILE - height),
        width,
        height,
      };
      const distancias = calcularDistancias(mapa, heroi);
      for (const sorteio of [0, 0.5, 0.999]) {
        const lugar = escolherNascimento(mapa, distancias, heroi, vista, [], sorteio);
        assert.ok(lugar, `sem lugar com o herói em ${heroi.x},${heroi.y}`);
        assert.ok(Math.hypot(lugar.x - heroi.x, lugar.y - heroi.y) >= NASCIMENTO.distancia);
        const { x, y } = tileEm(lugar);
        assert.ok(!mapa.solido(x, y) && distancias[y * mapa.largura + x] > 0);
        const naTela = lugar.x > vista.x && lugar.x < vista.x + width && lugar.y > vista.y && lugar.y < vista.y + height;
        assert.ok(!naTela);
      }
    }
  }
});

test('goblin: perde o herói depois de 2 s sem ver ou a 12 blocos, e vai procurar onde o perdeu', () => {
  const ver = (ve, distancia, agora, goblin) => pensarGoblin(goblin, { distancia, ve, alvo: { x: agora, y: 0 }, rumo: { x: 1, y: 0 } }, agora);
  const goblin = criarGoblin();
  ver(true, 100, 1000, goblin);
  assert.equal(goblin.estado, 'perseguindo');
  ver(false, 100, 2999, goblin);
  assert.equal(goblin.estado, 'perseguindo'); // ainda se lembra
  ver(false, 100, 3000, goblin);
  assert.equal(goblin.estado, 'procurando');
  assert.deepEqual(goblin.pista.alvo, { x: 3000, y: 0 });
  assert.equal(goblin.duvidaAte, 3000 + BUSCA.duvida);
  ver(true, 111, 3100, goblin); // reviu: larga a pista
  assert.deepEqual([goblin.estado, goblin.pista, goblin.duvidaAte], ['perseguindo', null, 0]);
  ver(true, GOBLIN.desiste, 3200, goblin);
  assert.equal(goblin.estado, 'perseguindo');
  ver(true, GOBLIN.desiste + 1, 3300, goblin);
  assert.equal(goblin.estado, 'procurando');
  ver(true, 150, 3400, goblin); // quem já o perdeu só o percebe a 7 blocos
  assert.equal(goblin.estado, 'procurando');
});

test('goblin atingido sem saber do herói vai ver de onde veio a flecha, depois de se recuperar', () => {
  const goblin = criarGoblin();
  atordoar(goblin, 0);
  receberPista(goblin, { x: 50, y: 60 });
  assert.equal(goblin.estado, 'atordoado');
  pensarGoblin(goblin, { distancia: 150, ve: false }, GOBLIN.atordoado);
  assert.equal(goblin.estado, 'procurando');
  assert.deepEqual(goblin.pista.alvo, { x: 50, y: 60 });
});

// Anda como no jogo, sem outros goblins. `visitar` recebe cada passo.
function andarBuscando(mapa, goblin, ponto, segundos, sorteio, visitar) {
  const desvio = criarDesvio();
  const dt = 1 / 60;
  for (let i = 0; i < segundos * 60; i++) {
    const { ponto: destino } = buscar(goblin, { mapa, origem: { ...ponto }, folga: 5, podeCalcular: true }, i * 1000 * dt, sorteio);
    if (destino) {
      const distancia = Math.hypot(destino.x - ponto.x, destino.y - ponto.y) || 1;
      const rapidez = GOBLIN.velocidade * (goblin.estado === 'parado' ? BUSCA.passeio.velocidade : 1);
      const v = contornarTroncos(ponto, {
        x: ((destino.x - ponto.x) / distancia) * rapidez, y: ((destino.y - ponto.y) / distancia) * rapidez,
      }, mapa.troncos, dt, desvio);
      ponto.x += v.x * dt;
      ponto.y += v.y * dt;
    }
    const { x, y } = tileEm(ponto);
    assert.ok(!mapa.fechado(x, y), `entrou em ${x},${y}`);
    visitar?.(i, Boolean(destino));
  }
}
const sortear = (semente) => () => { // sempre a mesma sequência
  semente = (semente * 16807) % 2147483647;
  return semente / 2147483647;
};

test('goblins passeiam sem travar: os primeiros perto de onde nasceram, os outros pelo mapa todo', () => {
  const mapa = lerMapa();
  mapa.goblins.forEach((casa, n) => {
    for (const comCasa of [true, false]) {
      const goblin = criarGoblin({ casa: comCasa ? casa : null });
      const ponto = { ...casa };
      const lugares = new Set();
      let longe = 0;
      let parado = 0;
      let maiorParada = 0;
      let andou = 0;
      let antes = { ...ponto };
      andarBuscando(mapa, goblin, ponto, 180, sortear(n * 100 + 7), (i) => {
        longe = Math.max(longe, Math.hypot(ponto.x - casa.x, ponto.y - casa.y));
        const { x, y } = tileEm(ponto);
        lugares.add(`${x},${y}`);
        if (ponto.x === antes.x && ponto.y === antes.y) parado++;
        else {
          andou++;
          parado = 0;
        }
        maiorParada = Math.max(maiorParada, parado);
        antes = { ...ponto };
      });
      assert.ok(maiorParada < 4 * 60, `${n}: parado por ${maiorParada / 60} s`);
      assert.ok(andou > 90 * 60 * 0.8, `${n}: andou só ${andou / 60} s`);
      assert.ok(lugares.size > (comCasa ? 25 : 60), `${n}: só ${lugares.size} quadrados`);
      if (!comCasa) assert.ok(longe > BUSCA.passeio.pertoDeCasa);
    }
  });
});

test('goblin com pista vai até ela, segue até 5 blocos na direção do herói e volta a passear perto de casa', () => {
  const mapa = lerMapa();
  for (const casa of mapa.goblins) {
    for (const rumo of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }, { x: Math.SQRT1_2, y: -Math.SQRT1_2 }]) {
      const goblin = criarGoblin({ casa });
      const alvo = mapa.heroi;
      receberPista(goblin, alvo, rumo);
      const ponto = { ...casa };
      let maisPerto = Infinity;
      let seguiu = 0;
      let voltou = false;
      andarBuscando(mapa, goblin, ponto, 90, sortear(3), () => {
        const deCasa = Math.hypot(ponto.x - casa.x, ponto.y - casa.y);
        if (goblin.estado === 'parado' && deCasa <= BUSCA.passeio.pertoDeCasa) voltou = true;
        const distancia = Math.hypot(ponto.x - alvo.x, ponto.y - alvo.y);
        maisPerto = Math.min(maisPerto, distancia);
        if (goblin.estado === 'procurando' && maisPerto <= BUSCA.chegou) seguiu = Math.max(seguiu, (ponto.x - alvo.x) * rumo.x + (ponto.y - alvo.y) * rumo.y);
      });
      assert.ok(maisPerto <= BUSCA.chegou, 'não chegou ao último lugar visto');
      assert.ok(seguiu > 3 * TILE && seguiu < 6.5 * TILE, `seguiu ${seguiu / TILE} blocos`);
      assert.equal(goblin.estado, 'parado');
      assert.ok(voltou, 'não voltou para perto de casa');
    }
  }
});

test('herói invisível: quem o persegue o perde na hora, e quem apanha sai do local sem saber dele', () => {
  const heroi = { x: 100, y: 100 };
  for (const estado of ['perseguindo', 'preparando', 'descansando', 'guarda']) {
    const goblin = { ...criarGoblin(), estado, contra: {} };
    perderHeroi(goblin, heroi, { x: 1, y: 0 }, 1000);
    assert.deepEqual([goblin.estado, goblin.contra, goblin.pista.alvo, goblin.duvidaAte], ['procurando', null, heroi, 1000 + BUSCA.duvida]);
    assert.equal(atividade(goblin), 'procurando');
  }
  const calmo = criarGoblin();
  perderHeroi(calmo, heroi, null, 1000);
  assert.deepEqual([calmo.estado, calmo.duvidaAte, atividade(calmo)], ['parado', 0, 'passeando']);

  const mapa = lerMapa();
  for (const lugar of mapa.goblins) {
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const goblin = criarGoblin();
      const origem = { x: lugar.x + x * 20, y: lugar.y + y * 20 };
      atordoar(goblin, 1000);
      fugirDoLocal(goblin, mapa, lugar, origem, 1000);
      perderHeroi(goblin, origem, null, 1016); // não troca a fuga por uma pista do herói
      assert.deepEqual([goblin.estado, atividade(goblin), goblin.duvidaAte], ['atordoado', 'confuso', 1000 + BUSCA.duvida]);
      goblin.estado = 'procurando';
      const ponto = { ...lugar };
      let longe = 0;
      andarBuscando(mapa, goblin, ponto, 8, sortear(3), () => {
        if (goblin.pista?.confuso) longe = Math.max(longe, Math.hypot(ponto.x - lugar.x, ponto.y - lugar.y));
      });
      assert.ok(longe > 2 * TILE, `só andou ${longe / TILE} blocos`);
    }
  }
});

test('som: só avisa quem vê o herói, 0,5 s depois e a cada 3 s; só ouve quem está desocupado e a até 7 blocos, sem "?"', () => {
  const goblin = criarGoblin();
  const gritos = [];
  for (let agora = 1000; agora < 9000; agora += 100) {
    const ve = agora < 5000 || agora >= 6000;
    pensarGoblin(goblin, { distancia: 100, ve, alvo: { x: 0, y: 0 }, rumo: null }, agora);
    if (gritar(goblin, agora)) gritos.push(agora);
  }
  assert.deepEqual(gritos, [1500, 4500, 7500]);

  const lugar = () => ({ x: 5, y: 5 });
  const ouve = (outro, distancia) => {
    ouvir(outro, distancia, lugar);
    return [outro.estado, outro.duvidaAte];
  };
  const perto = criarGoblin();
  assert.deepEqual(ouve(perto, 7 * TILE), ['procurando', 0]);
  assert.deepEqual(perto.pista.alvo, { x: 5, y: 5 });
  assert.equal(gritar(perto, 5000), false); // quem só ouviu não repassa
  assert.deepEqual(ouve(criarGoblin(), 7 * TILE + 1), ['parado', 0]);
  assert.deepEqual(ouve(cacando(), 10), ['perseguindo', 0]);
  const comPista = criarGoblin();
  receberPista(comPista, { x: 90, y: 90 });
  ouve(comPista, 10);
  assert.deepEqual(comPista.pista.alvo, { x: 90, y: 90 });

  // Uma flecha atinge de surpresa: atordoado, não avisa; só 0,5 s depois de ver o herói.
  const atingido = criarGoblin();
  atordoar(atingido, 1000);
  estranhar(atingido, { x: 90, y: 90 }, 1000);
  assert.deepEqual([atingido.estado, atingido.pista.alvo, atingido.duvidaAte], ['atordoado', { x: 90, y: 90 }, 1000 + BUSCA.duvida]);
  const avisos = [];
  for (let agora = 1000; agora < 3000; agora += 50) {
    const perseguia = atingido.estado === 'perseguindo';
    pensarGoblin(atingido, { distancia: 100, ve: true, alvo: { x: 0, y: 0 }, rumo: null }, agora);
    if (!perseguia && atingido.estado === 'perseguindo') avisos.push(['viu', agora]);
    if (gritar(atingido, agora)) avisos.push(['avisou', agora]);
  }
  const [[, viu]] = avisos;
  assert.ok(viu >= 1000 + GOBLIN.atordoado);
  assert.deepEqual(avisos, [['viu', viu], ['avisou', viu + SOM.primeiro]]);

  const mapa = lerMapa();
  const distancias = calcularDistancias(mapa, mapa.heroi);
  for (const sorteio of [0, 0.5, 0.999]) {
    const { x, y } = sortearPista(mapa, distancias, mapa.heroi, sorteio, SOM.erro);
    assert.ok(Math.hypot(x - mapa.heroi.x, y - mapa.heroi.y) <= 2 * TILE);
  }
});

test('a pista de quem nasce depois fica a até 5 blocos do herói, em chão com caminho', () => {
  const mapa = lerMapa();
  const distancias = calcularDistancias(mapa, mapa.heroi);
  for (const sorteio of [0, 0.3, 0.6, 0.999]) {
    const pista = sortearPista(mapa, distancias, mapa.heroi, sorteio);
    const { x, y } = tileEm(pista);
    assert.ok(Math.hypot(pista.x - mapa.heroi.x, pista.y - mapa.heroi.y) <= 5 * TILE);
    assert.ok(distancias[y * mapa.largura + x] >= 0 && !mapa.solido(x, y));
  }
});

// Com os itens iniciais todos na mochila.
const semItens = () => criarPersonagem({ mochila: ['espada', 'escudoDeMadeira', 'capacete', 'anel'] });

test('itens iniciais: já vêm equipados, e sem arma nenhuma o herói luta com socos', () => {
  const p = criarPersonagem();
  assert.deepEqual(
    [p.equipados.arma, p.equipados.escudo, p.equipados.cabeca, p.equipados.anel1, p.mochila.every((item) => item === null)],
    ['espada', 'escudoDeMadeira', 'capacete', 'anel', true],
  );
  assert.deepEqual(calcularAtributos(p), { dano: 26, vidaMaxima: 115, velocidade: 82, critico: 0.11 });
  moverItem(p, 'arma', 0);
  assert.deepEqual([armaEmUso(p), calcularAtributos(p).dano], [null, 16]);
  p.nivel = 2;
  p.status.forca = 3;
  assert.equal(calcularAtributos(p).dano, 22); // os pontos em Força valem no soco
  p.equipados.arma2 = 'arco';
  assert.deepEqual([armaEmUso(p), calcularAtributos(p).dano], ['arco', 26]); // a base do arco não muda
  // Quem guardou a partida sem nada equipado volta sem nada equipado.
  assert.equal(criarPersonagem({ mochila: [], equipados: {} }).equipados.arma, null);
});

test('status: sem pontos, o herói é o de sempre; cada ponto confirmado muda os números', () => {
  const personagem = semItens();
  personagem.equipados.arma = 'arco'; // não dá bônus
  assert.deepEqual(calcularAtributos(personagem), { dano: 20, vidaMaxima: 100, velocidade: 82, critico: 0.05 });
  assert.equal(pontosLivres(personagem), 0);
  personagem.nivel = 5;
  assert.equal(pontosLivres(personagem), 12); // 3 por nível
  const rascunho = criarRascunho();
  Object.assign(rascunho, { forca: 7, constituicao: 2, agilidade: 1, sorte: 2 });
  assert.equal(calcularAtributos(personagem).dano, 20); // antes de confirmar, nada muda
  assert.equal(podeSomar(personagem, rascunho, 'forca'), false); // os pontos acabaram
  assert.equal(confirmarRascunho(personagem, rascunho), true);
  assert.equal(confirmarRascunho(personagem, rascunho), false); // não aplica duas vezes
  assert.equal(pontosLivres(personagem), 0);
  const { dano, vidaMaxima, velocidade, critico } = calcularAtributos(personagem);
  assert.deepEqual([dano, vidaMaxima, Math.round(velocidade * 100), critico], [34, 106, 8282, 0.09]);
});

test('status: Agilidade e Sorte têm limite, e não dá para gastar mais pontos do que se tem', () => {
  const personagem = criarPersonagem({ nivel: 40, xp: 0, status: { agilidade: 30, sorte: 21 }, mochila: [] });
  const rascunho = criarRascunho();
  assert.equal(podeSomar(personagem, rascunho, 'agilidade'), false);
  assert.equal(podeSomar(personagem, rascunho, 'sorte'), true);
  rascunho.sorte = 1;
  assert.equal(podeSomar(personagem, rascunho, 'sorte'), false);
  assert.equal(STATUS.forca.maximo, undefined);
  rascunho.forca = 1000;
  assert.equal(confirmarRascunho(personagem, rascunho), false);
  assert.equal(personagem.status.forca, 0);
  // Dados estragados não dão pontos de graça.
  assert.deepEqual(criarPersonagem({ nivel: 2, xp: 0, status: { forca: 4 } }).status, criarRascunho());
  assert.equal(criarPersonagem({ nivel: 3, xp: 0, status: { forca: -5, sorte: 'x', agilidade: 2 } }).status.agilidade, 2);
});

test('golpe crítico: dobra o dano, conforme a chance', () => {
  assert.deepEqual(sortearGolpe({ dano: 23, critico: 0.11 }, 0.1), { dano: 46, critico: true });
  assert.deepEqual(sortearGolpe({ dano: 23, critico: 0.11 }, 0.11), { dano: 23, critico: false });
});

test('itens: equipar e desequipar mudam os status, e cada item só entra no espaço do seu tipo', () => {
  const p = semItens();
  assert.deepEqual(p.mochila.slice(0, 5), ['espada', 'escudoDeMadeira', 'capacete', 'anel', null]);
  assert.equal(p.mochila.length, TAMANHO_MOCHILA);
  assert.equal(moverItem(p, 0, 'cabeca'), 'tipo');
  assert.equal(p.mochila[0], 'espada'); // não saiu do lugar
  assert.equal(moverItem(p, 0, 'arma'), null);
  assert.equal(moverItem(p, 0, 'arma'), 'nada'); // o lugar ficou vazio
  moverItem(p, 1, 'escudo');
  moverItem(p, 2, 'cabeca');
  assert.equal(destinoNatural(p, 3), 'anel1');
  moverItem(p, 3, 'anel1');
  const { dano, vidaMaxima, critico } = calcularAtributos(p);
  assert.deepEqual([dano, vidaMaxima, critico], [26, 115, 0.11]);
  assert.equal(moverItem(p, 'anel1', 'anel2'), null);
  assert.equal(moverItem(p, 'arma', 7), null);
  assert.equal(calcularAtributos(p).dano, 16);
  assert.equal(moverItem(p, 7, 12), null); // de um lado para o outro da mochila
  assert.equal(p.mochila[12], 'espada');
});

test('itens: a vida mantém a proporção, e repetir a troca não cura nem machuca', () => {
  const cheia = criarLutador(100);
  manterProporcao(cheia, 115);
  assert.deepEqual([cheia.vida, cheia.vidaMaxima], [115, 115]);
  for (let vida = 0; vida <= 100; vida++) {
    const lutador = { ...criarLutador(100), vida };
    for (let i = 0; i < 20; i++) {
      for (const maxima of [106, 115, 109, 100]) manterProporcao(lutador, maxima);
      assert.equal(lutador.vida, vida);
    }
  }
  const ferido = { ...criarLutador(100), vida: 50 };
  manterProporcao(ferido, 106);
  assert.equal(ferido.vida, 53);
  sofrerDano(ferido, 20, 0); // depois de um golpe, vale a proporção nova
  manterProporcao(ferido, 100);
  assert.equal(ferido.vida, 31);
  const porUmFio = { ...criarLutador(1000), vida: 1 };
  manterProporcao(porUmFio, 100);
  assert.equal(porUmFio.vida, 1); // tirar um item não derruba ninguém
});

test('itens: dois no mesmo espaço trocam de lugar, e com a mochila cheia não dá para desequipar', () => {
  const p = criarPersonagem({ nivel: 1, xp: 0, mochila: Array(TAMANHO_MOCHILA).fill('anel'), equipados: { arma: 'espada', anel1: 'anel' } });
  assert.equal(moverItem(p, 'arma', 4), 'cheio');
  assert.equal(p.equipados.arma, 'espada');
  p.mochila[4] = 'espada';
  assert.equal(moverItem(p, 4, 'arma'), null); // trocar não precisa de espaço
  p.mochila[0] = null;
  assert.equal(moverItem(p, 'arma', 1), 'ocupado');
  assert.equal(moverItem(p, 'arma', 0), null);
  assert.deepEqual([p.mochila[0], p.equipados.arma], ['espada', null]);
  assert.equal([...p.mochila, ...Object.values(p.equipados)].filter(Boolean).length, 21); // nada sumiu nem duplicou
  // Guardado estragado: item desconhecido ou no espaço errado não entra.
  const outro = criarPersonagem({ nivel: 1, xp: 0, mochila: ['constructor', 'anel'], equipados: { arma: 'anel' } });
  assert.deepEqual([outro.mochila[0], outro.mochila[1], outro.equipados.arma], [null, 'anel', null]);
  for (const { tipo } of Object.values(ITENS)) assert.equal(typeof tipo, 'string');
});

test('duas armas: trocar escolhe qual está em uso, e só ela dá bônus', () => {
  const p = semItens();
  assert.equal(armaEmUso(p), null);
  assert.equal(trocarArma(p), false);
  assert.equal(moverItem(p, 0, 'arma2'), null);
  assert.equal(armaEmUso(p), 'espada'); // sozinha, está em uso em qualquer espaço
  assert.equal(armaReserva(p), null);
  assert.equal(calcularAtributos(p).dano, 26);
  p.mochila[0] = 'arco';
  assert.equal(destinoNatural(p, 0), 'arma');
  moverItem(p, 0, 'arma');
  assert.deepEqual([armaEmUso(p), armaReserva(p), calcularAtributos(p).dano], ['arco', 'espada', 20]);
  assert.equal(trocarArma(p), true);
  assert.deepEqual([armaEmUso(p), armaReserva(p), calcularAtributos(p).dano], ['espada', 'arco', 26]);
  assert.equal(armaEmUso(criarPersonagem(structuredClone(p))), 'espada'); // volta igual depois de guardado
  moverItem(p, 'arma2', 0);
  assert.equal(armaEmUso(p), 'arco');
  assert.equal(trocarArma(p), false);
});

test('arco: mais força dá mais dano, alcance e precisão, e deixa o herói mais lento até um limite', () => {
  const tiro = (forca, parado, sorteio = 1) => criarFlecha({ x: 0, y: 0 }, 0, forca, parado, { dano: 20, critico: 0 }, sorteio);
  const graus = (flecha) => Math.round(flecha.angulo * 180 / Math.PI);
  assert.deepEqual([forcaDaCarga(0), forcaDaCarga(500), forcaDaCarga(5000)], [0, 0.5, 1]);
  assert.deepEqual([lentidaoDaCarga(0), lentidaoDaCarga(0.5), lentidaoDaCarga(1)], [1, 0.75, 0.5]);
  assert.deepEqual([tiro(0).dano, tiro(1).dano], [6, 34]);
  assert.deepEqual([tiro(0).resta, tiro(1).resta], [48, 112]);
  assert.deepEqual([tiro(0, false), tiro(1, false), tiro(0, true), tiro(1, true)].map(graus), [20, 10, 8, 4]);
  assert.equal(graus(tiro(0, false, 0)), -20);
  assert.equal(tiro(0, false, 0.5).angulo, 0);
  assert.deepEqual([tiro(0.4).interrompe, tiro(0.5).interrompe], [false, true]);
  assert.deepEqual([tiro(0.8).podeSangrar, tiro(0.9).podeSangrar], [false, true]);
  assert.ok(ARCO.alcance[1] <= GOBLIN.visao);
});

test('flecha: acerta o primeiro goblin, para em muros e troncos, passa sobre a água e acaba no alcance', () => {
  const mapa = mapaDaFlecha(lerMapa(['TTTTTTTTTT', 'T........T', 'TH..~~...T', 'T...##...T', 'T...T....T', 'T........T', 'TTTTTTTTTT']));
  const voar = (y, alvos = [], x = 24) => {
    const flecha = criarFlecha({ x, y }, 0, 1, true, { dano: 20, critico: 0 }, 0.5);
    let fim = null;
    for (let i = 0; i < 200 && fim === null; i++) fim = moverFlecha(flecha, 1 / 60, alvos, mapa);
    return { fim, x: Math.round(flecha.x) };
  };
  assert.deepEqual(voar(24), { fim: 'fim', x: 136 });
  assert.equal(voar(40).fim, 'fim'); // água
  assert.equal(voar(56).fim, 'parede');
  assert.equal(voar(72).fim, 'parede'); // tronco
  assert.equal(voar(24, [{ x: 110, y: 24 }, { x: 70, y: 26 }]).fim, 1);
  assert.equal(voar(24, [{ x: 70, y: 40 }]).fim, 'fim'); // passou ao lado
  assert.equal(voar(56, [{ x: 104, y: 56 }]).fim, 'parede'); // atrás do muro
});

test('no arco, a mira automática vai mais longe e respeita a direção em que o jogador anda', () => {
  const alvos = [{ x: 0, y: -60 }, { x: 100, y: 0 }];
  const livre = () => true;
  assert.equal(escolherAlvo({ x: 0, y: 0 }, { x: 0, y: 0 }, alvos, livre, ARCO.mira), alvos[0]);
  assert.equal(escolherAlvo({ x: 0, y: 0 }, { x: 1, y: 0 }, alvos, livre, ARCO.mira), alvos[1]);
  assert.equal(escolherAlvo({ x: 0, y: 0 }, { x: 0, y: 0 }, [alvos[1]], livre), undefined); // longe para a espada
});

test('baú: um arco em um espaço sorteado, e o ponto muda de amarelo para branco até não sobrar item', () => {
  for (const [sorteio, onde] of [[0, 0], [0.5, 1], [0.99, 2]]) {
    assert.equal(criarConteudo(undefined, () => sorteio).findIndex(({ item }) => item === 'arco'), onde);
  }
  const espacos = criarConteudo(undefined, () => 0);
  assert.equal(espacos.length, 3);
  assert.equal(corDoPonto(espacos, false), 'amarelo');
  assert.equal(corDoPonto(espacos, true), 'branco');
  assert.equal(fraseDoMenu(espacos), 'desvendar');
  espacos[0].visto = true;
  assert.equal(fraseDoMenu(espacos), 'pegar');
  espacos[0].item = null;
  assert.equal(corDoPonto(espacos, true), null); // os vazios por desvendar não contam
  assert.equal(fraseDoMenu(espacos), 'desvendar');
  espacos.forEach((espaco) => { espaco.visto = true; });
  assert.equal(fraseDoMenu(espacos), 'vazio');
  assert.equal(corDoPonto(criarConteudo([]), true), null);
});

test('item novo vai para o primeiro lugar livre, e com a mochila cheia não entra', () => {
  const p = semItens();
  assert.equal(guardarItem(p, 'arco'), true);
  assert.equal(p.mochila[4], 'arco');
  p.mochila.fill('anel');
  assert.equal(guardarItem(p, 'arco'), false);
  assert.ok(!p.mochila.includes('arco'));
});

test('flecha: perfura o escudo e pode fazer sangrar, e outro sangramento renova sem somar', () => {
  const { chance, duracao, intervalo, dano } = ARCO.sangramento;
  assert.equal(danoNoEscudo(20), 26);
  const goblin = criarGoblin();
  assert.equal(fazerSangrar(goblin, 0, chance), false);
  assert.equal(sangrar(goblin, 5000), 0);
  assert.equal(fazerSangrar(goblin, 0, 0), true);
  assert.equal(sangrar(goblin, intervalo - 1), 0);
  assert.equal(sangrar(goblin, intervalo), dano);
  assert.equal(sangrar(goblin, intervalo), 0);
  assert.equal(sangrar(goblin, duracao + 9999), dano * (duracao / intervalo - 1)); // uma travada não dá gotas a mais
  assert.equal(goblin.sangra, null);
  fazerSangrar(goblin, 0, 0);
  fazerSangrar(goblin, intervalo / 2, 0);
  assert.equal(sangrar(goblin, intervalo), dano); // não atrasou nem dobrou
  assert.equal(sangrar({ ...goblin, vida: 0, sangra: null }, 9999), 0);
});

test('resetar status: volta tudo ao início, mantendo ou perdendo os pontos, sem curar', () => {
  const p = criarPersonagem({ nivel: 3, xp: 5, status: { forca: 2, constituicao: 3 } });
  assert.equal(resetarStatus(p, true), true);
  assert.deepEqual([p.status, pontosLivres(p), p.nivel, p.xp], [criarRascunho(), 6, 3, 5]);
  assert.equal(p.equipados.arma, 'espada');
  assert.equal(resetarStatus(p, true), false); // nada para resetar

  // Dos 6 pontos livres, 5 foram devolvidos: só o sexto acrescenta vida cheia.
  const vida = STATUS.constituicao.porPonto;
  assert.equal(vidaDoRascunho(p, { ...criarRascunho(), constituicao: 5 }), 0);
  const rascunho = { ...criarRascunho(), constituicao: 6 };
  assert.equal(vidaDoRascunho(p, rascunho), vida);
  assert.equal(confirmarRascunho(p, rascunho), true);
  assert.equal(p.devolvidos, 0);

  // Sem manter, os pontos usados somem, mas os do próximo nível chegam inteiros e curam.
  assert.equal(resetarStatus(p, false), true);
  assert.equal(pontosLivres(p), 0);
  p.nivel = 4;
  assert.equal(pontosLivres(p), 3);
  assert.equal(vidaDoRascunho(p, { ...criarRascunho(), constituicao: 3 }), 3 * vida);
  const salvo = criarPersonagem(JSON.parse(JSON.stringify(p)));
  assert.equal(pontosLivres(salvo), 3);
});

test('a descrição de cada item é o que ele muda na partida, também com pontos distribuídos', () => {
  assert.deepEqual(efeitosDoItem('espada'), [['forca', 10]]); // 4 da base sobre o soco e 6 da Força
  assert.deepEqual(efeitosDoItem('escudoDeMadeira'), [['constituicao', 9]]);
  assert.deepEqual(efeitosDoItem('capacete'), [['constituicao', 6]]);
  assert.deepEqual(efeitosDoItem('anel'), [['sorte', 6]]);

  const p = criarPersonagem();
  assert.equal(calcularAtributos(p).dano, 26);
  p.nivel = 20;
  Object.assign(p.status, { forca: 7, constituicao: 4 });
  const espacos = { espada: 'arma', escudoDeMadeira: 'escudo', capacete: 'cabeca' };
  for (const [item, espaco] of Object.entries(espacos)) {
    const sem = { ...p, equipados: { ...p.equipados, [espaco]: null } };
    const [[nome, valor]] = efeitosDoItem(item);
    const campo = nome === 'forca' ? 'dano' : 'vidaMaxima';
    assert.equal(calcularAtributos(p)[campo] - calcularAtributos(sem)[campo], valor);
  }
  assert.equal(efeitoDosItens(p, 'forca'), 10);
  assert.equal(efeitoDosItens(p, 'constituicao'), 15);
  // A Sorte para de contar em 22 pontos: perto disso, o Status e o inventário mostram o que o anel ainda soma.
  for (const [pontos, soma] of [[19, 6], [20, 4], [21, 2], [22, 0]]) {
    p.status.sorte = pontos;
    assert.equal(efeitoDosItens(p, 'sorte'), soma);
    assert.deepEqual(efeitosDoItem('anel', p.status), [['sorte', soma]]);
  }
});
