import { test, expect } from '@playwright/test';
import { abrir, lerEstado, maisPerto, rumo } from './ajuda.js';

// Segura exatamente as teclas pedidas, soltando as outras.
function criarTeclado(page) {
  const seguras = new Set();
  return async (...pedidas) => {
    for (const tecla of [...seguras]) {
      if (!pedidas.includes(tecla)) { await page.keyboard.up(tecla); seguras.delete(tecla); }
    }
    for (const tecla of pedidas) {
      if (!seguras.has(tecla)) { await page.keyboard.down(tecla); seguras.add(tecla); }
    }
  };
}

function teclasPara({ x, y }) {
  const teclas = [];
  if (Math.abs(x) > 2) teclas.push(x > 0 ? 'KeyD' : 'KeyA');
  if (Math.abs(y) > 2) teclas.push(y > 0 ? 'KeyS' : 'KeyW');
  return teclas;
}

// Joga com teclas e mouse reais até a condição ser verdadeira.
async function jogar(page, { atacar, ate }) {
  const segurar = criarTeclado(page);
  let clicando = false;
  const clicar = async (apertar) => {
    if (apertar !== clicando) await page.mouse[apertar ? 'down' : 'up']();
    clicando = apertar;
  };
  for (;;) {
    const estado = await lerEstado(page);
    if (ate(estado)) break;
    const { alvo, distancia } = maisPerto(estado);
    const { x, y } = rumo(estado.heroi, alvo);
    // Como um jogador atento: recua ao ver o "!" e, fora isso, vai para cima atacando.
    const recuar = atacar && alvo.estado === 'preparando';
    const teclas = distancia > 10 || atacar ? teclasPara(recuar ? { x: -x, y: -y } : { x, y }) : [];
    await segurar(...teclas);
    if (atacar) await page.mouse.move(alvo.tela.x, alvo.tela.y);
    await clicar(atacar && !recuar && distancia < 27);
    await page.waitForTimeout(30);
  }
  await segurar();
  await clicar(false);
}

test('anda com o teclado e é barrado pelas árvores', async ({ page }) => {
  const erros = await abrir(page);
  await page.keyboard.press('Enter');
  await expect(page.locator('#painel')).toBeHidden();
  const antes = await lerEstado(page);
  await page.keyboard.down('ArrowDown');
  await expect.poll(async () => (await lerEstado(page)).heroi.y).toBeGreaterThan(antes.heroi.y + 20);
  await page.waitForTimeout(3000);
  await page.keyboard.up('ArrowDown');
  const { heroi } = await lerEstado(page);
  expect(heroi.y).toBeLessThan(27 * 16);
  await page.waitForTimeout(200);
  expect((await lerEstado(page)).heroi.y).toBeCloseTo(heroi.y, 0);
  expect(erros).toEqual([]);
});

test('só o clique esquerdo ataca, na direção do cursor', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.waitForTimeout(300);
  expect((await lerEstado(page)).golpeando).toBe(false); // o clique em Começar não ataca

  const { heroi } = await lerEstado(page);
  await page.mouse.move(heroi.tela.x - 100, heroi.tela.y);
  for (const tecla of ['Space', 'KeyJ']) {
    await page.keyboard.down(tecla);
    await page.waitForTimeout(100);
    expect((await lerEstado(page)).golpeando, tecla).toBe(false);
    await page.keyboard.up(tecla);
  }
  await page.mouse.down({ button: 'right' });
  await page.waitForTimeout(100);
  expect((await lerEstado(page)).golpeando).toBe(false);

  await page.mouse.down(); // esquerdo com o direito ainda apertado
  await expect.poll(async () => (await lerEstado(page)).golpeando, { intervals: [20] }).toBe(true);
  expect((await lerEstado(page)).virado).toBe('lado-esquerda');
  await page.mouse.move(heroi.tela.x, heroi.tela.y - 100);
  await expect.poll(async () => (await lerEstado(page)).virado).toBe('costas');
  await page.mouse.up();
  await page.mouse.up({ button: 'right' });
  await page.waitForTimeout(500);
  expect((await lerEstado(page)).golpeando).toBe(false);
  expect(erros).toEqual([]);
});

test('clicar sem parar não ataca mais que uma vez a cada 0,4 s', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    const atacar = cena.atacar.bind(cena);
    window.golpes = [];
    cena.atacar = () => { window.golpes.push(performance.now()); atacar(); };
  });
  const fim = Date.now() + 3000;
  while (Date.now() < fim) await page.mouse.click(400, 300, { delay: 15 });
  const golpes = await page.evaluate(() => window.golpes);
  expect(golpes.length).toBeGreaterThan(3);
  for (let i = 1; i < golpes.length; i++) {
    expect(golpes[i] - golpes[i - 1]).toBeGreaterThan(400 - 17); // folga de um quadro na medição
  }
  expect(erros).toEqual([]);
});

test('o cenário se mexe e alguns goblins têm adaga ou faca', async ({ page }) => {
  const erros = await abrir(page);
  const ler = () => page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    const agua = cena.children.list.find((o) => o.texture?.key.startsWith('agua-'));
    const { peixe } = cena.ambiente;
    return {
      agua: agua.texture.key,
      peixe: [peixe.x, peixe.y],
      copas: cena.altos.filter((a) => a.imagens.length === 2).map((a) => a.imagens[0].x).join(),
      armas: cena.goblins.map((g) => g.arma?.texture.key ?? null),
    };
  });
  const antes = await ler();
  expect(antes.armas.filter((a) => a === 'adaga').length).toBeGreaterThan(0);
  expect(antes.armas.filter((a) => a === 'faca').length).toBeGreaterThan(0);
  expect(antes.armas).toContain(null);
  await expect.poll(async () => (await ler()).agua).not.toBe(antes.agua);
  await page.waitForTimeout(500);
  const depois = await ler();
  expect(depois.peixe).not.toEqual(antes.peixe);
  expect(depois.copas).not.toBe(antes.copas);
  expect(erros).toEqual([]);
});

test('mostra a tela de carregamento e avisa se o jogo não baixar', async ({ page }) => {
  let liberar;
  const espera = new Promise((resolve) => { liberar = resolve; });
  await page.route('**/*.js', async (rota) => { await espera; await rota.abort(); });
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.getByText('Carregando…')).toBeVisible();
  liberar();
  await expect(page.getByText('O jogo não carregou')).toBeVisible();
  await page.unroute('**/*.js');
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.getByRole('button', { name: 'Começar' })).toBeVisible();
  await expect(page.locator('#carregando')).toHaveCount(0);
});

test('perde sem reagir, reinicia duas vezes e tudo volta ao começo', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Começar' }).click();
  for (let vez = 0; vez < 2; vez++) {
    await expect(page.locator('#vida-texto')).toHaveText('100 / 100');
    await jogar(page, { atacar: false, ate: (e) => e.fase === 'fim' });
    await expect(page.getByRole('heading', { name: 'Você caiu' })).toBeVisible();
    await expect(page.locator('#vida-texto')).toHaveText('0 / 100');
    if (vez === 0) await page.screenshot({ path: 'test-results/pc-derrota.png' });
    await page.getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(page.locator('#painel')).toBeHidden();
    await expect.poll(async () => (await lerEstado(page)).fase).toBe('jogando');
  }
  const estado = await lerEstado(page);
  expect(estado.vida).toBe(100);
  expect(estado.goblins).toHaveLength(7);
  await page.keyboard.down('KeyD');
  await expect.poll(async () => (await lerEstado(page)).heroi.x).toBeGreaterThan(estado.heroi.x + 10);
  expect(erros).toEqual([]);
});

test('derrota goblins com a espada até vencer', async ({ page }) => {
  const erros = await abrir(page);
  await page.screenshot({ path: 'test-results/pc-inicio.png' });
  await page.getByRole('button', { name: 'Começar' }).click();
  await jogar(page, { atacar: true, ate: (e) => e.goblins.length < 7 || e.fase === 'fim' });
  await expect(page.locator('#goblins')).toHaveText('Goblins: 6');
  await jogar(page, { atacar: true, ate: (e) => e.fase === 'fim' || e.goblins.some((g) => g.vida < 60) });
  await page.screenshot({ path: 'test-results/pc-combate.png' });
  await jogar(page, { atacar: true, ate: (e) => e.fase === 'fim' });
  console.log('vida ao terminar:', (await lerEstado(page)).vida);
  await expect(page.getByRole('heading', { name: 'Vitória' })).toBeVisible();
  await page.screenshot({ path: 'test-results/pc-vitoria.png' });
  expect(erros).toEqual([]);
});
