import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARREMESSO, buscarArma, cancelarArremesso, chaoLivre, criarArremesso, decidirBusca, mirarArremesso, oQueArremessa, perceberFuga, podeArremessar,
  seguirArremesso, sortearIntervalo,
} from '../src/regras/arremesso.js';
import { mapaDaFlecha, moverFlecha } from '../src/regras/arco.js';
import { atividade } from '../src/regras/busca.js';
import { criarGoblin, pensarGoblin } from '../src/regras/combate.js';
import { TILE, centroDoTile, lerMapa } from '../src/regras/mapa.js';

const mapa = lerMapa();
const origem = { x: 0, y: 0 };
const fugindo = (blocos, mais) => ({ distancia: blocos * TILE, ve: true, alvo: { x: blocos * TILE, y: 0 }, rumo: { x: 1, y: 0 }, ...mais });
const cacador = () => Object.assign(criarGoblin(), { estado: 'perseguindo' });
const correr = (goblin, visao, de, ate) => { for (let t = de; t <= ate; t += 100) perceberFuga(goblin, visao, origem, t); };

test('arremesso: só em quem se afasta há tempo bastante, à distância certa e à vista', () => {
  const { fuga, folga, espera } = ARREMESSO;
  const goblin = cacador();
  const visao = fugindo(4);
  correr(goblin, visao, 0, fuga - 100);
  assert.equal(podeArremessar(goblin, visao, fuga - 100), false);
  correr(goblin, visao, fuga, fuga);
  assert.equal(podeArremessar(goblin, visao, fuga), true);
  for (const outra of [fugindo(2.9), fugindo(5.6), fugindo(4, { ve: false })]) assert.equal(podeArremessar(goblin, outra, fuga), false);

  // Uma parada curta não zera; uma longa, chegar perto ou andar de lado, sim.
  const parada = fugindo(4, { rumo: null });
  perceberFuga(goblin, parada, origem, fuga + folga);
  assert.notEqual(goblin.fogeDesde, null);
  perceberFuga(goblin, parada, origem, fuga + folga + 1);
  assert.equal(goblin.fogeDesde, null);
  for (const rumo of [{ x: -1, y: 0 }, { x: 0, y: 1 }]) {
    correr(goblin, fugindo(4, { rumo }), 5000, 9000);
    assert.equal(goblin.fogeDesde, null);
  }
  // Quem não percebeu o herói não conta o tempo.
  const distraido = criarGoblin();
  correr(distraido, visao, 0, 3000);
  assert.equal(distraido.fogeDesde, null);

  goblin.fogeDesde = 0;
  mirarArremesso(goblin, 10000);
  assert.equal(seguirArremesso(goblin, true, 10000 + ARREMESSO.aviso - 1), false);
  assert.equal(seguirArremesso(goblin, true, 10000 + ARREMESSO.aviso), true);
  goblin.estado = 'perseguindo';
  goblin.fogeDesde = 0;
  assert.equal(podeArremessar(goblin, visao, 10000 + ARREMESSO.aviso + espera - 1), false);
  assert.equal(podeArremessar(goblin, visao, 10000 + ARREMESSO.aviso + espera), true);
});

test('arremesso: um golpe no aviso ou o herói sumir cancela', () => {
  const goblin = cacador();
  mirarArremesso(goblin, 0);
  assert.equal(pensarGoblin(goblin, fugindo(4), 5000), false);
  assert.equal(goblin.estado, 'mirando'); // só o arremesso decide quando acaba
  cancelarArremesso(goblin);
  assert.equal(seguirArremesso(goblin, true, 5000), false);
  mirarArremesso(goblin, 5000);
  assert.equal(seguirArremesso(goblin, false, 9000), false);
  assert.equal(goblin.estado, 'perseguindo');
});

test('arremesso: voa reto até onde o herói estava, passa sobre a água e cai em chão livre', () => {
  const aberto = mapaDaFlecha(mapa);
  const de = centroDoTile(20, 8);
  const objeto = criarArremesso(de, centroDoTile(38, 8), 25);
  let fim = null;
  for (let i = 0; i < 400 && fim === null; i++) fim = moverFlecha(objeto, 0.01, [], aberto);
  assert.equal(fim, 'fim');
  assert.ok(Math.abs(objeto.x - de.x - ARREMESSO.alcance) < 1);
  assert.ok(Math.abs(objeto.y - de.y) < 1);

  const lago = centroDoTile(28, 9);
  const chao = chaoLivre(mapa, lago);
  assert.equal(mapa.solido(Math.floor(chao.x / TILE), Math.floor(chao.y / TILE)), false);
  const livre = { x: 100.5, y: 23 * TILE + 3 };
  assert.deepEqual(chaoLivre(mapa, livre), livre);
});

test('arremesso: 75% vão buscar; com o herói perto lutam, e desistem depois de um tempo', () => {
  const { chanceDeBuscar, desiste, luta } = ARREMESSO;
  const goblin = cacador();
  const lugar = centroDoTile(20, 23);
  assert.equal(decidirBusca(goblin, lugar, 0, chanceDeBuscar), false);
  assert.equal(goblin.buscaArma, null);
  assert.equal(decidirBusca(goblin, lugar, 0, chanceDeBuscar - 0.01), true);
  let aqui = centroDoTile(14, 23);
  const passo = (agora, mais) => buscarArma(goblin, { mapa, origem: aqui, folga: 5, podeCalcular: true, distancia: 90, ve: true, ...mais }, agora);
  assert.equal(passo(0, { distancia: luta }), 'lutando');
  assert.equal(atividade(goblin), 'perseguindo');
  assert.equal(passo(10).calculou, true);
  assert.equal(atividade(goblin), 'arma');
  assert.equal(passo(20, { distancia: luta, ve: false }).ponto.x > aqui.x, true); // atrás de uma parede não conta
  aqui = { x: lugar.x - 5, y: lugar.y };
  assert.equal(passo(30), 'pegou');
  assert.equal(passo(desiste), 'desistiu');
});

test('arremesso: primeiro a arma, depois o escudo com metade da durabilidade ou menos', () => {
  const goblin = Object.assign(criarGoblin({ escudo: true }), { estado: 'perseguindo' });
  assert.equal(oQueArremessa(goblin, 'faca'), 'faca');
  assert.equal(oQueArremessa(goblin, 'punho'), null); // escudo ainda inteiro
  goblin.escudo = goblin.escudoMaximo / 2 + 1;
  assert.equal(oQueArremessa(goblin, 'punho'), null);
  goblin.escudo = goblin.escudoMaximo / 2;
  assert.equal(oQueArremessa(goblin, 'punho'), 'escudo');
  assert.equal(oQueArremessa(goblin, 'adaga'), 'adaga');
  goblin.escudo = 0; // quebrado, ou já arremessado
  assert.equal(oQueArremessa(goblin, 'punho'), null);
  goblin.escudo = 20;
  decidirBusca(goblin, { x: 0, y: 0 }, 0, 0);
  assert.equal(oQueArremessa(goblin, 'punho'), null); // antes vai buscar a arma
});

test('arremesso: o tempo até o próximo é sorteado, sem ritmo fixo', () => {
  const { menor, maior } = ARREMESSO.entreGoblins;
  assert.equal(sortearIntervalo(0), menor);
  assert.equal(sortearIntervalo(1), maior);
  assert.ok(sortearIntervalo(0.5) > menor && sortearIntervalo(0.5) < maior);
});
