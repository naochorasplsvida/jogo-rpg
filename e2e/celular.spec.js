import { test, expect } from '@playwright/test';
import { equiparArco, irAoBau, lerBau, abrir, avancar, conferirToqueAntecipado, lerDirecional, lerEstado, maisPerto, pararRelogio, rumo } from './ajuda.js';

test('anda e ataca ao mesmo tempo com dois dedos', async ({ page }, info) => {
  const erros = await abrir(page);
  await page.screenshot({ path: `test-results/${info.project.name}-inicio.png` });
  await page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  await expect(page.locator('#painel')).toBeHidden();

  // Controles inteiros dentro da tela e sem cobrir o herói, que fica no centro.
  const { width, height } = page.viewportSize();
  for (const seletor of ['#atacar', 'direcional', '#placar']) {
    const c = seletor === 'direcional' ? await lerDirecional(page) : await page.locator(seletor).boundingBox();
    expect(c.x >= 0 && c.y >= 0 && c.x + c.width <= width && c.y + c.height <= height, seletor).toBe(true);
    const cobre = c.x < width / 2 && c.x + c.width > width / 2 && c.y < height / 2 && c.y + c.height > height / 2;
    expect(cobre, seletor).toBe(false);
  }

  const cdp = await page.context().newCDPSession(page);
  const tocar = (type, ...dedos) => cdp.send('Input.dispatchTouchEvent', {
    type, touchPoints: dedos.map(({ x, y, id }) => ({ x: Math.round(x), y: Math.round(y), id })),
  });
  const base = { x: width * 0.22, y: height * 0.7, id: 1 };
  const caixa = await page.locator('#atacar').boundingBox();
  const ataque = { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2, id: 2 };

  await tocar('touchStart', base);
  let atacando = false;
  for (;;) {
    const estado = await lerEstado(page);
    if (estado.goblins.length < 7 || estado.fase === 'fim') break;
    const { alvo, distancia } = maisPerto(estado);
    const { x, y } = rumo(estado.heroi, alvo);
    const tamanho = Math.hypot(x, y) || 1;
    const dedo = { ...base, x: base.x + (x / tamanho) * 45, y: base.y + (y / tamanho) * 45 };
    if (distancia < 32 && !atacando) {
      await tocar('touchStart', dedo, ataque);
      atacando = true;
      await page.screenshot({ path: `test-results/${info.project.name}-combate.png` });
    } else {
      await tocar('touchMove', ...(atacando ? [dedo, ataque] : [dedo]));
    }
    await page.waitForTimeout(30);
  }
  await tocar('touchEnd');

  await expect(page.locator('#goblins')).toHaveAccessibleName('Goblins: 6');
  await page.waitForTimeout(150); // tempo para o quadro seguinte ao soltar
  const parado = await lerEstado(page);
  await page.waitForTimeout(300);
  const depois = await lerEstado(page); // soltar o dedo para o herói
  expect([depois.heroi.x, depois.heroi.y]).toEqual([parado.heroi.x, parado.heroi.y]);
  expect(erros).toEqual([]);
});

test('girar a tela mantém o jogo e os controles visíveis', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  const { width, height } = page.viewportSize();
  await page.setViewportSize({ width: height, height: width });
  await expect.poll(() => page.locator('#jogo canvas').boundingBox())
    .toEqual({ x: 0, y: 0, width: height, height: width });
  await expect(page.locator('#atacar')).toBeInViewport({ ratio: 1 });
  await expect.poll(async () => (await lerDirecional(page))?.centro).toEqual({ x: 80, y: width - 84 }); // continua no canto
  expect((await lerEstado(page)).fase).toBe('jogando');
  expect(erros).toEqual([]);
});

test('a mata cobre a tela até a borda em um celular alto', async ({ page }) => {
  await page.setViewportSize({ width: 567, height: 1120 }); // tamanho visto no app para Android
  await abrir(page);
  const { zoom, sobra } = await page.evaluate(() => {
    const { main } = window.jogo.scene.getScene('jogo').cameras;
    return { zoom: main.zoom, sobra: main.getBounds().height - main.worldView.height };
  });
  expect(zoom).toBe(3);
  expect(sobra).toBeGreaterThanOrEqual(0);
});

test('o FPS aparece sem cobrir placar nem controles', async ({ page }) => {
  await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  await expect(page.locator('#fps')).toHaveText(/^[1-9]\d* FPS$/);
  await page.evaluate(() => { document.getElementById('fps').textContent = '144 FPS'; });
  for (const tamanho of [page.viewportSize(), { width: 567, height: 1120 }, { width: 501, height: 900 }, { width: 361, height: 740 }, { width: 320, height: 568 }]) {
    await page.setViewportSize(tamanho);
    const fps = await page.locator('#fps').boundingBox();
    expect(fps.x >= 0 && fps.x + fps.width <= tamanho.width).toBe(true);
    await expect.poll(async () => (await lerDirecional(page))?.centro.y).toBe(tamanho.height - 84);
    for (const seletor of ['#vida', '#xp', '#goblins', 'direcional', '#atacar', '#pausar']) {
      const c = seletor === 'direcional' ? await lerDirecional(page) : await page.locator(seletor).boundingBox();
      const cobre = fps.x < c.x + c.width && c.x < fps.x + fps.width
        && fps.y < c.y + c.height && c.y < fps.y + fps.height;
      expect(cobre, `${seletor} em ${tamanho.width}`).toBe(false);
    }
  }
});

test('o pino da alavanca acompanha o dedo e volta ao centro', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  const cdp = await page.context().newCDPSession(page);
  const tocar = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const desvio = async () => (await lerDirecional(page)).pino;
  await expect.poll(() => lerDirecional(page)).not.toBeNull();
  const { centro: descanso } = await lerDirecional(page);
  await tocar('touchStart', { x: 100, y: 250 });
  await tocar('touchMove', { x: 120, y: 220 });
  await expect.poll(desvio).toEqual({ x: 20, y: -30 });
  expect((await lerDirecional(page)).centro).toEqual({ x: 100, y: 250 }); // nasce onde o dedo encosta
  await tocar('touchMove', { x: 300, y: 250 }); // além do limite, o pino para na borda
  await expect.poll(desvio).toEqual({ x: 48, y: 0 });
  await tocar('touchEnd');
  await expect.poll(desvio).toEqual({ x: 0, y: 0 });
  await expect.poll(async () => (await lerDirecional(page))?.centro).toEqual(descanso);
  expect(erros).toEqual([]);
});

test('desenha tudo em poucos pedidos à placa de vídeo, mesmo com vários goblins', async ({ page }) => {
  await page.addInitScript(() => {
    window.pedidos = 0;
    for (const { prototype } of [WebGLRenderingContext, WebGL2RenderingContext]) {
      for (const nome of ['drawArrays', 'drawElements']) {
        const original = prototype[nome];
        prototype[nome] = function desenhar(...args) {
          window.pedidos++;
          return original.apply(this, args);
        };
      }
    }
  });
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  const pedidos = await page.evaluate(async () => {
    const { heroi, goblins } = window.jogo.scene.getScene('jogo');
    goblins.forEach((g, i) => g.body.reset(heroi.x + 20 + i * 6, heroi.y - 10));
    const imagem = () => new Promise((pronto) => { window.jogo.events.once('postrender', pronto); });
    for (let i = 0; i < 10; i++) await imagem();
    window.pedidos = 0;
    for (let i = 0; i < 20; i++) await imagem();
    return window.pedidos / 20;
  });
  expect(pedidos).toBeGreaterThan(0);
  expect(pedidos).toBeLessThan(15); // eram cerca de 70 com uma textura por desenho
  expect(erros).toEqual([]);
});

test('dá para pausar com o outro dedo na alavanca, e o herói não sai andando depois', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  const cdp = await page.context().newCDPSession(page);
  const tocar = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const caixa = await page.locator('#pausar').boundingBox();
  const dedo = { x: 140, y: 250, id: 1 };
  await tocar('touchStart', { ...dedo, x: 100 });
  await tocar('touchMove', dedo);
  await tocar('touchStart', dedo, { x: Math.round(caixa.x + 24), y: Math.round(caixa.y + 24), id: 2 });
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await tocar('touchEnd');
  await page.getByRole('button', { name: 'Continuar' }).tap();
  await page.waitForTimeout(200);
  const antes = await lerEstado(page);
  await page.waitForTimeout(300);
  const depois = await lerEstado(page);
  expect(depois.fase).toBe('jogando');
  expect([depois.heroi.x, depois.heroi.y]).toEqual([antes.heroi.x, antes.heroi.y]);
  expect(erros).toEqual([]);
});

test('com o direcional escondido, o herói continua andando e o painel não atrapalha os controles', async ({ page }, info) => {
  await page.addInitScript(() => {
    localStorage.setItem('jogo-rpg:configuracoes', JSON.stringify({ diagnostico: true, esconderDirecional: true }));
  });
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  await expect.poll(() => lerDirecional(page)).toBeNull();
  await expect(page.locator('#diagnostico')).toBeVisible();
  const caixa = async (seletor) => page.locator(seletor).boundingBox();
  const painel = await caixa('#diagnostico');
  for (const seletor of ['#vida', '#xp', '#goblins', '#fps', '#pausar', '#atacar']) {
    await expect(page.locator(seletor)).toBeVisible();
    const c = await caixa(seletor);
    const cobre = painel.x < c.x + c.width && c.x < painel.x + painel.width
      && painel.y < c.y + c.height && c.y < painel.y + painel.height;
    expect(cobre, seletor).toBe(false);
  }
  const antes = await lerEstado(page);
  const cdp = await page.context().newCDPSession(page);
  const tocar = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await tocar('touchStart', { x: 100, y: 250, id: 1 });
  for (let i = 0; i < 20; i++) {
    await tocar('touchMove', { x: 60 - (i % 2) * 5, y: 250, id: 1 });
    await page.waitForTimeout(30);
  }
  await expect.poll(async () => (await lerEstado(page)).heroi.x).toBeLessThan(antes.heroi.x - 10);
  await expect.poll(async () => Number(await page.locator('#diagnostico [data-nome="toques"] td').last().textContent())).toBeGreaterThan(2);
  await tocar('touchEnd');
  await page.screenshot({ path: `test-results/${info.project.name}-sem-direcional.png` });
  expect(erros).toEqual([]);
});

test('mover o direcional e tocar com outro dedo não mexe na página nem cria programa de vídeo', async ({ page }, info) => {
  await page.addInitScript(() => {
    window.programas = 0;
    for (const { prototype } of [WebGLRenderingContext, WebGL2RenderingContext]) {
      const original = prototype.createProgram;
      prototype.createProgram = function criar() { window.programas++; return original.call(this); };
    }
  });
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  await expect.poll(() => lerDirecional(page)).not.toBeNull();
  await page.waitForTimeout(300); // o primeiro desenho do direcional já aconteceu
  await page.evaluate(() => {
    window.jogo.scene.getScene('jogo').atualizarGoblins = () => {}; // levar dano mexe na barra de vida
    window.mudancas = [];
    new MutationObserver((lista) => {
      for (const { target, attributeName } of lista) window.mudancas.push(`${target.id || target.tagName}: ${attributeName}`);
    }).observe(document, { subtree: true, attributes: true });
    window.toques = 0;
    window.addEventListener('pointerdown', () => { window.toques++; });
  });
  const antes = await page.evaluate(() => window.programas);
  expect(antes).toBeGreaterThan(0);

  const { width, height } = page.viewportSize();
  const cdp = await page.context().newCDPSession(page);
  const tocar = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const vazio = { x: Math.round(width * 0.6), y: Math.round(height * 0.4), id: 2 };
  for (let vez = 0; vez < 4; vez++) {
    const dedo = (i) => ({ x: Math.round(100 + Math.cos(i) * 45), y: Math.round(250 + Math.sin(i) * 45), id: 1 });
    await tocar('touchStart', { x: 100, y: 250, id: 1 });
    await tocar('touchMove', dedo(0));
    await tocar('touchStart', dedo(0), vazio);
    for (let i = 1; i < 10; i++) await tocar('touchMove', dedo(i), vazio);
    expect((await lerDirecional(page)).centro).toEqual({ x: 100, y: 250 });
    await tocar('touchEnd');
  }
  expect(await page.evaluate(() => window.toques)).toBe(8);
  expect(await page.evaluate(() => window.mudancas)).toEqual([]);
  expect(await page.evaluate(() => window.programas)).toBe(antes);
  // A captura vem por último: o próprio Playwright mexe na página para tirá-la.
  await tocar('touchStart', { x: 100, y: 250, id: 1 });
  await tocar('touchMove', { x: 130, y: 220, id: 1 });
  await page.screenshot({ path: `test-results/${info.project.name}-dois-dedos.png` });
  expect(erros).toEqual([]);
});

test('um toque em Atacar um pouco antes da hora fica guardado', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  await conferirToqueAntecipado(page, () => page.locator('#atacar').tap());
  expect(erros).toEqual([]);
});

test('a alavanca não se perde quando o celular corta o toque', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  // Eventos feitos à mão, porque o toque simulado não permite cortar um dedo só. A captura exige um dedo real.
  await page.evaluate(() => {
    const zona = document.getElementById('zona-mover');
    zona.setPointerCapture = () => {};
    window.dedo = (tipo, id, x, y) => zona.dispatchEvent(new PointerEvent(tipo, {
      pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true,
    }));
    window.ler = () => {
      const { centro, pino } = window.jogo.registry.get('entrada').alavanca();
      return { ...window.jogo.registry.get('entrada').direcao(), centro: centro && [centro.x, centro.y], pino: [pino.x, pino.y] };
    };
  });
  const r = await page.evaluate(async () => {
    const { dedo, ler } = window;
    const esperar = (ms) => new Promise((pronto) => { setTimeout(pronto, ms); });
    const passos = {};
    dedo('pointerdown', 1, 100, 200);
    dedo('pointermove', 1, 148, 200);
    dedo('pointercancel', 1, 148, 200);
    passos.cortado = ler();
    dedo('pointerdown', 2, 150, 200);
    passos.voltou = ler();
    window.dispatchEvent(new Event('blur'));
    passos.semFoco = ler();
    window.jogo.registry.get('entrada').ligar(); // sair do jogo pausa; aqui, como em Continuar
    dedo('pointermove', 2, 152, 200);
    passos.moveuDepois = ler();
    dedo('pointerup', 2, 152, 200);
    passos.solto = ler();
    dedo('pointerdown', 3, 60, 300);
    passos.longe = ler();
    dedo('pointerup', 3, 60, 300);
    await esperar(300);
    passos.passouOPrazo = ler();
    dedo('pointerdown', 4, 40, 320); // parado, como a palma da mão
    dedo('pointerdown', 5, 120, 200);
    dedo('pointermove', 5, 120, 248);
    passos.segundo = ler();
    dedo('pointerdown', 6, 50, 250);
    passos.terceiro = ler();
    dedo('pointerup', 5, 120, 248);
    window.jogo.registry.get('entrada').ligar(); // recomeçar ou voltar da pausa
    passos.recomecou = ler();
    dedo('pointerdown', 7, 122, 248);
    passos.depoisDeRecomecar = ler();
    return passos;
  });
  const parado = { x: 0, y: 0, pino: [0, 0] };
  expect(r.cortado).toEqual({ ...parado, centro: [100, 200] }); // para na hora, sem pular para o descanso
  expect(r.voltou).toEqual({ x: 1, y: 0, centro: [100, 200], pino: [48, 0] });
  expect(r.semFoco).toEqual({ ...parado, centro: undefined });
  expect(r.moveuDepois).toEqual({ ...parado, centro: [152, 200] }); // o dedo que ficou na tela vira uma alavanca nova
  expect(r.solto).toEqual({ ...parado, centro: [152, 200] });
  expect(r.longe).toEqual({ ...parado, centro: [60, 300] });
  expect(r.passouOPrazo).toEqual({ ...parado, centro: undefined });
  expect(r.segundo).toEqual({ x: 0, y: 1, centro: [120, 200], pino: [0, 48] });
  expect(r.terceiro).toEqual(r.segundo); // quem já está andando não perde o comando
  expect(r.recomecou).toEqual({ ...parado, centro: undefined });
  expect(r.depoisDeRecomecar).toEqual({ ...parado, centro: [122, 248] });
  expect(erros).toEqual([]);
});

test('deitado, o botão Atacar cresce e as configurações encolhem 7%', async ({ page }) => {
  await abrir(page);
  await page.setViewportSize({ width: 1197, height: 485 }); // o celular da pessoa deitado, no Chrome
  await page.getByRole('button', { name: 'Configurações' }).tap();
  const caixa = page.locator('#configuracoes .caixa');
  expect((await caixa.boundingBox()).width).toBeCloseTo(480 * 0.93, 0);
  expect((await caixa.boundingBox()).height).toBeLessThan(485 - 32);
  await page.getByRole('button', { name: 'Voltar' }).tap();
  await page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  expect((await page.locator('#atacar').boundingBox()).width).toBeCloseTo(112, 0);
  await page.setViewportSize({ width: 567, height: 1120 });
  expect((await page.locator('#atacar').boundingBox()).width).toBeCloseTo(96, 0);
});

test('os controles mudam de tamanho com prévia, ficam salvos e podem ser restaurados', async ({ page }, info) => {
  await page.setViewportSize(info.project.name === 'celular' ? { width: 567, height: 1120 } : { width: 1197, height: 485 });
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Configurações' }).tap();
  await page.getByRole('tab', { name: 'Controles' }).tap();
  await expect(page.getByText('Arraste o dedo no lado esquerdo da tela')).toBeVisible();
  await expect(page.getByText('Clique esquerdo').last()).toBeHidden();
  await page.getByRole('button', { name: /Mudar o tamanho/ }).tap();
  const largura = async () => (await page.locator('#atacar').boundingBox()).width;
  await expect(page.locator('#atacar')).toBeVisible();
  await expect.poll(() => lerDirecional(page)).not.toBeNull();
  const antes = { atacar: await largura(), direcional: (await lerDirecional(page)).width };

  // Arrasta as duas barras até o fim, com o dedo.
  const cdp = await page.context().newCDPSession(page);
  const tocar = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  for (const nome of ['Direcional', 'Botão Atacar']) {
    const c = await page.getByRole('slider', { name: nome }).boundingBox();
    const y = Math.round(c.y + c.height / 2);
    await tocar('touchStart', { x: Math.round(c.x + c.width * 0.35), y });
    await tocar('touchMove', { x: Math.round(c.x + c.width * 0.7), y });
    await tocar('touchMove', { x: Math.round(c.x + c.width - 2), y });
    await tocar('touchEnd');
  }
  await expect.poll(async () => (await lerDirecional(page)).width).toBeCloseTo(antes.direcional * 1.4, -1);
  expect(await largura()).toBeCloseTo(antes.atacar * 1.4, 0);
  await page.screenshot({ path: `test-results/${info.project.name}-tamanhos.png` });

  // Mesmo no maior tamanho, os controles cabem e não cobrem a pausa nem um ao outro.
  await page.getByRole('button', { name: 'Pronto' }).tap();
  await page.getByRole('button', { name: 'Voltar' }).tap();
  await page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  const tela = page.viewportSize();
  await expect(page.locator('#atacar')).toBeVisible();
  await expect.poll(() => lerDirecional(page)).not.toBeNull();
  const [direcional, atacar, pausar] = [
    await lerDirecional(page), await page.locator('#atacar').boundingBox(), await page.locator('#pausar').boundingBox(),
  ];
  for (const c of [direcional, atacar]) {
    expect(c.x >= 0 && c.x + c.width <= tela.width && c.y + c.height <= tela.height).toBe(true);
  }
  expect(direcional.x + direcional.width).toBeLessThan(atacar.x);
  expect(pausar.y + pausar.height).toBeLessThan(atacar.y);

  // O dedo percorre a mesma proporção do desenho.
  await tocar('touchStart', { x: 120, y: 250 });
  await tocar('touchMove', { x: 220, y: 250 });
  await expect.poll(async () => (await lerDirecional(page)).pino.x).toBe(67);
  await tocar('touchEnd');

  await page.reload();
  await page.getByRole('button', { name: 'Configurações' }).tap();
  await page.getByRole('tab', { name: 'Controles' }).tap();
  await page.getByRole('button', { name: /Mudar o tamanho/ }).tap();
  expect(await largura()).toBeCloseTo(antes.atacar * 1.4, 0);
  await page.getByRole('button', { name: 'Restaurar' }).tap();
  expect(await largura()).toBeCloseTo(antes.atacar, 0);
  await expect.poll(async () => (await lerDirecional(page)).width).toBe(antes.direcional);
  expect(erros).toEqual([]);
});

test('no toque, o herói se vira para o goblin mais perto antes de golpear', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  await pararRelogio(page);
  // Deixa um goblin parado à esquerda, com o herói olhando para a direita.
  const golpear = async (distancia) => {
    await avancar(page, 300); // um toque dado longe vale por 0,2 s
    await page.evaluate((d) => {
      const cena = window.jogo.scene.getScene('jogo');
      cena.goblins.slice(1).forEach((g) => g.body.reset(600, 40));
      const { x, y } = cena.heroi;
      cena.goblins[0].body.reset(x - d, y);
      cena.goblins[0].lutador.vida = 60;
      Object.assign(cena.atributos, { dano: 20, critico: 0 }); // o golpe crítico é sorteado e mudaria o dano esperado
      cena.direcao = { x: 1, y: 0 };
    }, distancia);
    await avancar(page, 1000);
    await page.locator('#atacar').tap();
    await avancar(page, 20);
    const { virado, goblins, esperando } = await lerEstado(page);
    const aviso = await page.evaluate(() => window.jogo.scene.getScene('jogo').longe.visible);
    return { virado, vida: goblins[0].vida, golpeou: esperando, aviso };
  };
  expect(await golpear(24)).toEqual({ virado: 'lado-esquerda', vida: 40, golpeou: true, aviso: false }); // vira e acerta
  expect(await golpear(50)).toEqual({ virado: 'lado-esquerda', vida: 60, golpeou: false, aviso: true }); // só vira e avisa
  expect(await golpear(24)).toMatchObject({ vida: 40, aviso: false }); // chegou perto: o aviso some e o golpe vale
  expect(await golpear(70)).toEqual({ virado: 'lado', vida: 60, golpeou: true, aviso: false }); // longe demais: golpeia para a frente
  expect(erros).toEqual([]);
});

test('com Atacar segurado, o "Muito longe" não fica sem parar e o golpe sai quando dá', async ({ page }) => {
  await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  await pararRelogio(page);
  const r = await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    const passar = (ms) => { for (let i = 0; i < ms / 10; i++) window.jogo.step(window.tempo += 10, 10); };
    const goblin = (d) => cena.goblins[0].body.reset(cena.heroi.x + d, cena.heroi.y);
    let segurado = true;
    let novo = true;
    Object.assign(cena.entrada, {
      querAtacar: () => segurado || novo, toqueNovo: () => novo, ataqueFeito: () => { novo = false; }, mira: () => null,
    });
    const golpeou = () => cena.agora < cena.proximoAtaque;
    goblin(50);
    passar(100);
    const logo = cena.longe.visible;
    passar(1000);
    const depois = cena.longe.visible;
    passar(1100);
    const denovo = cena.longe.visible;
    const semGolpe = !golpeou();
    goblin(24);
    passar(20);
    const segurando = golpeou();
    // Um toque curto com o goblin quase ao alcance fica guardado por 0,2 s, e não mais que isso.
    const toque = (ms) => {
      segurado = false;
      goblin(50);
      passar(1000);
      novo = true;
      passar(ms);
      goblin(24);
      passar(20);
      return golpeou();
    };
    return { logo, depois, denovo, semGolpe, segurando, guardado: toque(150), velho: toque(300) };
  });
  expect(r).toEqual({ logo: true, depois: false, denovo: true, semGolpe: true, segurando: true, guardado: true, velho: false });
});

test('o direcional na diagonal usa o desenho da diagonal', async ({ page }) => {
  await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  const cdp = await page.context().newCDPSession(page);
  const tocar = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await tocar('touchStart', { x: 100, y: 250 });
  for (const [dx, dy, lado] of [[34, 34, 'frente-lado'], [-34, 34, 'frente-lado-esquerda'], [-34, -34, 'costas-lado-esquerda'], [34, -34, 'costas-lado'], [48, 6, 'lado']]) {
    await tocar('touchMove', { x: 100 + dx, y: 250 + dy });
    await expect.poll(async () => (await lerEstado(page)).virado).toBe(lado);
  }
  await tocar('touchEnd');
});

test('deitado, o "Level UP" fica no alto, sem cobrir a HUD nem o aviso de um goblin por cima do herói', async ({ page }) => {
  await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  await expect.poll(async () => (await lerEstado(page)).fase).toBe('jogando');
  const naTela = () => page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    const { width, height, zoom } = cena.cameras.main;
    cena.subidaDesde = cena.agora - 600;
    cena.desenharSubida();
    const { x, y, displayWidth, displayHeight } = cena.levelUp;
    const w = displayWidth * zoom;
    const h = displayHeight * zoom;
    return { x: width / 2 + (x - width / 2) * zoom - w / 2, y: height / 2 + (y - height / 2) * zoom - h / 2, width: w, height: h, zoom };
  });
  for (const tamanho of [{ width: 1197, height: 485 }, { width: 863, height: 360 }, { width: 1920, height: 1080 }, { width: 2560, height: 1440 }]) {
    await page.setViewportSize(tamanho);
    await expect.poll(async () => (await lerDirecional(page))?.centro.y).toBe(tamanho.height - 84);
    const aviso = await naTela();
    expect(aviso.y).toBeGreaterThanOrEqual(0);
    // Goblin encostado por cima do herói: o "!" começa uns 34 pixels do mapa acima do centro.
    expect(aviso.y + aviso.height).toBeLessThanOrEqual(tamanho.height / 2 - 34 * aviso.zoom);
    for (const seletor of ['#vida', '#xp', '#goblins', '#fps', '#pausar']) {
      const c = await page.locator(seletor).boundingBox();
      const cobre = aviso.x < c.x + c.width && c.x < aviso.x + aviso.width
        && aviso.y < c.y + c.height && c.y < aviso.y + aviso.height;
      expect(cobre, `${seletor} em ${tamanho.width}`).toBe(false);
    }
  }
});

test('tocar no baú de perto abre sem atacar nem andar; arrastar o dedo sobre ele não abre', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  await irAoBau(page, 24);
  await expect.poll(async () => (await lerBau(page)).ponto).toBe(true);
  await page.waitForTimeout(700); // a câmera chega
  const cdp = await page.context().newCDPSession(page);
  const tocar = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const { tela } = await lerBau(page);
  await tocar('touchStart', tela);
  await tocar('touchMove', { x: tela.x, y: tela.y + 30 });
  await tocar('touchEnd');
  await page.waitForTimeout(150);
  expect((await lerBau(page)).aberto).toBe(false);

  await irAoBau(page, 24);
  await page.waitForTimeout(700);
  const alvo = (await lerBau(page)).tela;
  const antes = await lerEstado(page);
  await page.touchscreen.tap(alvo.x, alvo.y);
  await expect.poll(async () => (await lerBau(page)).aberto).toBe(true);
  const depois = await lerEstado(page);
  expect(depois.golpeando).toBe(false);
  expect([depois.heroi.x, depois.heroi.y]).toEqual([antes.heroi.x, antes.heroi.y]);
  expect(erros).toEqual([]);
});

test('no toque: segurar um espaço do baú não anda, e o arco mira sozinho e se troca pelo botão', async ({ page }, info) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  const cdp = await page.context().newCDPSession(page);
  const tocar = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await irAoBau(page, 24);
  await page.waitForTimeout(900);
  const { tela } = await lerBau(page);
  await page.touchscreen.tap(tela.x, tela.y);
  await expect.poll(async () => (await lerBau(page)).menu).toBe(true);
  const antes = await lerEstado(page);
  const [espaco] = (await lerBau(page)).espacos; // o da esquerda fica sobre a área do direcional
  await tocar('touchStart', { x: espaco.x, y: espaco.y });
  await tocar('touchMove', { x: espaco.x + 6, y: espaco.y });
  await page.waitForTimeout(200);
  await page.screenshot({ path: `test-results/${info.project.name}-bau.png` });
  await expect.poll(async () => (await lerBau(page)).espacos[0].visto).toBe(true);
  await tocar('touchEnd');
  const depois = await lerEstado(page);
  expect([depois.heroi.x, depois.heroi.y, depois.golpeando]).toEqual([antes.heroi.x, antes.heroi.y, false]);
  // Com o menu aberto, dá para fugir: outro dedo anda, e ele some.
  await tocar('touchStart', { x: 100, y: 300 });
  await tocar('touchMove', { x: 100, y: 345 });
  await expect.poll(async () => (await lerBau(page)).menu).toBe(false);
  await tocar('touchEnd');

  const trocar = page.locator('#trocar');
  await expect(trocar).toBeHidden();
  await page.evaluate(() => { const c = window.jogo.scene.getScene('jogo'); c.heroi.body.reset(c.mapa.heroi.x, c.mapa.heroi.y); });
  await equiparArco(page);
  await expect(trocar).toBeVisible();
  const [a, t] = [await page.locator('#atacar').boundingBox(), await trocar.boundingBox()];
  expect(t.y + t.height).toBeLessThan(a.y);
  expect(t.width).toBeGreaterThanOrEqual(48);
  await tocar('touchStart', { x: a.x + 40, y: a.y + 40 });
  await avancar(page, 1100);
  await tocar('touchEnd');
  await avancar(page, 700);
  expect(await page.evaluate(() => window.jogo.scene.getScene('jogo').goblins[0].lutador.vida)).toBe(46);
  await trocar.tap();
  await avancar(page, 20);
  await expect(trocar).toHaveAttribute('aria-label', 'Trocar para Arco');
  expect(await page.evaluate(() => window.jogo.scene.getScene('jogo').atributos.dano)).toBe(26);
  expect(erros).toEqual([]);
});

test('orientação: trava em tela cheia ao jogar, volta a pedir em Continuar e avisa se o navegador recusar', async ({ page }) => {
  await page.addInitScript(() => {
    window.pedidos = [];
    let cheia = null;
    const mudou = () => document.dispatchEvent(new Event('fullscreenchange'));
    Object.defineProperty(document, 'fullscreenEnabled', { get: () => true });
    Object.defineProperty(document, 'fullscreenElement', { get: () => cheia });
    Element.prototype.requestFullscreen = async function pedir() { window.pedidos.push('cheia'); cheia = this; mudou(); };
    document.exitFullscreen = async () => { window.pedidos.push('sair'); cheia = null; mudou(); };
    window.sairDaTelaCheia = () => { cheia = null; mudou(); };
    ScreenOrientation.prototype.lock = async (tipo) => {
      window.pedidos.push(tipo);
      if (window.recusar) throw new DOMException('', 'NotSupportedError');
    };
    ScreenOrientation.prototype.unlock = () => { window.pedidos.push('soltar'); };
  });
  const erros = await abrir(page);
  const pedidos = () => page.evaluate(() => window.pedidos.splice(0));
  const botao = (nome) => page.getByRole('button', { name: nome, exact: true });
  const escolher = async (nome) => {
    await botao('Configurações').tap();
    await page.getByLabel('Orientação da tela').selectOption(nome);
    await botao('Voltar').tap();
  };
  const pausar = () => page.locator('#pausar').tap();
  await botao('Jogar').tap();
  await pausar();
  expect(await pedidos()).toEqual([]); // o padrão segue o sistema

  await escolher('Horizontal');
  await page.setViewportSize({ width: 1197, height: 485 }); // a janela inteira cabe no celular deitado
  await botao('Configurações').tap();
  const janela = await page.locator('#configuracoes .caixa').boundingBox();
  expect(janela.y).toBeGreaterThanOrEqual(0);
  expect(janela.y + janela.height).toBeLessThanOrEqual(485);
  await page.screenshot({ path: 'test-results/orientacao.png' });
  await botao('Voltar').tap();
  await botao('Continuar').tap();
  await expect.poll(pedidos).toEqual(['cheia', 'landscape']);
  await page.evaluate(() => window.sairDaTelaCheia()); // o gesto de voltar do celular pausa o jogo
  await expect(botao('Continuar')).toBeVisible();
  expect(await page.evaluate(() => window.jogo.scene.isPaused('jogo'))).toBe(true);
  await botao('Continuar').tap();
  await expect.poll(pedidos).toEqual(['cheia', 'landscape']);

  await pausar();
  await escolher('Seguir o sistema');
  expect(await pedidos()).toEqual(['soltar', 'sair']);
  await escolher('Vertical');
  await page.evaluate(() => { window.recusar = true; });
  await botao('Continuar').tap();
  await expect(page.locator('#aviso')).toHaveText('Este navegador não deixou travar a tela.');
  await expect(botao('Continuar')).toBeHidden(); // o jogo é que saiu da tela cheia: não pausa
  expect(await pedidos()).toEqual(['cheia', 'portrait', 'soltar', 'sair']);
  await expect(page.locator('#aviso')).toBeHidden({ timeout: 6000 });

  await page.reload();
  await botao('Configurações').tap();
  await expect(page.getByLabel('Orientação da tela')).toHaveValue('vertical'); // fica guardada
  expect(erros).toEqual([]);
});
