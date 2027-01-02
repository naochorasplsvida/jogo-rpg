import { test, expect } from '@playwright/test';
import { abrir, avancar, lerDirecional, lerEstado, pararRelogio } from './ajuda.js';

const tocar = (alvo) => alvo.click();
const botao = (page, name) => page.getByRole('button', { name, exact: true });
const opcao = (page, name) => page.getByRole('switch', { name });

const lerCena = (page) => page.evaluate(() => {
  const cena = window.jogo.scene.getScene('jogo');
  const nomes = cena.children.list.map((o) => o.frame?.name ?? '');
  return {
    capins: nomes.filter((n) => String(n).startsWith('capim')).length,
    copas: cena.altos.filter((a) => a.imagens.length === 2).map((a) => a.imagens[0].x).join(),
    opcoes: cena.opcoes,
  };
});

test('a tela inicial leva ao jogo e às configurações, e as escolhas ficam guardadas', async ({ page }, info) => {
  const erros = await abrir(page);
  await expect(page.locator('#atacar')).toBeHidden();
  await page.screenshot({ path: `test-results/${info.project.name}-inicio.png` });
  expect((await lerCena(page)).capins).toBeGreaterThan(0);

  await tocar(botao(page, 'Configurações'));
  await expect(page.getByRole('heading', { name: 'Configurações' })).toBeVisible();
  await expect(botao(page, 'Jogar')).toBeHidden();
  await expect(page.getByRole('tab')).toHaveText(['Gráficos', 'Controles', 'Desenvolvimento']);
  await expect(opcao(page, 'Diagnóstico')).toBeHidden(); // fica na outra guia
  await expect(opcao(page, 'Mostrar FPS')).toBeChecked();
  await tocar(opcao(page, 'Gráficos simples'));
  await tocar(opcao(page, 'Menos animações'));
  await tocar(opcao(page, 'Mostrar FPS'));
  await page.screenshot({ path: `test-results/${info.project.name}-configuracoes.png` });

  await page.reload();
  await tocar(botao(page, 'Configurações'));
  await expect(opcao(page, 'Gráficos simples')).toBeChecked();
  await expect(opcao(page, 'Menos animações')).toBeChecked();
  await expect(opcao(page, 'Mostrar FPS')).not.toBeChecked();
  await tocar(botao(page, 'Voltar'));
  await tocar(botao(page, 'Jogar'));
  await expect.poll(async () => (await lerEstado(page)).fase).toBe('jogando');
  await expect(page.locator('#fps')).toBeHidden();
  await expect(page.locator('#goblins')).toBeVisible();

  const antes = await lerCena(page);
  expect(antes.capins).toBe(0);
  await page.waitForTimeout(500);
  expect((await lerCena(page)).copas).toBe(antes.copas);
  await page.screenshot({ path: `test-results/${info.project.name}-simples.png` });
  expect(erros).toEqual([]);
});

test('mudar as opções e jogar em seguida não perde o começo da partida', async ({ page }) => {
  const erros = await abrir(page);
  await page.evaluate(() => {
    document.getElementById('abrir-configuracoes').click();
    const [simples, animacao] = document.querySelectorAll('#configuracoes input');
    simples.click();
    animacao.click();
    simples.click();
    document.getElementById('fechar-configuracoes').click();
    document.getElementById('botao-painel').click();
  });
  await expect.poll(async () => (await lerEstado(page)).fase).toBe('jogando');
  expect((await lerCena(page)).opcoes).toMatchObject({ graficosSimples: false, poucaAnimacao: true, mostrarFps: true });
  await expect(page.locator('#fps')).toBeVisible();
  expect(erros).toEqual([]);
});

test('as opções simples não escondem o aviso, a arma nem a transparência', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('jogo-rpg:configuracoes', JSON.stringify({ graficosSimples: true, poucaAnimacao: true }));
  });
  const erros = await abrir(page);
  await tocar(botao(page, 'Jogar'));
  const visto = await page.evaluate(() => {
    const { jogo } = window;
    jogo.loop.stop();
    const cena = jogo.scene.getScene('jogo');
    const goblin = cena.goblins[0];
    goblin.body.reset(cena.heroi.x + 14, cena.heroi.y);
    const resultado = { aviso: false, giros: new Set(), parede: 1 };
    let tempo = performance.now();
    const desenharAviso = cena.avisos.fillStyle;
    cena.avisos.fillStyle = function fillStyle(cor, ...resto) {
      if (cor === 0xffd84d) resultado.aviso = true;
      return desenharAviso.call(this, cor, ...resto);
    };
    for (let i = 0; i < 200; i++) {
      jogo.step(tempo += 16, 16);
      if (goblin.arma.visible) resultado.giros.add(goblin.arma.rotation.toFixed(1));
    }
    const muro = cena.trechos[0].blocos[1];
    cena.heroi.body.reset(muro.x, muro.base - 20);
    for (let i = 0; i < 40; i++) jogo.step(tempo += 16, 16);
    resultado.parede = Math.min(...cena.trechos.flatMap((t) => t.blocos.map((b) => b.imagens[0].alpha)));
    return { ...resultado, giros: resultado.giros.size };
  });
  expect(visto.aviso).toBe(true);
  expect(visto.giros).toBeGreaterThan(3);
  expect(visto.parede).toBeLessThan(0.5);
  expect(erros).toEqual([]);
});

test('os menus cabem na tela, têm alvos grandes e funcionam pelo teclado', async ({ page }) => {
  await abrir(page);
  for (const tamanho of [{ width: 567, height: 1120 }, { width: 320, height: 568 }, { width: 915, height: 412 }]) {
    await page.setViewportSize(tamanho);
    const cabe = async (...alvos) => {
      for (const alvo of alvos) {
        await alvo.scrollIntoViewIfNeeded(); // em telas baixas, as configurações rolam
        const c = await alvo.boundingBox();
        expect(c.x >= 0 && c.y >= 0 && c.x + c.width <= tamanho.width && c.y + c.height <= tamanho.height,
          `${tamanho.width}x${tamanho.height}`).toBe(true);
        expect(c.height).toBeGreaterThanOrEqual(44);
      }
    };
    await cabe(botao(page, 'Jogar'), botao(page, 'Configurações'));
    await botao(page, 'Configurações').focus();
    await page.keyboard.press('Enter');
    await expect(botao(page, 'Voltar')).toBeFocused();
    await cabe(botao(page, 'Voltar'), ...await page.getByRole('tab').all(), ...await page.locator('.opcao:visible').all());
    await page.getByRole('tab', { name: 'Gráficos' }).focus();
    await page.keyboard.press('ArrowRight'); // as setas trocam de guia
    await expect(page.getByRole('tab', { name: 'Controles' })).toBeFocused();
    await expect(page.getByRole('tabpanel')).toHaveAccessibleName('Controles');
    await cabe(...await page.getByRole('tab').all(), ...await page.locator('#abrir-tamanhos:visible').all());
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tabpanel')).toHaveAccessibleName('Desenvolvimento');
    await cabe(...await page.getByRole('tab').all(), ...await page.locator('.opcao:visible').all(), page.locator('#abrir-nascimento'));
    await page.locator('#abrir-nascimento').focus();
    await page.keyboard.press('Enter');
    await expect(botao(page, 'Pronto')).toBeFocused();
    await cabe(botao(page, 'Pronto'), botao(page, 'Voltar ao padrão'), ...await page.locator('#nascimento input').all());
    await page.keyboard.press('Escape');
    await expect(page.locator('#abrir-nascimento')).toBeFocused();
    await page.getByRole('tab', { name: 'Desenvolvimento' }).focus();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Escape');
    await expect(botao(page, 'Configurações')).toBeFocused();
  }
});

test('a pausa para a partida, abre as configurações e continua de onde estava', async ({ page }, info) => {
  const erros = await abrir(page);
  await expect(page.locator('#pausar')).toBeHidden();
  await tocar(botao(page, 'Jogar'));
  await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    cena.heroi.lutador.vida = 70;
    cena.goblins[0].lutador.vida = 20;
    cena.goblins[0].body.reset(cena.heroi.x + 60, cena.heroi.y);
  });
  await page.waitForTimeout(200);
  await tocar(botao(page, 'Pausar'));
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await page.waitForTimeout(100);
  const antes = await lerEstado(page);
  expect(antes.golpeando).toBe(false); // apertar o botão não ataca
  await page.screenshot({ path: `test-results/${info.project.name}-pausa.png` });

  await tocar(botao(page, 'Configurações'));
  await tocar(opcao(page, 'Gráficos simples'));
  await tocar(opcao(page, 'Menos animações'));
  await expect.poll(async () => (await lerCena(page)).capins).toBe(0);
  await tocar(opcao(page, 'Gráficos simples'));
  await expect.poll(async () => (await lerCena(page)).capins).toBeGreaterThan(0);
  await tocar(botao(page, 'Voltar'));
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await page.waitForTimeout(400);
  expect(await lerEstado(page)).toEqual(antes); // nada andou, bateu nem recomeçou

  await tocar(botao(page, 'Continuar'));
  await expect(page.locator('#painel')).toBeHidden();
  await expect.poll(async () => (await lerEstado(page)).goblins[0].x).not.toBe(antes.goblins[0].x);
  expect((await lerEstado(page)).goblins).toHaveLength(7);
  expect((await lerEstado(page)).goblins[0].vida).toBe(20);
  const agua = () => page.evaluate(() => window.jogo.scene.getScene('jogo').children.list
    .find((o) => o.texture?.key.startsWith('agua-')).texture.key);
  const parada = await agua();
  await page.waitForTimeout(500);
  expect(await agua()).toBe(parada);
  expect(erros).toEqual([]);
});

test('Esc pausa, volta das configurações e continua', async ({ page }) => {
  await abrir(page);
  await page.keyboard.press('Escape');
  await expect(botao(page, 'Jogar')).toBeVisible(); // na tela inicial, Esc não faz nada
  await tocar(botao(page, 'Jogar'));
  await page.keyboard.press('Escape');
  await expect(botao(page, 'Continuar')).toBeFocused();
  await tocar(botao(page, 'Configurações'));
  await page.keyboard.press('Escape');
  await expect(botao(page, 'Continuar')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#painel')).toBeHidden();
});

test('o diagnóstico mede 10 segundos, congela o resultado e não deixa nada ligado', async ({ page }, info) => {
  await page.addInitScript(() => {
    window.ouvintes = 0;
    const { addEventListener, removeEventListener } = window;
    const deToque = (tipo, opcoes) => /^pointer(down|move)$/.test(tipo) && opcoes?.capture && opcoes.passive;
    window.addEventListener = function add(tipo, f, o) { if (deToque(tipo, o)) window.ouvintes++; return addEventListener.call(this, tipo, f, o); };
    window.removeEventListener = function remove(tipo, f, o) { if (deToque(tipo, o)) window.ouvintes--; return removeEventListener.call(this, tipo, f, o); };
  });
  const erros = await abrir(page);
  const contar = () => page.evaluate(() => [window.ouvintes, window.jogo.events.listenerCount('prestep'), window.jogo.events.listenerCount('postrender')]);
  const desligado = await contar();
  expect(desligado[0]).toBe(0);
  await expect(page.locator('#diagnostico')).toHaveCount(0);

  await tocar(botao(page, 'Configurações'));
  await tocar(page.getByRole('tab', { name: 'Desenvolvimento' }));
  await expect(opcao(page, 'Gráficos simples')).toBeHidden();
  await expect(opcao(page, 'Diagnóstico')).not.toBeChecked();
  await expect(opcao(page, 'Esconder direcional')).toBeHidden();
  await tocar(opcao(page, 'Diagnóstico'));
  await expect(opcao(page, 'Esconder direcional')).toBeVisible();
  await tocar(botao(page, 'Voltar'));
  await tocar(botao(page, 'Jogar'));
  await page.evaluate(() => { window.jogo.scene.getScene('jogo').atualizarGoblins = () => {}; });

  const ler = (nome) => page.locator(`#diagnostico [data-nome="${nome}"] td`).allTextContents();
  await botao(page, 'Zerar').dispatchEvent('pointerdown');
  await expect(page.locator('#diagnostico')).toContainText('direcional visível');
  await expect.poll(async () => Number((await ler('fps'))[1])).toBeGreaterThan(0);
  // Uma trava de 300 ms dentro do jogo e um toque atrasado precisam aparecer.
  await page.evaluate(() => {
    window.jogo.events.once('step', () => {
      const fim = performance.now() + 300;
      while (performance.now() < fim) { /* ocupa o jogo */ }
    });
    const toque = new PointerEvent('pointermove', { bubbles: true, pointerType: 'touch' });
    Object.defineProperty(toque, 'timeStamp', { value: performance.now() - 200 });
    document.body.dispatchEvent(toque);
  });
  await expect.poll(async () => Number((await ler('trabalho'))[1])).toBeGreaterThanOrEqual(300);
  await expect.poll(async () => Number((await ler('espera'))[1])).toBeGreaterThanOrEqual(300);
  expect(Number((await ler('atraso'))[1])).toBeGreaterThanOrEqual(200);
  expect(Number((await ler('toques'))[1])).toBeGreaterThanOrEqual(1);
  await page.screenshot({ path: `test-results/${info.project.name}-diagnostico.png` });

  await expect(page.locator('#diagnostico')).toContainText('Pronto', { timeout: 15_000 });
  const pior = (await ler('trabalho'))[1];
  await page.evaluate(() => {
    window.jogo.events.once('step', () => {
      const fim = performance.now() + 600;
      while (performance.now() < fim) { /* como a pausa ao tirar um print */ }
    });
  });
  await page.waitForTimeout(1300);
  expect((await ler('trabalho'))[1]).toBe(pior);
  await botao(page, 'Zerar').dispatchEvent('pointerdown');
  await expect(page.locator('#diagnostico')).toContainText('Medindo');
  await expect.poll(async () => Number((await ler('trabalho'))[1])).toBeLessThan(300);

  await tocar(botao(page, 'Pausar'));
  await tocar(botao(page, 'Configurações'));
  await tocar(opcao(page, 'Esconder direcional'));
  await expect(page.locator('#diagnostico')).toContainText('direcional escondido');
  await expect.poll(() => lerDirecional(page)).toBeNull();
  await tocar(opcao(page, 'Diagnóstico'));
  await expect(page.locator('#diagnostico')).toHaveCount(0);
  if (info.project.name === 'celular') await expect.poll(() => lerDirecional(page)).not.toBeNull(); // sem o painel, ele volta
  expect(await contar()).toEqual(desligado);
  expect(erros).toEqual([]);
});

test('a guia Controles mostra os comandos do aparelho em uso', async ({ page }, info) => {
  await abrir(page);
  await tocar(botao(page, 'Configurações'));
  await tocar(page.getByRole('tab', { name: 'Controles' }));
  const comandos = page.locator('#controles dl:visible');
  await expect(comandos).toHaveCount(1);
  await expect(comandos).toContainText(info.project.name === 'pc' ? 'Clique esquerdo' : 'Arraste o dedo');
  await expect(page.locator('#abrir-tamanhos')).toBeVisible({ visible: info.project.name !== 'pc' });
});

test('as guias ficam em uma linha só e se arrastam para mostrar as outras', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 568 }); // aqui elas não cabem
  await abrir(page);
  await tocar(botao(page, 'Configurações'));
  const caixas = await Promise.all((await page.getByRole('tab').all()).map((guia) => guia.boundingBox()));
  expect(new Set(caixas.map(({ y }) => y)).size).toBe(1);
  const faixa = page.getByRole('tablist');
  const rolagem = () => faixa.evaluate((el) => el.scrollLeft);
  const { x, y, width, height } = await faixa.boundingBox();
  expect(caixas[2].x + caixas[2].width).toBeGreaterThan(x + width);
  const meio = y + height / 2;
  if (info.project.name === 'pc') {
    await page.mouse.move(x + width - 20, meio);
    await page.mouse.down();
    await page.mouse.move(x + 20, meio, { steps: 5 });
    await page.mouse.up();
  } else {
    const cdp = await page.context().newCDPSession(page);
    const dedo = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await dedo('touchStart', { x: x + width - 20, y: meio });
    for (let i = 1; i <= 10; i++) await dedo('touchMove', { x: x + width - 20 - i * 15, y: meio });
    await dedo('touchEnd');
  }
  await expect.poll(rolagem).toBeGreaterThan(20);
  await expect(page.getByRole('tab', { name: 'Gráficos' })).toHaveAttribute('aria-selected', 'true'); // arrastar não escolhe
  await tocar(page.getByRole('tab', { name: 'Desenvolvimento' }));
  await expect(page.getByRole('tabpanel')).toHaveAccessibleName('Desenvolvimento');
});

test('depois da vitória dá para continuar jogando e recomeçar pela pausa', async ({ page }, info) => {
  const erros = await abrir(page);
  await tocar(botao(page, 'Jogar'));
  await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    for (const goblin of [...cena.goblins]) cena.derrotarGoblin(goblin);
  });
  await expect(page.getByRole('heading', { name: 'Vitória' })).toBeHidden(); // espera os avisos de nível
  await expect(page.getByRole('heading', { name: 'Vitória' })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#nivel')).toHaveText('3');
  await expect(botao(page, 'Jogar de novo')).toBeVisible();
  await expect(botao(page, 'Continuar jogando')).toBeDisabled(); // espera 0,6 s, para não apertar sem querer
  await expect(botao(page, 'Continuar jogando')).toBeEnabled();
  await page.screenshot({ path: `test-results/${info.project.name}-vitoria.png` });
  await tocar(botao(page, 'Continuar jogando'));
  await expect(page.locator('#painel')).toBeHidden();
  expect(await lerEstado(page)).toMatchObject({ fase: 'jogando', goblins: [] });
  await expect(page.locator('#nivel')).toHaveText('3'); // continuar mantém o nível

  // O herói continua andando e golpeando.
  const antes = (await lerEstado(page)).heroi;
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await lerEstado(page)).heroi.x).toBeGreaterThan(antes.x + 10);
  await page.keyboard.up('ArrowRight');
  if (info.project.name === 'pc') await page.mouse.click(300, 300);
  else await page.locator('#atacar').tap();
  await expect.poll(async () => (await lerEstado(page)).esperando).toBe(true);

  await tocar(botao(page, 'Pausar'));
  await tocar(botao(page, 'Jogar de novo'));
  await expect.poll(async () => (await lerEstado(page)).goblins.length).toBe(7);
  await expect(page.locator('#nivel')).toHaveText('1');
  expect((await lerEstado(page)).fase).toBe('jogando');
  await tocar(botao(page, 'Pausar'));
  await expect(botao(page, 'Continuar')).toBeVisible();
  await expect(botao(page, 'Jogar de novo')).toBeHidden(); // antes da vitória, a pausa é a de sempre
  expect(erros).toEqual([]);
});

test('ao levar dano, a barra desce e o coração pulsa, menos com "Menos animações"', async ({ page }) => {
  await abrir(page);
  await tocar(botao(page, 'Jogar'));
  const ferir = () => page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    cena.heroi.lutador.protegidoAte = 0;
    cena.ferirHeroi(15);
    return document.getElementById('coracao').getAnimations().length;
  });
  expect(await ferir()).toBe(1);
  await expect(page.locator('#vida-texto')).toHaveText('100 / 115');
  await expect(page.locator('#vida-cheia')).toHaveCSS('transform', /^matrix\(0\.8695\d*, 0, 0, 1, 0, 0\)$/);
  // Atrás do coração há sempre o medalhão, mesmo com a vida em 0: nada de vão escuro.
  const semVao = (vida) => page.evaluate((v) => {
    window.jogo.registry.get('interface').mostrarVida(v, 100);
    const moldura = document.getElementById('vida-moldura').getContext('2d');
    return [...moldura.getImageData(8, 15, 15, 1).data].every((n, i) => (i % 4 === 3 ? n === 255 : true))
      && moldura.getImageData(15, 15, 1, 1).data[0] > 100;
  }, vida);
  expect(await semVao(0)).toBe(true);
  // O desenho do coração é diferente em cada faixa de vida.
  const desenhos = await page.evaluate(() => [100, 85, 50, 20, 0].map((vida) => {
    window.jogo.registry.get('interface').mostrarVida(vida, 100);
    return document.getElementById('coracao').toDataURL();
  }));
  expect(new Set(desenhos).size).toBe(5);
  await expect(page.locator('#vida')).toHaveClass('baixa'); // laranja
  await semVao(85);
  await expect(page.locator('#vida')).not.toHaveClass('baixa');
  await page.waitForTimeout(450);
  await page.evaluate(() => { window.jogo.registry.get('configuracoes').poucaAnimacao = true; });
  expect(await ferir()).toBe(0);
});

test('subir de nível: "Level UP", depois "+1" sobre o herói, e só então o número muda', async ({ page }) => {
  const erros = await abrir(page);
  await tocar(botao(page, 'Jogar'));
  await pararRelogio(page);
  const derrotar = () => page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    cena.derrotarGoblin(cena.goblins[0]);
  });
  const ver = () => page.evaluate(() => {
    const { levelUp, maisUm, heroi } = window.jogo.scene.getScene('jogo');
    return {
      levelUp: levelUp.visible,
      maisUm: maisUm.visible && Math.abs(maisUm.x - heroi.x) <= 1 && maisUm.y < heroi.y,
      nivel: document.getElementById('nivel').textContent,
      xp: Number(document.getElementById('xp').getAttribute('aria-valuenow')),
      vida: heroi.lutador.vida,
    };
  });
  await page.evaluate(() => window.jogo.scene.getScene('jogo').ferirHeroi(40));
  await derrotar();
  await avancar(page, 20);
  expect(await ver()).toEqual({ levelUp: false, maisUm: false, nivel: '1', xp: 50, vida: 75 });
  await derrotar();
  await avancar(page, 1000);
  expect(await ver()).toEqual({ levelUp: true, maisUm: false, nivel: '1', xp: 100, vida: 115 });
  // A pausa segura o aviso.
  await tocar(botao(page, 'Pausar'));
  await avancar(page, 3000);
  await page.waitForTimeout(700);
  await tocar(botao(page, 'Continuar'));
  await avancar(page, 100);
  expect((await ver()).levelUp).toBe(true);
  await avancar(page, 600);
  expect(await ver()).toMatchObject({ levelUp: false, maisUm: true, nivel: '1' });
  await avancar(page, 1000);
  expect(await ver()).toEqual({ levelUp: false, maisUm: false, nivel: '2', xp: 0, vida: 115 });
  expect(erros).toEqual([]);
});

test('ao continuar, goblins novos aparecem longe, vêm até o herói e nunca passam de 10', async ({ page }) => {
  const erros = await abrir(page);
  await tocar(botao(page, 'Jogar'));
  await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    for (const goblin of [...cena.goblins]) cena.derrotarGoblin(goblin);
  });
  await expect(botao(page, 'Continuar jogando')).toBeEnabled({ timeout: 20_000 });
  await tocar(botao(page, 'Continuar jogando'));
  // Avança o relógio à mão: dois minutos de jogo com o herói protegido.
  const visto = await page.evaluate(() => {
    const { jogo } = window;
    jogo.loop.stop();
    const cena = jogo.scene.getScene('jogo');
    const { fechado } = cena.mapa;
    const nascidos = [];
    const criar = cena.criarGoblin.bind(cena);
    cena.criarGoblin = (lugar, ...resto) => {
      const { worldView: v } = cena.cameras.main;
      nascidos.push({
        quando: cena.agora,
        distancia: Math.hypot(lugar.x - cena.heroi.x, lugar.y - cena.heroi.y - 4), // posições dos pés
        naTela: lugar.x > v.x && lugar.x < v.right && lugar.y > v.y && lugar.y < v.bottom,
      });
      return criar(lugar, ...resto);
    };
    jogo.renderer.render = () => {}; // só as regras interessam aqui, e assim vai mais rápido
    let maximo = 0;
    let naParede = 0;
    let ataques = 0;
    let tempo = performance.now();
    for (let i = 0; i < 7500; i++) {
      cena.heroi.lutador.vida = 100;
      jogo.step(tempo += 16, 16);
      maximo = Math.max(maximo, cena.goblins.length);
      for (const { body, lutador } of cena.goblins) {
        if (fechado(Math.floor(body.center.x / 16), Math.floor(body.center.y / 16))) naParede++;
        if (lutador.estado === 'preparando') ataques++;
      }
    }
    const antes = cena.goblins.length;
    for (const goblin of [...cena.goblins]) cena.derrotarGoblin(goblin);
    for (let i = 0; i < 1200; i++) {
      cena.heroi.lutador.vida = 100;
      jogo.step(tempo += 16, 16);
    }
    return { nascidos, maximo, naParede, ataques, antes, fase: cena.fase, depois: cena.goblins.length };
  });
  expect(visto.nascidos.slice(0, 10).every((n) => n.distancia >= 160 && !n.naTela)).toBe(true);
  for (let i = 1; i < 10; i++) expect(visto.nascidos[i].quando - visto.nascidos[i - 1].quando).toBeGreaterThanOrEqual(1000);
  expect(visto).toMatchObject({ maximo: 10, antes: 10, naParede: 0, fase: 'jogando' }); // a vitória não se repete
  expect(visto.ataques).toBeGreaterThan(0);
  expect(visto.depois).toBeGreaterThan(0);
  expect(erros).toEqual([]);
});

test('as chances e o tempo dos goblins novos mudam em Desenvolvimento e valem na partida', async ({ page }) => {
  const erros = await abrir(page);
  const abrirTela = async () => {
    await tocar(botao(page, 'Configurações'));
    await tocar(page.getByRole('tab', { name: 'Desenvolvimento' }));
    await tocar(page.locator('#abrir-nascimento'));
  };
  const barra = (nome) => page.getByRole('slider', { name: nome });
  const aviso = page.locator('#aviso-nascimento');
  await abrirTela();
  await expect(page.locator('#sem-arma')).toHaveText('50%');
  await expect(aviso).toBeEmpty();
  await barra('Faca').fill('90'); // a adaga cede o lugar
  await expect(barra('Adaga')).toHaveValue('10');
  await expect(page.locator('#sem-arma')).toHaveText('0%');
  await expect(aviso).toContainText('armas acima de 60%');
  await barra(/^Escudo \d/).fill('100');
  await barra('Tempo').fill('2');
  await page.reload(); // fica guardado no navegador
  await abrirTela();
  await expect(barra('Faca')).toHaveValue('90');
  await tocar(botao(page, 'Voltar ao padrão'));
  await expect(barra('Faca')).toHaveValue('25');
  await expect(barra('Tempo')).toHaveValue('6');
  await barra('Faca').fill('100');
  await barra(/^Escudo \d/).fill('100');
  await barra('Tempo').fill('2');
  await tocar(botao(page, 'Pronto'));
  await tocar(botao(page, 'Voltar'));
  await tocar(botao(page, 'Jogar'));
  const visto = await page.evaluate(() => {
    const { jogo } = window;
    jogo.loop.stop();
    const cena = jogo.scene.getScene('jogo');
    const tipo = (g) => `${g.nomeArma}${g.escudo ? '+escudo' : ''}`;
    const primeiros = cena.goblins.map(tipo);
    cena.venceu = true;
    cena.goblins.splice(0).forEach((g) => { g.setVisible(false); g.arma.setVisible(false); g.escudo?.setVisible(false); });
    const quando = [];
    let tempo = performance.now();
    for (let i = 0; i < 650; i++) {
      cena.heroi.lutador.vida = 100;
      const antes = cena.goblins.length;
      jogo.step(tempo += 16, 16);
      if (cena.goblins.length > antes) quando.push(cena.agora);
    }
    return { primeiros, novos: cena.goblins.map(tipo), intervalo: quando[2] - quando[1] };
  });
  expect(visto.primeiros).toEqual(['adaga', 'faca', 'punho', 'adaga+escudo', 'faca', 'punho+escudo', 'punho+escudo']); // não mudam
  expect(visto.novos.length).toBeGreaterThanOrEqual(4);
  expect(new Set(visto.novos)).toEqual(new Set(['faca+escudo']));
  expect(visto.intervalo).toBeGreaterThanOrEqual(1980);
  expect(visto.intervalo).toBeLessThan(2100);
  expect(erros).toEqual([]);
});

test('os primeiros goblins e os novos nascem com as mutações escolhidas', async ({ page }) => {
  const erros = await abrir(page, { mutacoes: true });
  await tocar(botao(page, 'Configurações'));
  await tocar(page.getByRole('tab', { name: 'Desenvolvimento' }));
  await tocar(page.locator('#abrir-nascimento'));
  await expect(page.getByRole('slider', { name: 'Com mutação' })).toHaveValue('40');
  await page.getByRole('slider', { name: 'Com mutação' }).fill('100');
  await page.getByRole('slider', { name: 'Duas' }).fill('100');
  await expect(page.locator('#aviso-nascimento')).toContainText('mutação acima de 70%');
  await page.getByRole('slider', { name: 'Escudo reforçado' }).fill('0');
  await page.getByRole('slider', { name: 'Ágil' }).fill('0');
  await page.getByRole('slider', { name: 'Firme' }).fill('0');
  await page.getByRole('slider', { name: 'Afiada' }).fill('0');
  await expect(page.getByRole('slider', { name: 'Resistente' })).toHaveAttribute('aria-valuetext', '50 (100%)');
  await page.getByRole('slider', { name: 'Afiada' }).fill('50');
  await expect(page.getByRole('slider', { name: 'Resistente' })).toHaveAttribute('aria-valuetext', '50 (50%)');
  await tocar(botao(page, 'Pronto'));
  await tocar(botao(page, 'Voltar'));
  await tocar(botao(page, 'Jogar'));
  // Os lugares de nascimento dependem de um cálculo da primeira imagem da partida.
  await page.waitForFunction(() => window.jogo.scene.getScene('jogo').distancias);
  await pararRelogio(page);
  await avancar(page, 50);
  const visto = await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    const ver = (g) => [g.mutacoes.join('+'), g.lutador.vida, g.frame.name.replace(/-(frente|costas|lado)-.*/, '')];
    const primeiros = cena.goblins.map(ver);
    const punhos = cena.goblins.filter((g) => g.nomeArma === 'punho').map((g) => g.arma.frame.name);
    cena.derrotarGoblin(cena.goblins[0]);
    const xp = cena.personagem.nivel * 100 + cena.personagem.xp;
    cena.venceu = true;
    cena.proximoGoblin = 0;
    cena.nascerGoblins();
    return { primeiros, punhos, xp, novo: ver(cena.goblins.at(-1)) };
  });
  const esperado = ['afiada+resistente', 112, 'goblin-afiada-resistente'];
  expect(visto.primeiros).toEqual(Array(7).fill(esperado));
  expect(visto.novo).toEqual(esperado);
  expect(new Set(visto.punhos)).toEqual(new Set(['punho-resistente']));
  expect(visto.xp).toBe(200); // 20 de XP: nível 2 em cheio
  expect(erros).toEqual([]);
});

test('Ágil anda mais rápido, e o escudo reforçado aguenta mais e só racha na metade dele', async ({ page }) => {
  const erros = await abrir(page);
  await tocar(botao(page, 'Jogar'));
  await pararRelogio(page);
  const visto = await page.evaluate(() => {
    const { jogo } = window;
    const cena = jogo.scene.getScene('jogo');
    const { textures } = jogo;
    const nomes = ['afiada', 'agil', 'afiada-agil', 'resistente', 'afiada-resistente', 'resistente-agil',
      'firme', 'afiada-firme', 'resistente-firme', 'agil-firme'];
    const faltam = nomes.flatMap((nome) => ['frente', 'costas', 'lado'].map((lado) => `goblin-${nome}-${lado}-0`))
      .filter((nome) => !textures.get('arte').has(nome));
    const goblin = cena.goblins.find((g) => g.escudo);
    const andar = () => {
      goblin.lutador.estado = 'perseguindo';
      const alvo = { x: cena.heroi.x, y: cena.heroi.y + 4 };
      cena.moverGoblin(goblin, { x: alvo.x - 20, y: alvo.y }, alvo); // chão livre, ao lado do herói
      return goblin.body.velocity.length();
    };
    cena.mover = (personagem, x, y) => personagem.setVelocity(x, y);
    const antes = andar();
    cena.mutar(goblin, ['reforcado', 'agil']);
    const depois = andar();
    const quadros = [goblin.frame.name.split('-').slice(0, 2).join('-'), goblin.escudo.frame.name];
    for (const vida of [98, 97]) {
      goblin.lutador.escudo = vida;
      cena.conferirEscudo(goblin);
      quadros.push(goblin.escudo.frame.name);
    }
    return { faltam, vezes: depois / antes, quadros };
  });
  expect(visto.faltam).toEqual([]);
  expect(visto.vezes).toBeCloseTo(1.25);
  expect(visto.quadros).toEqual(['goblin-agil', 'escudo-reforcado-0', 'escudo-reforcado-0', 'escudo-reforcado-1']);
  expect(erros).toEqual([]);
});

test('o escudo apara, racha e quebra, e o golpe de escudo pode atordoar o herói', async ({ page }) => {
  const erros = await abrir(page);
  await tocar(botao(page, 'Jogar'));
  await pararRelogio(page);
  await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    const goblin = cena.goblins.find((g) => g.escudo && g.nomeArma === 'punho');
    window.goblin = goblin;
    goblin.body.reset(cena.heroi.x + 18, cena.heroi.y);
    goblin.lutador.estado = 'perseguindo';
    cena.direcao = { x: 1, y: 0 };
    Object.assign(cena.atributos, { dano: 20, critico: 0 });
  });
  const golpear = () => page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    cena.mirar = () => ({ direcao: { x: 1, y: 0 } });
    const sorteio = Math.random;
    Math.random = () => 0.1; // defende
    cena.atacar();
    Math.random = sorteio;
    const { lutador, escudo } = window.goblin;
    return { vida: lutador.vida, escudo: lutador.escudo, desenho: escudo?.frame.name };
  });
  const por = (mudancas) => page.evaluate((m) => {
    Object.assign(window.goblin.lutador, { estado: 'perseguindo', defendeEm: 0, golpesVistos: 0 }, m);
  }, mudancas);
  const contar = (nome) => page.evaluate((n) => (
    window.jogo.scene.getScene('jogo').children.list.filter((o) => o.frame?.name.startsWith(n)).length
  ), nome);
  expect(await golpear()).toEqual({ vida: 80, escudo: 110, desenho: 'escudo-0' });
  await avancar(page, 80);
  expect(await contar('impacto')).toBe(1); // o clarão, quando o escudo encontra a espada
  await avancar(page, 600);
  // As animações da Phaser seguem o relógio de verdade, não o do teste.
  const some = (nome) => expect.poll(async () => { await avancar(page, 10); return contar(nome); }, { intervals: [15], timeout: 20_000 }).toBe(0);
  await some('impacto');
  await page.evaluate(() => { window.goblin.lutador.defendeEm = window.jogo.scene.getScene('jogo').agora + 100; });
  expect(await golpear()).toEqual({ vida: 60, escudo: 110, desenho: 'escudo-0' }); // ainda não pode defender de novo
  await por({ escudo: 80 });
  expect(await golpear()).toEqual({ vida: 60, escudo: 60, desenho: 'escudo-1' });

  // Três golpes seguidos: fica em guarda e defende tudo.
  await por({ golpesVistos: 2 });
  for (const escudo of [40, 20]) {
    expect(await golpear()).toEqual({ vida: 60, escudo, desenho: 'escudo-1' });
    expect(await page.evaluate(() => window.goblin.lutador.estado)).toBe('guarda');
    await avancar(page, 600);
  }
  // Quebrar durante o "!" de um golpe de escudo também funciona, e os pedaços caem e depois somem.
  await page.evaluate(() => { window.goblin.golpeDeEscudo = true; });
  expect(await golpear()).toEqual({ vida: 60, escudo: 0, desenho: undefined });
  expect(await contar('destroco')).toBe(6);
  await some('destroco');

  // Golpe de escudo de verdade, com o sorteio do atordoamento a favor do goblin.
  await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    delete cena.atualizarGoblins; // volta a pensar
    const goblin = cena.criarGoblin({ x: cena.heroi.x + 16, y: cena.heroi.y + 4 }, { arma: 'punho', escudo: true }, true);
    window.outro = goblin;
    cena.goblins.splice(0, cena.goblins.length, goblin);
    window.sorteio = Math.random;
    Math.random = () => 0.1;
  });
  for (let i = 0; i < 60 && await page.evaluate(() => window.outro.lutador.escudo) === 130; i++) await avancar(page, 20);
  const atordoado = await page.evaluate(() => {
    Math.random = window.sorteio;
    const cena = window.jogo.scene.getScene('jogo');
    cena.goblins.length = 0; // sem outro golpe no meio
    cena.entrada.direcao = () => ({ x: -1, y: 0 });
    window.x = cena.heroi.x;
    return { escudo: window.outro.lutador.escudo, vida: cena.heroi.lutador.vida, estrelas: cena.tonto.visible };
  });
  expect(atordoado).toEqual({ escudo: 120, vida: 105, estrelas: true });
  const andou = () => page.evaluate(() => window.x - window.jogo.scene.getScene('jogo').heroi.x);
  await avancar(page, 700);
  expect(await andou()).toBeLessThan(1);
  await avancar(page, 300);
  expect(await andou()).toBeGreaterThan(5);
  expect(erros).toEqual([]);
});

test('quem segura Atacar contra um goblin em guarda leva o contra-golpe; quem para, não', async ({ page }) => {
  const erros = await abrir(page);
  await tocar(botao(page, 'Jogar'));
  await page.evaluate(() => {
    const { jogo } = window;
    jogo.loop.stop();
    window.tempo = performance.now();
    const cena = jogo.scene.getScene('jogo');
    window.sorteio = Math.random;
    // Monta um goblin com escudo à direita, já defendendo, e anota o que ele faz.
    window.montar = (arma) => {
      cena.goblins.splice(0).forEach((g) => { g.lutador.vida = 0; g.setVisible(false); g.arma.destroy(); g.escudo?.destroy(); g.sombra.destroy(); });
      const goblin = cena.criarGoblin({ x: cena.heroi.x + 18, y: cena.heroi.y + 4 }, { arma, escudo: true }, true);
      cena.goblins.push(goblin);
      goblin.lutador.escudo = 1000;
      cena.heroi.lutador.vida = 100;
      cena.direcao = { x: 1, y: 0 };
      window.goblin = goblin;
    };
    window.andar = (ms, sorteio) => {
      const visto = { golpes: [], danos: [], aviso: 0, atordoou: 0 };
      const { lutador } = cena.heroi;
      Math.random = () => sorteio;
      for (let i = 0; i < ms / 10; i++) {
        const antes = { vida: lutador.vida, proximo: cena.proximoAtaque, ate: cena.atordoamento.ate };
        jogo.step(window.tempo += 10, 10);
        if (cena.proximoAtaque !== antes.proximo) visto.golpes.push(cena.agora);
        if (lutador.vida < antes.vida) visto.danos.push([antes.vida - lutador.vida, cena.agora]);
        if (cena.atordoamento.ate !== antes.ate) visto.atordoou++;
        if (window.goblin.lutador.contra?.avisou) visto.aviso += 10;
      }
      Math.random = window.sorteio;
      return visto;
    };
    window.montar('punho');
  });
  const { toque, x, y } = await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    const { worldView: v, zoom } = cena.cameras.main;
    const caixa = document.getElementById('atacar').getBoundingClientRect();
    const deToque = document.body.classList.contains('toque');
    return deToque
      ? { toque: true, x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 }
      : { toque: false, x: (window.goblin.x - v.x) * zoom, y: (window.goblin.y - v.y) * zoom };
  });
  const cdp = toque && await page.context().newCDPSession(page);
  const apertar = async () => {
    if (toque) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    else { await page.mouse.move(x, y); await page.mouse.down(); }
  };
  const soltar = async () => {
    if (toque) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    else await page.mouse.up();
  };
  const andar = (ms, sorteio) => page.evaluate(([a, b]) => window.andar(a, b), [ms, sorteio]);

  // Segurando, com o sorteio sempre no escudo: o golpe dele sai junto com o do herói e atordoa.
  await andar(600, 0.1);
  await page.evaluate(() => { window.jogo.scene.getScene('jogo').heroi.lutador.vida = 100; });
  await apertar();
  const comEscudo = await andar(2500, 0.1);
  const deEscudo = comEscudo.danos.filter(([dano]) => dano < 10);
  expect(deEscudo.length).toBeGreaterThan(0);
  expect(deEscudo[0][0]).toBe(5);
  expect(comEscudo.golpes).toContain(deEscudo[0][1]);
  expect(comEscudo.atordoou).toBeGreaterThan(0);
  expect(comEscudo.aviso).toBeLessThanOrEqual(170 * deEscudo.length);
  await soltar();

  // Com a arma: o dano de sempre.
  await page.evaluate(() => window.montar('faca'));
  await andar(600, 0.1);
  await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    cena.heroi.lutador.vida = 100;
    cena.heroi.lutador.protegidoAte = 0;
    window.goblin.lutador.golpesVistos = 2; // o próximo já o põe em guarda
    window.goblin.lutador.ultimoVisto = cena.agora;
    window.goblin.lutador.estado = 'perseguindo';
  });
  await apertar();
  // 0,49 passa na chance de responder; o tipo sai do mesmo número, então aqui ele é trocado para a arma.
  await page.evaluate(() => { window.jogo.scene.getScene('jogo').atualizarGoblins = ((f) => function atualizar() {
    const { contra } = window.goblin.lutador;
    if (contra?.comEscudo && !contra.avisou) contra.comEscudo = false;
    f.call(this);
  })(window.jogo.scene.getScene('jogo').atualizarGoblins); });
  const comArma = await andar(900, 0.45);
  expect(comArma.danos.map(([dano]) => dano)).toEqual([25]);
  expect(await page.evaluate(() => window.goblin.lutador.estado)).toBe('guarda');
  await soltar();

  // O ataque normal com a mão, fora da guarda.
  await page.evaluate(() => window.montar('punho'));
  expect((await andar(2500, 0.9)).danos[0][0]).toBe(10);

  // Dois golpes e uma pausa de 1 s: nenhum contra-golpe.
  await page.evaluate(() => window.montar('punho'));
  await andar(600, 0.1);
  let avisos = 0;
  for (let i = 0; i < 3; i++) {
    await apertar();
    avisos += (await andar(650, 0.1)).aviso;
    await soltar();
    avisos += (await andar(1000, 0.1)).aviso;
  }
  expect(avisos).toBe(0);
  expect(erros).toEqual([]);
});

test('o herói não atravessa o goblin, mas dá a volta nele', async ({ page }) => {
  await abrir(page);
  await tocar(botao(page, 'Jogar'));
  await pararRelogio(page);
  const andar = (dy) => page.evaluate((desvio) => {
    const cena = window.jogo.scene.getScene('jogo');
    const [goblin] = cena.goblins;
    cena.heroi.body.reset(18.5 * 16, 14.5 * 16);
    goblin.body.reset(18.5 * 16 + 30, 14.5 * 16 + desvio);
    goblin.setVelocity(0, 0);
    cena.entrada.direcao = () => ({ x: 1, y: 0 });
    let menor = Infinity;
    for (let i = 0; i < 90; i++) {
      window.jogo.step(window.tempo += 10, 10);
      menor = Math.min(menor, Math.hypot(goblin.x - cena.heroi.x, goblin.y - cena.heroi.y));
    }
    return { passou: cena.heroi.x > goblin.x, encostou: menor < 11, atravessou: menor < 9.5 };
  }, dy);
  expect(await andar(0)).toEqual({ passou: false, encostou: true, atravessou: false });
  expect(await andar(9)).toEqual({ passou: true, encostou: true, atravessou: false });
});

test('golpe pelas costas fere o goblin em guarda', async ({ page }) => {
  await abrir(page);
  await tocar(botao(page, 'Jogar'));
  await pararRelogio(page);
  const golpear = (virado, ha) => page.evaluate(([direcao, tempo]) => {
    const cena = window.jogo.scene.getScene('jogo');
    const goblin = cena.goblins.find((g) => g.escudo);
    goblin.body.reset(cena.heroi.x + 18, cena.heroi.y);
    cena.mirar = () => ({ direcao: { x: 1, y: 0 } });
    cena.animar(goblin, false, { x: 1, y: 0 }); // de costas para o herói
    cena.agora += 1000;
    if (direcao) cena.animar(goblin, false, { x: -1, y: 0 });
    cena.agora += tempo;
    Object.assign(goblin.lutador, { vida: 80, escudo: 130, estado: 'guarda', ate: cena.agora + 1000, protegidoAte: 0 });
    Object.assign(cena.atributos, { dano: 20, critico: 0 });
    cena.atacar();
    return [goblin.lutador.vida, goblin.lutador.escudo];
  }, [virado, ha]);
  expect(await golpear(false, 0)).toEqual([60, 130]);
  expect(await golpear(true, 400)).toEqual([60, 130]); // virou em cima da hora
  expect(await golpear(true, 510)).toEqual([80, 110]);
});

test('sair do jogo pausa a partida, que só continua com um toque', async ({ page }) => {
  const erros = await abrir(page);
  const sair = () => page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
  });
  await sair();
  await expect(botao(page, 'Jogar')).toBeVisible(); // na tela inicial, nada muda
  await tocar(botao(page, 'Jogar'));
  const parado = () => page.evaluate(() => window.jogo.scene.isPaused('jogo'));
  await sair();
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await expect.poll(parado).toBe(true); // a pausa vale a partir da imagem seguinte
  await tocar(botao(page, 'Continuar'));
  await expect.poll(parado).toBe(false);
  await page.evaluate(() => window.dispatchEvent(new Event('blur'))); // outra janela por cima, no PC
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await tocar(botao(page, 'Continuar'));
  // Com o menu do personagem aberto, a partida já está parada: o menu continua lá.
  await tocar(page.locator('#abrir-personagem'));
  await sair();
  await expect(page.locator('#personagem')).toBeVisible();
  await expect(page.locator('#painel')).toBeHidden();
  expect(erros).toEqual([]);
});

test('o escudo fica no braço em todas as direções, e em guarda o goblin anda 10% mais devagar', async ({ page }) => {
  const erros = await abrir(page);
  await tocar(botao(page, 'Jogar'));
  await pararRelogio(page);
  const medidas = await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    const goblin = cena.goblins.find((g) => g.escudo && g.nomeArma === 'punho');
    const lados = [[0, 1], [1, 0], [-1, 0], [0, -1]].map(([x, y]) => {
      cena.animar(goblin, false, { x, y });
      goblin.mira = Math.atan2(y, x);
      let maior = 0;
      goblin.golpeDeEscudo = true;
      for (let i = 0; i <= 20; i++) {
        goblin.golpeAte = cena.agora + i * 12;
        cena.posicionarEscudo(goblin);
        maior = Math.max(maior, Math.hypot(goblin.escudo.x - goblin.x, goblin.escudo.y - goblin.y));
      }
      goblin.golpeAte = 0;
      goblin.golpeDeEscudo = false;
      cena.posicionarEscudo(goblin);
      const { x: andando } = goblin.escudo;
      goblin.lutador.estado = 'guarda';
      cena.agora += 600; // já virado há tempo bastante para defender
      cena.posicionarEscudo(goblin);
      const guarda = [Math.abs(goblin.escudo.x - goblin.x), goblin.escudo.y - goblin.y];
      goblin.lutador.estado = 'perseguindo';
      return { lado: goblin.lado, naFrente: goblin.escudo.depth > goblin.depth, dx: andando - goblin.x, maior, guarda };
    });
    const rapidez = (estado) => {
      goblin.lutador.estado = estado;
      goblin.defesaAte = 0;
      const de = { x: cena.heroi.x + 100, y: cena.heroi.y + 4 };
      goblin.body.reset(de.x, de.y - 4);
      cena.moverGoblin(goblin, de, { x: cena.heroi.x, y: cena.heroi.y + 4 });
      return goblin.body.velocity.length();
    };
    return { lados, parte: rapidez('guarda') / rapidez('perseguindo') };
  });
  expect(medidas.lados.map(({ lado, naFrente }) => [lado, naFrente])).toEqual([
    ['frente', true], ['lado', true], ['lado', true], ['costas', false],
  ]);
  expect(medidas.lados.map(({ guarda }) => guarda)).toEqual([[0.5, 4], [5, 1], [5, 1], [5, 1]]);
  expect(medidas.lados[1].dx).toBeGreaterThan(0); // para onde ele olha
  expect(medidas.lados[2].dx).toBeLessThan(0);
  for (const { maior } of medidas.lados) expect(maior).toBeLessThan(9);
  expect(medidas.parte).toBeCloseTo(0.9, 2);
  expect(erros).toEqual([]);
});

const lerHeroi = (page) => page.evaluate(() => {
  const { atributos, heroi, agora, fase, personagem } = window.jogo.scene.getScene('jogo');
  const { vida, vidaMaxima } = heroi.lutador;
  return { ...atributos, vida, vidaMaxima, agora, fase, status: { ...personagem.status } };
});
const subirPara = (page, nivel) => page.evaluate((n) => {
  const cena = window.jogo.scene.getScene('jogo');
  cena.atualizarGoblins = () => {};
  cena.personagem.nivel = cena.nivelNaHud = n;
  cena.mostrarXp();
  cena.menu.marcarPontos();
}, nivel);

test('menu do personagem: abre, pausa, distribui pontos e fecha', async ({ page }) => {
  const erros = await abrir(page);
  await expect(page.locator('#abrir-personagem')).toBeHidden(); // só na partida
  await page.keyboard.press('i');
  await expect(page.locator('#personagem')).toBeHidden();
  await tocar(botao(page, 'Jogar'));
  await subirPara(page, 2);
  const abridor = page.locator('#abrir-personagem');
  await expect(abridor).toHaveClass(/com-pontos/);
  await tocar(abridor);
  await expect(page.locator('#personagem')).toBeVisible();
  const { agora } = await lerHeroi(page);
  await page.waitForTimeout(200);
  expect((await lerHeroi(page)).agora).toBe(agora); // parado

  const linha = (nome) => page.locator(`[data-status="${nome}"]`);
  const mais = (nome) => linha(nome).locator('.mais');
  const menos = (nome) => linha(nome).locator('.menos');
  await expect(page.locator('#pontos-livres')).toHaveText('3');
  await expect(menos('forca')).toBeDisabled();
  await expect(botao(page, 'Confirmar')).toBeDisabled();
  await tocar(mais('forca'));
  await tocar(mais('forca'));
  await expect(linha('forca').locator('.efeito')).toHaveText('Dano 26 → 30');
  await tocar(menos('forca'));
  await tocar(mais('constituicao'));
  await tocar(mais('agilidade'));
  await expect(page.locator('#pontos-livres')).toHaveText('0');
  await expect(mais('sorte')).toBeDisabled();
  expect(await lerHeroi(page)).toMatchObject({ dano: 26, vidaMaxima: 115 }); // ainda não vale
  await tocar(botao(page, 'Confirmar'));
  expect(await lerHeroi(page)).toMatchObject({ dano: 28, vidaMaxima: 118, vida: 118 });
  await expect(menos('forca')).toBeDisabled(); // confirmado não volta
  await expect(abridor).not.toHaveClass(/com-pontos/);
  await expect(page.locator('#vida-texto')).toHaveText('118 / 118');

  await tocar(page.getByRole('button', { name: 'Fechar' }));
  await expect(page.locator('#personagem')).toBeHidden();
  await expect.poll(async () => (await lerHeroi(page)).agora).toBeGreaterThan(agora);

  // Pelo teclado: I abre e fecha; Esc fecha sem abrir a pausa.
  await page.keyboard.press('i');
  await expect(page.locator('#personagem')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#personagem')).toBeHidden();
  await expect(page.locator('#painel')).toBeHidden();
  await page.keyboard.press('i');
  await page.keyboard.press('i');
  await expect(page.locator('#personagem')).toBeHidden();
  expect((await lerHeroi(page)).fase).toBe('jogando');
  expect(erros).toEqual([]);
});

test('mais Força dá mais dano no goblin, o crítico dobra, e uma partida nova recomeça os status', async ({ page }) => {
  await abrir(page);
  await tocar(botao(page, 'Jogar'));
  await pararRelogio(page);
  const golpear = (sorteio) => page.evaluate((valor) => {
    const cena = window.jogo.scene.getScene('jogo');
    const goblin = cena.goblins.find((g) => !g.escudo);
    goblin.body.reset(cena.heroi.x + 18, cena.heroi.y);
    goblin.lutador.vida = 80;
    cena.mirar = () => ({ direcao: { x: 1, y: 0 } });
    const antes = Math.random;
    Math.random = () => valor;
    cena.atacar();
    Math.random = antes;
    return 80 - goblin.lutador.vida;
  }, sorteio);
  await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    cena.personagem.nivel = 2;
    cena.personagem.status.forca = 3;
    cena.atualizarAtributos();
  });
  await avancar(page, 20);
  expect(await golpear(0.5)).toBe(32);
  await avancar(page, 700);
  expect(await golpear(0.01)).toBe(64);
  await page.evaluate(() => window.jogo.scene.getScene('jogo').scene.restart());
  await avancar(page, 50);
  expect(await lerHeroi(page)).toMatchObject({ dano: 26, status: { forca: 0 } });
});

// Com os itens iniciais todos na mochila.
const guardarItens = (page) => page.evaluate(() => {
  const cena = window.jogo.scene.getScene('jogo');
  const { mochila, equipados } = cena.personagem;
  ['arma', 'escudo', 'cabeca', 'anel1'].forEach((espaco, i) => { mochila[i] = equipados[espaco]; equipados[espaco] = null; });
  cena.atualizarAtributos();
});
const abrirInventario = async (page) => {
  const erros = await abrir(page);
  await tocar(botao(page, 'Jogar'));
  await page.evaluate(() => { window.jogo.scene.getScene('jogo').atualizarGoblins = () => {}; });
  await guardarItens(page);
  await tocar(page.locator('#abrir-personagem'));
  await tocar(page.getByRole('tab', { name: 'Inventário' }));
  return erros;
};
// A vida e o dano da partida só se atualizam ao fechar o menu ou ao abrir a guia Status.
const reabrirInventario = async (page) => {
  await tocar(page.getByRole('button', { name: 'Fechar' }));
  const heroi = await lerHeroi(page);
  await tocar(page.locator('#abrir-personagem'));
  await expect(page.getByRole('tab', { name: 'Inventário' })).toHaveAttribute('aria-selected', 'true');
  return heroi;
};
const casa = (page, nome) => page.getByRole('button', { name: nome, exact: true });
const lerItens = (page) => page.evaluate(() => {
  const { mochila, equipados } = window.jogo.scene.getScene('jogo').personagem;
  return { mochila: mochila.filter(Boolean), usando: Object.values(equipados).filter(Boolean) };
});
const meio = async (alvo) => {
  const { x, y, width, height } = await alvo.boundingBox();
  return { x: x + width / 2, y: y + height / 2 };
};

test('inventário: equipa e desequipa com dois toques, e recusa o espaço errado', async ({ page }) => {
  await abrirInventario(page);
  await tocar(casa(page, 'Mochila 1: Espada'));
  await expect(page.locator('#faixa')).toContainText('Dano +10');
  await tocar(casa(page, 'Cabeça: vazio'));
  await expect(page.locator('#dica')).toHaveText('Espada não vai em Cabeça');
  expect((await lerItens(page)).usando).toEqual([]);
  await tocar(casa(page, 'Arma: vazio'));
  await expect(casa(page, 'Arma: Espada')).toBeVisible();
  await expect(page.locator('#totais .numero').first()).toHaveText('26'); // no inventário, na hora
  expect(await reabrirInventario(page)).toMatchObject({ dano: 26 });

  // Com o capacete, a vida mantém a proporção: metade continua metade, e pôr e tirar não cura.
  await page.evaluate(() => { window.jogo.scene.getScene('jogo').heroi.lutador.vida = 50; });
  await tocar(casa(page, 'Mochila 3: Capacete'));
  await tocar(casa(page, 'Cabeça: vazio'));
  expect(await reabrirInventario(page)).toMatchObject({ vidaMaxima: 106, vida: 53 });
  await tocar(casa(page, 'Cabeça: Capacete'));
  await tocar(casa(page, 'Mochila 20: vazio'));
  await expect(casa(page, 'Mochila 20: Capacete')).toBeVisible();
  expect(await reabrirInventario(page)).toMatchObject({ vidaMaxima: 100, vida: 50 });

  // Cheio: avisa e não desequipa.
  await page.evaluate(() => {
    const { mochila } = window.jogo.scene.getScene('jogo').personagem;
    mochila.forEach((item, i) => { mochila[i] = item ?? 'anel'; });
  });
  await tocar(casa(page, 'Arma: Espada'));
  await expect(page.locator('#dica')).toHaveText('Inventário cheio');
  await tocar(page.locator('#mochila .casa').nth(1));
  await expect(page.locator('#dica')).toHaveText('Inventário cheio');
  await expect(casa(page, 'Arma: Espada')).toBeVisible();
});

test('equipar item que muda a vida máxima ajusta a barra sem animar; dano de verdade continua animado', async ({ page }) => {
  await abrirInventario(page);
  await page.evaluate(() => {
    window.animacoes = [];
    document.querySelector('#vida').addEventListener('transitionrun', ({ target }) => window.animacoes.push(target.id));
    const animar = Element.prototype.animate;
    Element.prototype.animate = function (...dados) {
      if (['vida', 'coracao'].includes(this.id)) window.animacoes.push(this.id);
      return animar.apply(this, dados);
    };
    const cena = window.jogo.scene.getScene('jogo');
    cena.heroi.lutador.vida = 50;
    cena.interface.mostrarVida(50, 100);
  });
  const lerAnimacoes = async () => {
    await page.waitForTimeout(100);
    return page.evaluate(() => window.animacoes.splice(0).toSorted());
  };
  const dano = ['coracao', 'vida', 'vida-cheia', 'vida-rastro'];
  expect(await lerAnimacoes()).toEqual(dano);
  await page.waitForTimeout(800); // a barra termina de encolher

  await tocar(casa(page, 'Mochila 3: Capacete'));
  await tocar(casa(page, 'Cabeça: vazio'));
  await reabrirInventario(page);
  await expect(page.locator('#vida')).toHaveAttribute('aria-valuemax', '106');
  expect(await lerAnimacoes()).toEqual([]);
  await tocar(casa(page, 'Cabeça: Capacete'));
  await tocar(casa(page, 'Mochila 20: vazio'));
  await reabrirInventario(page);
  await expect(page.locator('#vida')).toHaveAttribute('aria-valuemax', '100');
  expect(await lerAnimacoes()).toEqual([]);

  await page.evaluate(() => window.jogo.scene.getScene('jogo').ferirHeroi(10));
  expect(await lerAnimacoes()).toEqual(dano);
});

test('inventário: arrastar equipa e desequipa, e um arraste cortado devolve o item', async ({ page }, { project }) => {
  await abrirInventario(page);
  const toque = project.name !== 'pc';
  const cdp = toque && await page.context().newCDPSession(page);
  const dedo = (type, ponto) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: ponto ? [ponto] : [] });
  const comecar = async (de, para) => {
    const [a, b] = [await meio(de), await meio(para)];
    if (toque) {
      await dedo('touchStart', a);
      for (const parte of [0.3, 0.7, 1]) await dedo('touchMove', { x: a.x + (b.x - a.x) * parte, y: a.y + (b.y - a.y) * parte });
    } else {
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move(b.x, b.y, { steps: 5 });
    }
    await expect(page.locator('.fantasma')).toBeVisible();
  };
  const soltar = () => (toque ? dedo('touchEnd') : page.mouse.up());

  await comecar(casa(page, 'Mochila 1: Espada'), casa(page, 'Arma: vazio'));
  await soltar();
  await expect(casa(page, 'Arma: Espada')).toBeVisible();
  await expect(page.locator('.fantasma')).toHaveCount(0);
  expect(await reabrirInventario(page)).toMatchObject({ dano: 26 });

  await comecar(casa(page, 'Mochila 2: Escudo de madeira'), casa(page, 'Pernas: vazio'));
  await soltar();
  await expect(casa(page, 'Mochila 2: Escudo de madeira')).toBeVisible(); // espaço errado
  await tocar(casa(page, 'Mochila 2: Escudo de madeira')); // tira a escolha

  await comecar(casa(page, 'Mochila 4: Anel'), casa(page, 'Mochila 20: vazio'));
  if (toque) await dedo('touchCancel');
  else await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(page.locator('.fantasma')).toHaveCount(0);
  await expect(casa(page, 'Mochila 4: Anel')).toBeVisible();
  if (!toque) await page.mouse.up();

  await comecar(casa(page, 'Arma: Espada'), page.locator('#mochila .casa').nth(12));
  await soltar();
  await expect(casa(page, 'Arma: vazio')).toBeVisible();
  const { mochila, usando } = await lerItens(page);
  expect(mochila.toSorted()).toEqual(['anel', 'capacete', 'escudoDeMadeira', 'espada']);
  expect(usando).toEqual([]);
  expect(await reabrirInventario(page)).toMatchObject({ dano: 16 }); // sem arma, socos
});

test('inventário: ao arrastar, a moldura fica no espaço certo, sem medir a página a cada movimento', async ({ page }, { project }) => {
  const erros = await abrirInventario(page);
  const toque = project.name !== 'pc';
  const acima = toque ? 40 : 0;
  const cdp = toque && await page.context().newCDPSession(page);
  const dedo = (type, ponto) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: ponto ? [ponto] : [] });
  const pegar = async ({ x, y }) => {
    if (toque) return dedo('touchStart', { x, y });
    await page.mouse.move(x, y);
    return page.mouse.down();
  };
  const mover = ({ x, y }) => (toque ? dedo('touchMove', { x, y: y + acima }) : page.mouse.move(x, y));
  const soltar = () => (toque ? dedo('touchEnd') : page.mouse.up());
  const moldura = page.locator('.moldura-alvo');
  const conferir = async (alvo, opacidade) => {
    await expect(moldura).toHaveCSS('opacity', opacidade);
    await expect.poll(async () => {
      const [a, b] = [await moldura.boundingBox(), await alvo.boundingBox()];
      return Math.max(...['x', 'y', 'width', 'height'].map((lado) => Math.abs(a[lado] - b[lado])));
    }).toBeLessThan(0.6);
  };
  const espada = casa(page, 'Mochila 1: Espada');
  const arma = casa(page, 'Arma: vazio');
  const pernas = casa(page, 'Pernas: vazio');
  const fora = { x: 3, y: 3 };

  const telas = toque ? [[412, 839], [567, 1120], [1197, 485], [839, 412]] : [[1280, 720], [1920, 1080], [1920, 885]];
  for (const [width, height] of telas) {
    await page.setViewportSize({ width, height });
    await espada.scrollIntoViewIfNeeded();
    await pegar(await meio(espada));
    await mover(await meio(casa(page, 'Mochila 7: vazio')));
    await conferir(casa(page, 'Mochila 7: vazio'), '1');
    await page.evaluate(() => {
      window.medidas = 0;
      for (const [dono, nome] of [[window, 'getComputedStyle'], [document, 'elementFromPoint'], [Element.prototype, 'getBoundingClientRect']]) {
        const original = dono[nome];
        dono[nome] = function (...dados) { window.medidas++; return original.apply(this, dados); };
        window.desfazer = [...(window.desfazer ?? []), () => { dono[nome] = original; }];
      }
    });
    const [naArma, nasPernas] = [await meio(arma), await meio(pernas)];
    await page.evaluate(() => { window.medidas = 0; });
    await mover(naArma);
    await mover(nasPernas);
    await mover(naArma);
    await expect(page.locator('.fantasma')).toBeVisible();
    expect(await page.evaluate(() => window.medidas)).toBeLessThanOrEqual(1); // a do próprio teste
    await page.evaluate(() => window.desfazer.splice(0).forEach((desfaz) => desfaz()));
    await conferir(arma, '1');
    await mover(nasPernas);
    await conferir(pernas, '0.7'); // ali não serve
    await mover(fora);
    await expect(moldura).toHaveCSS('opacity', '0');
    await soltar();
    await expect(moldura).toHaveCount(0);
    await expect(espada).toBeVisible();
  }

  // A tela muda de tamanho no meio do arraste.
  await pegar(await meio(espada));
  await mover(await meio(arma));
  const [width, height] = telas[0];
  await page.setViewportSize({ width, height });
  const depois = await meio(arma);
  await mover(depois);
  await conferir(arma, '1');
  if (!toque) {
    // Janela baixa: a roda do mouse rola o menu com o item na mão.
    await page.setViewportSize({ width: 1280, height: 300 });
    const rolagem = () => page.locator('#personagem').evaluate((janela) => janela.scrollTop);
    await mover(await meio(casa(page, 'Mochila 7: vazio')));
    const antes = await rolagem();
    await page.mouse.wheel(0, antes ? -60 : 60);
    await expect.poll(rolagem).not.toBe(antes);
    await mover(await meio(arma));
    await conferir(arma, '1');
  }
  await soltar();
  await expect(casa(page, 'Arma: Espada')).toBeVisible();
  await expect(moldura).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('trocar itens só atualiza a partida uma vez, ao abrir a guia Status ou ao fechar o menu', async ({ page }) => {
  const erros = await abrirInventario(page);
  await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    cena.personagem.nivel = 2;
    cena.heroi.lutador.vida = 50;
    window.vezes = 0;
    const atualizar = cena.atualizarAtributos;
    cena.atualizarAtributos = function (...dados) { window.vezes++; return atualizar.apply(this, dados); };
  });
  const vezes = () => page.evaluate(() => window.vezes);
  const guia = (name) => page.getByRole('tab', { name });
  const efeito = (nome) => page.locator(`[data-status="${nome}"] .efeito`);
  await tocar(casa(page, 'Mochila 1: Espada'));
  await tocar(casa(page, 'Arma: vazio'));
  await tocar(casa(page, 'Mochila 3: Capacete'));
  await tocar(casa(page, 'Cabeça: vazio'));
  expect(await vezes()).toBe(0);
  await tocar(guia('Status'));
  await expect(efeito('forca')).toHaveText('Dano 26');
  await expect(efeito('constituicao')).toHaveText('Vida 106');
  expect(await lerHeroi(page)).toMatchObject({ dano: 26, vidaMaxima: 106, vida: 53 });
  expect(await vezes()).toBe(1);

  // Um ponto em Constituição enche a vida que acrescenta, em cima da que veio com o capacete.
  await tocar(page.locator('[data-status="constituicao"] .mais'));
  await tocar(botao(page, 'Confirmar'));
  expect(await lerHeroi(page)).toMatchObject({ vidaMaxima: 109, vida: 56 });

  // Pelo teclado, a guia também se atualiza. Tirar e pôr antes de fechar não muda nada.
  await tocar(guia('Inventário'));
  await tocar(casa(page, 'Cabeça: Capacete'));
  await tocar(casa(page, 'Mochila 20: vazio'));
  await guia('Inventário').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(efeito('constituicao')).toHaveText('Vida 103');
  await tocar(guia('Inventário'));
  await tocar(casa(page, 'Mochila 20: Capacete'));
  await tocar(casa(page, 'Cabeça: vazio'));
  await tocar(casa(page, 'Cabeça: Capacete'));
  await tocar(casa(page, 'Mochila 20: vazio'));
  const antes = await lerHeroi(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('#personagem')).toBeHidden();
  const { dano, vida, vidaMaxima } = await lerHeroi(page);
  expect({ dano, vida, vidaMaxima }).toEqual({ dano: 26, vida: antes.vida, vidaMaxima: 103 });
  await expect(page.locator('#vida')).toHaveAttribute('aria-valuemax', '103');
  expect(erros).toEqual([]);
});

test('com o menu do personagem aberto, o mapa não é redesenhado à toa, e o fundo e o FPS continuam certos', async ({ page }, { project }) => {
  const erros = await abrirInventario(page);
  await page.evaluate(() => {
    window.desenhos = 0;
    window.jogo.events.on('postrender', () => {
      window.desenhos++;
      const { gl } = window.jogo.renderer; // a cor do centro só pode ser lida logo depois do desenho
      const cor = new Uint8Array(4);
      gl.readPixels(gl.drawingBufferWidth / 2, gl.drawingBufferHeight / 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, cor);
      window.cor = [...cor];
    });
  });
  const desenhos = () => page.evaluate(() => window.desenhos);
  const { agora } = await lerHeroi(page);
  await page.locator('#fps').evaluate((el) => { el.textContent = ''; });
  await expect(page.locator('#fps')).toHaveText(/^[1-9]\d* FPS$/); // continua medindo, e nunca zero
  expect(await desenhos()).toBe(0);

  // Mudar o tamanho da tela ou voltar de outra aba refaz o fundo, sem andar com a partida.
  const { width, height } = page.viewportSize();
  await page.setViewportSize({ width: height, height: width });
  await expect.poll(desenhos).toBeGreaterThan(0);
  const lerGirada = () => page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    const { worldView, midPoint, width: largura, height: altura } = cena.cameras.main;
    const { x, y } = cena.heroi;
    const { base } = window.jogo.scene.getScene('direcional');
    return { x: x - midPoint.x, y: y - midPoint.y, dentro: worldView.contains(x, y), largura, altura, direcional: base.visible && base.y };
  });
  // No celular simulado, a página às vezes avisa da mudança uma vez ainda com o tamanho antigo.
  await expect.poll(lerGirada).toMatchObject({ dentro: true, largura: height, altura: width });
  const girada = await lerGirada();
  expect(Math.abs(girada.x)).toBeLessThan(1);
  if (project.name !== 'pc') expect(girada.direcional).toBe(width - 84);
  expect((await page.evaluate(() => window.cor)).slice(0, 3)).not.toEqual([0, 0, 0]);
  const antes = await desenhos();
  await page.evaluate(() => window.jogo.events.emit('visible'));
  expect(await desenhos()).toBe(antes + 1);
  await page.waitForTimeout(200);
  expect(await desenhos()).toBe(antes + 1);
  expect((await lerHeroi(page)).agora).toBe(agora);

  await tocar(page.getByRole('button', { name: 'Fechar' }));
  await expect.poll(async () => (await lerHeroi(page)).agora).toBeGreaterThan(agora);
  expect(erros).toEqual([]);
});

test('o menu do personagem cabe na tela, com alvos grandes para o dedo', async ({ page }) => {
  await abrirInventario(page);
  for (const [width, height] of [[1197, 485], [567, 1120], [800, 360], [360, 740]]) {
    await page.setViewportSize({ width, height });
    for (const guia of ['Status', 'Inventário']) {
      await page.getByRole('tab', { name: guia }).click();
      const { rola, pequenos } = await page.evaluate(() => {
        const menu = document.getElementById('personagem');
        return {
          rola: menu.scrollHeight > menu.clientHeight || menu.scrollWidth > menu.clientWidth,
          pequenos: [...menu.querySelectorAll('button')].map((b) => b.getBoundingClientRect())
            .filter((c) => c.width && (c.width < 47.9 || c.height < 47.9)).length,
        };
      });
      expect({ rola, pequenos }, `${guia} em ${width}x${height}`).toEqual({ rola: false, pequenos: 0 });
    }
  }
});

test('resetar status: manter devolve os pontos sem curar; não manter pede confirmação', async ({ page }) => {
  const erros = await abrir(page);
  await tocar(botao(page, 'Jogar'));
  await subirPara(page, 3);
  await page.evaluate(() => { window.jogo.scene.getScene('jogo').heroi.lutador.vida = 40; });
  await tocar(page.locator('#abrir-personagem'));
  const mais = (nome) => page.locator(`[data-status="${nome}"] .mais`);
  const livres = page.locator('#pontos-livres');
  const resetar = botao(page, 'Resetar Status');
  await expect(resetar).toBeDisabled(); // nada usado ainda
  for (let i = 0; i < 4; i++) await tocar(mais('constituicao'));
  await tocar(botao(page, 'Confirmar'));
  expect(await lerHeroi(page)).toMatchObject({ vidaMaxima: 127, vida: 52 });

  // Cancelar não muda nada.
  await tocar(resetar);
  await expect(page.locator('#lista-status')).toBeHidden();
  await tocar(botao(page, 'Cancelar'));
  await expect(livres).toHaveText('2');

  // Resetar e gastar de novo, várias vezes, não cura.
  for (let vez = 0; vez < 3; vez++) {
    await tocar(resetar);
    await tocar(botao(page, 'Manter: 4 pontos para usar de novo'));
    await expect(livres).toHaveText('6');
    expect((await lerHeroi(page)).vidaMaxima).toBe(115);
    for (let i = 0; i < 4; i++) await tocar(mais('constituicao'));
    await tocar(botao(page, 'Confirmar'));
    expect(await lerHeroi(page)).toMatchObject({ vidaMaxima: 127, vida: 52 });
  }

  await tocar(resetar);
  await tocar(botao(page, 'Não manter: perder 4 pontos'));
  await expect(page.locator('#texto-reset')).toHaveText('Perder 4 pontos? Não dá para desfazer.');
  await tocar(botao(page, 'Voltar'));
  await tocar(botao(page, 'Não manter: perder 4 pontos'));
  expect((await lerHeroi(page)).status.constituicao).toBe(4); // ainda não valeu
  await page.keyboard.press('Escape'); // fechar o menu desiste
  await tocar(page.locator('#abrir-personagem'));
  await expect(page.locator('#lista-status')).toBeVisible();
  await tocar(resetar);
  await tocar(botao(page, 'Não manter: perder 4 pontos'));
  await page.locator('#reset-perder').evaluate((alvo) => alvo.click()); // o segundo toque de um toque duplo não vale
  expect((await lerHeroi(page)).status.constituicao).toBe(4);
  await page.waitForTimeout(550);
  await tocar(botao(page, 'Sim, perder 4 pontos'));
  await expect(livres).toHaveText('2');
  expect(await lerHeroi(page)).toMatchObject({ vidaMaxima: 115, status: { constituicao: 0 } });
  await expect(resetar).toBeDisabled();
  expect(erros).toEqual([]);
});

test('o Status separa os pontos do jogador do bônus dos itens, e o rosto acompanha o capacete', async ({ page }) => {
  await abrir(page);
  await tocar(botao(page, 'Jogar'));
  await subirPara(page, 3);
  await tocar(page.locator('#abrir-personagem'));
  const linha = (nome) => page.locator(`[data-status="${nome}"]`);
  const ler = async (nome) => [await linha(nome).locator('.numero').textContent(), await linha(nome).locator('.bonus').textContent()];
  expect(await ler('forca')).toEqual(['0', '+10 dos itens']);
  expect(await ler('constituicao')).toEqual(['0', '+15 dos itens']);
  expect(await ler('agilidade')).toEqual(['0', '']);
  expect(await ler('sorte')).toEqual(['0', '+6% dos itens']);
  await linha('forca').locator('.mais').click();
  expect(await ler('forca')).toEqual(['1', '+10 dos itens']);
  await expect(linha('forca').locator('.efeito')).toContainText('→'); // o valor final continua somando tudo

  // O desenho do rosto, no botão e na guia.
  const rostos = () => page.evaluate(() => ['#abrir-personagem canvas', '.resumo > canvas:first-child'].map((s) => document.querySelector(s).toDataURL()));
  const com = await rostos();
  expect(com[0]).toBe(com[1]);
  await tocar(page.getByRole('tab', { name: 'Inventário' }));
  await tocar(casa(page, 'Cabeça: Capacete'));
  await tocar(casa(page, 'Mochila 1: vazio'));
  await tocar(page.getByRole('tab', { name: 'Status' })); // só aqui, ou ao fechar o menu, para não pesar ao equipar
  const sem = await rostos();
  expect(sem[0]).toBe(sem[1]);
  expect(sem[0]).not.toBe(com[0]);
  expect(await ler('constituicao')).toEqual(['0', '+9 dos itens']);
  await tocar(page.getByRole('tab', { name: 'Inventário' }));
  await tocar(casa(page, 'Mochila 1: Capacete'));
  await tocar(casa(page, 'Cabeça: vazio'));
  await tocar(page.getByRole('button', { name: 'Fechar' }));
  expect(await rostos()).toEqual(com);
});

test('o número do nível fica no centro da moeda, sem pesar para a direita', async ({ page }) => {
  await abrir(page);
  await tocar(botao(page, 'Jogar'));
  const desvios = await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    const tela = document.querySelector('#nivel');
    return Array.from({ length: 99 }, (_, i) => {
      cena.interface.mostrarXp(i + 1, 0);
      const { data, width } = tela.getContext('2d').getImageData(0, 0, tela.width, tela.height);
      let soma = 0;
      let pontos = 0;
      for (let p = 0; p < data.length; p += 4) if (data[p] === 255 && data[p + 1] === 255) { soma += (p / 4) % width; pontos++; }
      return soma / pontos - (width - 1) / 2;
    });
  });
  expect(Math.max(...desvios)).toBeLessThanOrEqual(0.5);
  expect(Math.min(...desvios)).toBeGreaterThan(-2.5);
});

test('instalar: o navegador aceita o jogo como aplicativo, e o botão ensina o caminho enquanto não há pedido', async ({ page }) => {
  const erros = await abrir(page);
  const cdp = await page.context().newCDPSession(page);
  const { errors, data } = await cdp.send('Page.getAppManifest');
  expect(errors).toEqual([]);
  expect(JSON.parse(data)).toMatchObject({ short_name: 'Skyflags RPG', display: 'standalone' });
  expect(JSON.parse(data).orientation).toBeUndefined(); // quem trava é a opção em Configurações
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  expect(installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito')).toEqual([]);

  const instalar = botao(page, 'Instalar o jogo');
  // Celular deitado: os botões ficam lado a lado, e a ajuda inteira aparece sem rolar.
  const tela = page.viewportSize();
  for (const [width, height] of [[1197, 485], [863, 360], [640, 360], [568, 320]]) {
    await page.setViewportSize({ width, height });
    const topos = [];
    for (const nome of ['Jogar', 'Configurações', 'Instalar o jogo']) topos.push((await botao(page, nome).boundingBox()).y);
    expect(new Set(topos).size, `${width}x${height}`).toBe(1);
    const ajuda = await page.locator('#painel .ajuda:visible').boundingBox();
    expect(ajuda.y + ajuda.height, `${width}x${height}`).toBeLessThanOrEqual(height);
  }
  await page.setViewportSize(tela);
  await page.evaluate(() => { // um pedido de antes, se já chegou, não atrapalha
    window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: () => { window.pediu = (window.pediu ?? 0) + 1; } }));
  });
  await tocar(instalar);
  expect(await page.evaluate(() => window.pediu)).toBe(1);
  await tocar(instalar);
  expect(await page.evaluate(() => window.pediu)).toBe(1);
  await expect(page.locator('#texto-painel')).toContainText('menu do navegador');
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  await expect(instalar).toBeHidden();
  expect(erros).toEqual([]);
});

test('no aplicativo, o botão voltar fecha o menu e pausa em vez de sair da partida', async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = (busca) => (busca.includes('display-mode') ? { matches: true } : original(busca));
  });
  await abrir(page);
  await expect(page.locator('#instalar')).toBeHidden();
  await tocar(botao(page, 'Jogar'));
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
  await tocar(botao(page, 'Continuar'));
  await tocar(page.locator('#abrir-personagem'));
  await expect(page.locator('#personagem')).toBeVisible();
  await page.goBack();
  await expect(page.locator('#personagem')).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Pausa' })).toBeVisible();
});

// Faz o site parecer ter outra versão, ou nenhuma (sem internet). A página aberta continua a mesma.
const site = async (page, versao) => {
  await page.unroute('**/');
  await page.route('**/', async (rota) => {
    if (rota.request().resourceType() !== 'fetch') return rota.continue();
    if (!versao) return rota.abort();
    const resposta = await rota.fetch();
    return rota.fulfill({ response: resposta, body: (await resposta.text()).replace(/(name="versao" content=")\w+/, `$1${versao}`) });
  });
};
const voltarAoJogo = (page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

test('versão nova: avisa só nos painéis, diz que a partida recomeça e respeita o "Depois"', async ({ page }) => {
  await page.clock.install();
  await site(page, 'abc123');
  await abrir(page);
  const aviso = page.locator('#versao-nova');
  await expect(aviso).toHaveText(/Há uma versão nova do jogo/);
  await expect(aviso.locator('.perde')).toBeHidden(); // ainda não há partida
  const tela = page.viewportSize();
  for (const [width, height] of [[1197, 485], [863, 360], [640, 360], [568, 320], [567, 1120], [360, 640], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    const faixa = await aviso.boundingBox();
    const titulo = await page.locator('#titulo-painel').boundingBox();
    // Em pé e muito pequeno, a ajuda pode ficar para quem rolar; os botões, não.
    const ultimo = await (height === 640 ? botao(page, 'Instalar o jogo') : page.locator('#painel .ajuda:visible')).boundingBox();
    const nome = `${width}x${height}`;
    expect(faixa.x, nome).toBeGreaterThanOrEqual(0);
    expect(faixa.x + faixa.width, nome).toBeLessThanOrEqual(width);
    expect(titulo.y, nome).toBeGreaterThanOrEqual(faixa.y + faixa.height);
    expect(ultimo.y + ultimo.height, nome).toBeLessThanOrEqual(height);
  }
  await page.setViewportSize(tela);

  await tocar(botao(page, 'Jogar'));
  await expect(aviso).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(aviso).toContainText('Atualizar recomeça a partida.');
  await expect(aviso.locator('.perde')).toBeVisible();
  await tocar(botao(page, 'Depois'));
  await expect(aviso).toBeHidden();
  await site(page, 'def456'); // outra versão logo depois não insiste
  await page.clock.fastForward('02:00:00');
  await voltarAoJogo(page);
  await page.waitForTimeout(300);
  await expect(aviso).toBeHidden();
  await page.clock.fastForward('05:00:00');
  await voltarAoJogo(page);
  await expect(aviso).toBeVisible();
});

test('versão nova: sem internet não mostra erro nem perde a partida, e "Atualizar" abre o jogo de novo', async ({ page }) => {
  await page.clock.install();
  const quebras = [];
  page.on('pageerror', (erro) => quebras.push(String(erro)));
  await site(page, null);
  await abrir(page);
  const aviso = page.locator('#versao-nova');
  await tocar(botao(page, 'Configurações'));
  await expect(page.locator('#versao')).toHaveText(/^Versão [0-9a-f]{6}/);
  await tocar(botao(page, 'Voltar'));
  await expect(aviso).toBeHidden();

  await site(page, 'abc123');
  await page.clock.fastForward('00:02:00');
  await voltarAoJogo(page);
  await expect(aviso).toBeVisible();
  await site(page, null);
  await page.evaluate(() => { window.mesmaPagina = true; });
  await tocar(botao(page, 'Atualizar'));
  await expect(aviso).toContainText('Não deu para atualizar');
  expect(await page.evaluate(() => window.mesmaPagina)).toBe(true);

  await site(page, 'abc123');
  await tocar(botao(page, 'Atualizar'));
  await page.waitForFunction(() => !window.mesmaPagina);
  await expect(page.getByRole('heading', { name: 'Skyflags RPG' })).toBeVisible();
  expect(quebras).toEqual([]);
});

test('atualizando: com internet lenta, a partida não volta; se falhar ou demorar, o Continuar destrava', async ({ page }) => {
  await page.clock.install();
  await site(page, 'abc123');
  await abrir(page);
  await tocar(botao(page, 'Jogar'));
  await page.keyboard.press('Escape');
  const aviso = page.locator('#versao-nova');
  const continuar = page.locator('#botao-painel');
  const pausada = () => page.evaluate(() => window.jogo.scene.isPaused('jogo'));
  await expect(aviso).toBeVisible();
  await page.evaluate(() => { window.mesmaPagina = true; });

  // A resposta do site fica presa até o teste soltar.
  let soltar;
  const prender = async () => {
    await page.unroute('**/');
    await page.route('**/', async (rota) => {
      const falhar = await new Promise((resolve) => { soltar = resolve; });
      return (falhar ? rota.abort() : rota.continue()).catch(() => {}); // a página pode já ter desistido
    });
  };
  const travado = async () => {
    await expect(aviso).toContainText('Atualizando…');
    await expect(botao(page, 'Depois')).toBeDisabled();
    const { x, y, width, height } = await continuar.boundingBox();
    await page.mouse.click(x + width / 2, y + height / 2);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Enter');
    await expect(continuar).toBeVisible();
    expect(await pausada()).toBe(true);
  };
  const destravado = async (motivo = 'Não deu para atualizar') => {
    await expect(aviso).toContainText(motivo);
    await tocar(continuar);
    await expect(continuar).toBeHidden();
    await expect.poll(pausada).toBe(false);
    expect(await page.evaluate(() => window.mesmaPagina)).toBe(true);
    await page.keyboard.press('Escape');
  };

  await prender();
  await tocar(botao(page, 'Atualizar'));
  await travado();
  soltar(true); // a internet caiu
  await destravado();

  await prender();
  await tocar(botao(page, 'Atualizar'));
  await travado();
  await page.clock.fastForward(21_000); // parou de chegar
  await destravado();

  // O Cancelar só aparece depois de 5 segundos, e devolve a mesma partida.
  const cancelar = botao(page, 'Cancelar');
  await prender();
  await tocar(botao(page, 'Atualizar'));
  await travado();
  await page.clock.fastForward(3000);
  await expect(cancelar).toBeHidden();
  await page.clock.fastForward(2000);
  await expect(cancelar).toBeVisible();
  const tela = page.viewportSize();
  for (const [width, height] of [[1197, 485], [568, 320], [567, 1120], [360, 640], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    const { x, y, width: largura, height: altura } = await cancelar.boundingBox();
    expect(x >= 0 && x + largura <= width && y + altura <= height && altura >= 44, `${width}x${height}`).toBe(true);
  }
  await page.setViewportSize(tela);
  // Um toque duplo ou dois Enter: o segundo não aperta o botão que ficou no lugar, nem volta para a luta.
  await cancelar.evaluate((el) => {
    const { x, y, width, height } = el.getBoundingClientRect();
    el.click();
    document.elementFromPoint(x + width / 2, y + height / 2).click();
    document.activeElement.click();
  });
  await page.keyboard.press('Enter');
  await expect(aviso).toContainText('Há uma versão nova do jogo');
  await expect(continuar).toBeVisible();
  expect(await pausada()).toBe(true);
  await expect(cancelar).toBeHidden();
  await expect(botao(page, 'Depois')).toBeEnabled();
  await destravado('Há uma versão nova do jogo');

  // O site ainda entrega a mesma versão: recarregar perderia a partida à toa.
  await page.unroute('**/');
  await tocar(botao(page, 'Atualizar'));
  await destravado('A versão nova ainda não chegou');

  // A página nova chega, mas a internet cai durante o download do jogo.
  await site(page, 'abc123');
  await page.route('**/assets/*.js', (rota) => rota.abort());
  await tocar(botao(page, 'Atualizar'));
  await destravado();
  await page.unroute('**/assets/*.js');

  // Tudo chega, mas a troca de página demora: também trava, e o prazo a cancela.
  let paginas = 0;
  await page.route('**/', (rota) => {
    if (rota.request().resourceType() === 'fetch') return rota.fallback();
    paginas++;
    return undefined; // nunca responde
  });
  // Com a troca pendente, o Playwright só volta a ler a página quando ela acaba, e o prazo corre de verdade (20 s):
  // a própria página anota por onde passou.
  await page.evaluate(() => {
    const texto = document.getElementById('texto-versao');
    window.passos = [];
    new MutationObserver(() => window.passos.push(`${texto.textContent} ${document.querySelector('#painel .caixa').inert}`)).observe(texto, { childList: true });
    setTimeout(() => document.getElementById('atualizar').click(), 100);
  });
  await expect.poll(() => paginas, { timeout: 30_000 }).toBe(1);
  await expect.poll(() => page.evaluate(() => window.passos), { timeout: 30_000 })
    .toEqual(['Atualizando… true', 'Não deu para atualizar. Verifique a internet. true']); // destrava meio segundo depois
  await destravado();
});
