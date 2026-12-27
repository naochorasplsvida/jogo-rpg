import { expect } from '@playwright/test';
import { lerMapa } from '../src/regras/mapa.js';
import { calcularDistancias, caminhoLivre, proximoPasso } from '../src/regras/navegacao.js';

const mapa = lerMapa();

// Abre o jogo e devolve a lista de erros da página, que deve terminar vazia.
export async function abrir(page, { mutacoes = false, endereco = '/' } = {}) {
  const erros = [];
  page.on('pageerror', (erro) => erros.push(String(erro)));
  page.on('console', (msg) => { if (msg.type() === 'error') erros.push(msg.text()); });
  page.on('requestfailed', (req) => erros.push(`falhou: ${req.url()}`));
  await page.goto(endereco);
  await expect(page.getByRole('heading', { name: 'Jogo RPG' })).toBeVisible();
  // Sem mutações sorteadas, vida e dano dos primeiros goblins são sempre os mesmos.
  if (!mutacoes) await page.evaluate(() => { window.jogo.registry.get('configuracoes').chanceMutacao = 0; });
  return erros;
}

export const lerEstado = (page) => page.evaluate(() => {
  const cena = window.jogo.scene.getScene('jogo');
  const pes = ({ x, y }) => ({ x, y: y + 4 });
  const { worldView, zoom } = cena.cameras.main;
  const tela = ({ x, y }) => ({ x: (x - worldView.x) * zoom, y: (y - worldView.y) * zoom });
  return {
    fase: cena.fase,
    vida: cena.heroi.lutador.vida,
    heroi: { ...pes(cena.heroi), tela: tela(cena.heroi) },
    golpeando: cena.espada.visible,
    esperando: cena.agora < cena.proximoAtaque, // ainda não dá para atacar de novo
    virado: `${cena.heroi.lado}${cena.heroi.flipX ? '-esquerda' : ''}`,
    goblins: cena.goblins.map((g) => ({ ...pes(g), tela: tela(g), vida: g.lutador.vida, estado: g.lutador.estado })),
  };
});

// Onde o direcional está desenhado na tela; null quando escondido.
export const lerDirecional = (page) => page.evaluate(() => {
  const { base, pino, raio } = window.jogo.scene.getScene('direcional');
  if (!base.visible) return null;
  return { x: base.x - raio, y: base.y - raio, width: raio * 2, height: raio * 2, centro: { x: base.x, y: base.y }, pino: { x: pino.x - base.x, y: pino.y - base.y } };
});

export function maisPerto({ heroi, goblins }) {
  const distancia = (g) => Math.hypot(g.x - heroi.x, g.y - heroi.y);
  const alvo = goblins.toSorted((a, b) => distancia(a) - distancia(b))[0];
  return alvo && { alvo, distancia: distancia(alvo) };
}

// Direção para ir do herói até o alvo, desviando de obstáculos.
export function rumo(heroi, alvo) {
  const destino = caminhoLivre(mapa, heroi, alvo, 5)
    ? alvo
    : proximoPasso(mapa, calcularDistancias(mapa, alvo), heroi, alvo);
  return { x: destino.x - heroi.x, y: destino.y - heroi.y };
}

// Para o relógio do navegador e conta os golpes. Depois disso, o jogo só anda com `avancar`.
export const pararRelogio = (page) => page.evaluate(() => {
  const { jogo } = window;
  jogo.loop.stop();
  const cena = jogo.scene.getScene('jogo');
  cena.atualizarGoblins = () => {};
  const atacar = cena.atacar.bind(cena);
  window.golpes = 0;
  cena.atacar = () => { window.golpes++; atacar(); };
  window.tempo = performance.now();
});

// Avança o jogo em imagens de 10 ms e devolve quantos golpes saíram até agora.
export const avancar = (page, ms) => page.evaluate((total) => {
  for (let i = 0; i < total / 10; i++) window.jogo.step(window.tempo += 10, 10);
  return window.golpes;
}, ms);

// `tocar` faz um ataque curto: um clique no PC ou um toque no botão Atacar.
export async function conferirToqueAntecipado(page, tocar) {
  await pararRelogio(page);
  await tocar();
  expect(await avancar(page, 10)).toBe(1);
  await avancar(page, 290);
  await tocar(); // faltam 300 ms: cedo demais, não fica guardado
  expect(await avancar(page, 500)).toBe(1);

  await tocar();
  expect(await avancar(page, 10)).toBe(2);
  await avancar(page, 440);
  await tocar(); // faltam 150 ms: fica guardado
  await tocar(); // e dois toques guardados valem um golpe só
  expect(await avancar(page, 140)).toBe(2); // a espera de 0,6 s continua valendo
  expect(await avancar(page, 20)).toBe(3);
  expect(await avancar(page, 1000)).toBe(3);
}

// Deixa o herói a `distancia` pixels abaixo do baú, sem goblins por perto.
export const irAoBau = (page, distancia) => page.evaluate((d) => {
  const cena = window.jogo.scene.getScene('jogo');
  cena.atualizarGoblins = () => {};
  cena.goblins.forEach((g) => g.body.reset(600, 40));
  const { x, y } = cena.mapa.bau;
  cena.heroi.body.reset(x, y + d - 4);
}, distancia);

export const lerBau = (page) => page.evaluate(() => {
  const cena = window.jogo.scene.getScene('jogo');
  const achar = (nome) => cena.children.list.find((item) => item.frame?.name?.startsWith?.(nome));
  const [bau, ponto] = [achar('bau-'), achar('ponto-')];
  const { worldView, zoom } = cena.cameras.main;
  return {
    aberto: bau.frame.name === 'bau-aberto',
    ponto: ponto.visible && ponto.alpha > 0.79,
    semPonto: !ponto.visible,
    cor: ponto.frame.name.slice(6),
    menu: cena.bau.menu.visible,
    espacos: cena.bau.espacos.map(({ item, visto }, i) => ({
      item, visto, x: (cena.bau.menu.x + 16 + 24 * i - worldView.x) * zoom, y: (cena.bau.menu.y + 20 - worldView.y) * zoom,
    })),
    longe: cena.longe.visible,
    tela: { x: (bau.x - worldView.x) * zoom, y: (bau.y - 8 - worldView.y) * zoom },
  };
});

// Arco e espada equipados, com um goblin parado a 64 px à direita, em terreno aberto. Para o relógio.
export async function equiparArco(page) {
  await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    cena.atualizarGoblins = () => {}; // antes de aproximar, senão ele sai andando
    cena.goblins.forEach((g, i) => g.body.reset(i ? 600 : cena.heroi.x + 64, i ? 40 : cena.heroi.y));
    const { equipados, mochila } = cena.personagem;
    Object.assign(equipados, { arma: 'arco', arma2: 'espada' });
    mochila[0] = null;
    cena.atualizarAtributos();
  });
  await pararRelogio(page);
  await page.evaluate(() => { Math.random = () => 0.5; }); // sem desvio nem crítico
  await avancar(page, 500);
}
