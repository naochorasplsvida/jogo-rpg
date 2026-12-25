import test from 'node:test';
import assert from 'node:assert/strict';
import { lerMapa } from '../src/regras/mapa.js';
import { calcularDistancias, caminhoLivre, proximoPasso, tileEm } from '../src/regras/navegacao.js';
import {
  GOBLIN, HEROI, atordoar, criarGoblin, criarLutador, golpeAcerta, pensarGoblin, sofrerDano,
} from '../src/regras/combate.js';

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
    const proximo = proximoPasso(mapa, distancias, ponto);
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
  assert.equal(goblin.estado, 'parado');
});
