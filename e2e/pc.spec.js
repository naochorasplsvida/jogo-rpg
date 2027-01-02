import { test, expect } from '@playwright/test';
import { ARCO } from '../src/regras/arco.js';
import { HEROI } from '../src/regras/combate.js';
import { avancar, equiparArco, irAoBau, lerBau, abrir, conferirToqueAntecipado, lerEstado, maisPerto, rumo, pararRelogio } from './ajuda.js';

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

// Joga com teclas e mouse reais até a condição ser verdadeira. Com `passoAPasso`, a partida só anda entre uma
// decisão e outra: com o computador ocupado, este jogador demorava a reagir ao "!" e às vezes perdia.
async function jogar(page, { atacar, ate, passoAPasso = false }) {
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
    // Como um jogador atento: recua ao ver o "!" ou enquanto não pode atacar, e volta para golpear.
    const recuar = atacar && (alvo.estado === 'preparando' || (estado.esperando && distancia < 40));
    const teclas = distancia > 10 || atacar ? teclasPara(recuar ? { x: -x, y: -y } : { x, y }) : [];
    await segurar(...teclas);
    if (atacar) await page.mouse.move(alvo.tela.x, alvo.tela.y);
    await clicar(atacar && !recuar && distancia < 27);
    if (passoAPasso) {
      await page.evaluate(() => {
        const { jogo } = window;
        if (window.tempo === undefined) {
          jogo.loop.stop();
          window.tempo = performance.now();
        }
        for (let i = 0; i < 3; i++) jogo.step(window.tempo += 16, 16);
      });
    } else await page.waitForTimeout(30);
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
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  await page.waitForTimeout(300);
  expect((await lerEstado(page)).golpeando).toBe(false); // o clique em Jogar não ataca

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

test('clicar sem parar não ataca mais que uma vez a cada 0,6 s', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    const atacar = cena.atacar.bind(cena);
    window.golpes = [];
    cena.atacar = () => { window.golpes.push(performance.now()); atacar(); };
  });
  const fim = Date.now() + 3000;
  while (Date.now() < fim) await page.mouse.click(400, 300, { delay: 15 });
  const golpes = await page.evaluate(() => window.golpes);
  expect(golpes.length).toBeGreaterThan(2);
  for (let i = 1; i < golpes.length; i++) {
    expect(golpes[i] - golpes[i - 1]).toBeGreaterThan(HEROI.esperaAtaque - 17); // folga de um quadro na medição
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
      armas: cena.goblins.map((g) => g.arma.frame.name),
    };
  });
  const antes = await ler();
  expect(antes.armas.filter((a) => a === 'adaga').length).toBeGreaterThan(0);
  expect(antes.armas.filter((a) => a === 'faca').length).toBeGreaterThan(0);
  expect(antes.armas).toContain('punho');
  // O lago está fora da tela: só as árvores se mexem.
  await page.waitForTimeout(500);
  const longe = await ler();
  expect([longe.agua, longe.peixe]).toEqual([antes.agua, antes.peixe]);
  expect(longe.copas).not.toBe(antes.copas);
  const irPara = (x, y) => page.evaluate((lugar) => {
    const cena = window.jogo.scene.getScene('jogo');
    cena.heroi.body.reset(...lugar);
    cena.cameras.main.centerOn(...lugar);
  }, [x, y]);
  await irPara(460, 220); // na margem
  await expect.poll(async () => (await ler()).agua).not.toBe(antes.agua);
  await expect.poll(async () => (await ler()).peixe).not.toEqual(antes.peixe);
  await irPara(120, 380);
  await page.waitForTimeout(100);
  const parado = await ler();
  await page.waitForTimeout(400);
  const ainda = await ler();
  expect([ainda.agua, ainda.peixe]).toEqual([parado.agua, parado.peixe]);

  // Depois de muito tempo longe, o peixe continua de onde estava, sem pular só porque o lago reapareceu.
  const camadas = await page.evaluate(() => {
    const { jogo } = window;
    jogo.loop.stop();
    const cena = jogo.scene.getScene('jogo');
    cena.atualizarGoblins = () => {};
    let tempo = performance.now();
    const passar = (ms, x, y) => {
      cena.heroi.body.reset(x, y);
      cena.cameras.main.centerOn(x, y);
      const vistas = new Set();
      for (let i = 0; i < ms / 16; i++) {
        jogo.step(tempo += 16, 16);
        vistas.add(cena.ambiente.peixe.depth);
      }
      return [...vistas];
    };
    // Na margem até acabar um salto; longe por 12 s, mais que o maior intervalo entre dois; e de volta.
    for (let i = 0; i < 1000 && !passar(16, 460, 220).includes(-0.72); i++);
    passar(1000, 460, 220);
    passar(12000, 120, 380);
    return passar(1000, 460, 220);
  });
  expect(camadas).toEqual([-0.8]); // no salto seria -0.72
  expect(erros).toEqual([]);
});

test('goblins atacam com movimento, e a arma volta para a mão', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  // Ninguém passeia: ao lado do lugar onde cada goblin nasceu, o herói sempre cabe.
  await page.evaluate(() => {
    for (const { lutador } of window.jogo.scene.getScene('jogo').goblins) Object.assign(lutador, { rota: null, descansaAte: Infinity });
  });
  // Põe o herói ao lado de cada tipo de goblin e grava a arma quadro a quadro.
  for (const tipo of ['adaga', 'faca', 'punho']) {
    const quadros = await page.evaluate(async (nome) => {
      const cena = window.jogo.scene.getScene('jogo');
      cena.heroi.lutador.vida = 100;
      const goblin = cena.goblins.find((g) => g.nomeArma === nome);
      cena.heroi.body.reset(goblin.x + 14, goblin.y);
      const lista = [];
      const inicio = cena.agora;
      await new Promise((pronto) => {
        const anotar = () => {
          lista.push({
            distancia: Math.hypot(goblin.arma.x - goblin.x, goblin.arma.y - goblin.y),
            golpeando: cena.agora < goblin.golpeAte,
            preparando: goblin.lutador.estado === 'preparando',
            visivel: goblin.arma.visible,
            x: goblin.x,
            angulo: goblin.arma.rotation,
          });
          if (cena.agora - inicio > 1100) { cena.events.off('postupdate', anotar); pronto(); }
        };
        cena.events.on('postupdate', anotar);
      });
      cena.heroi.body.reset(cena.mapa.heroi.x, cena.mapa.heroi.y);
      return lista;
    }, tipo);
    const golpe = quadros.filter((q) => q.golpeando);
    const calmo = quadros.filter((q) => !q.golpeando && !q.preparando);
    expect(golpe.length, tipo).toBeGreaterThan(3);
    if (tipo === 'punho') {
      expect(golpe.every((q) => q.visivel)).toBe(true);
      const xs = golpe.map((q) => q.x);
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(3); // investida do corpo
    } else {
      const angulos = golpe.map((q) => q.angulo);
      expect(Math.max(...angulos) - Math.min(...angulos), tipo).toBeGreaterThan(0.8); // o corte
      // A mão fica a cerca de 5 px do centro; a folga cobre um passo e o avanço do golpe.
      expect(Math.max(...calmo.map((q) => q.distancia)), tipo).toBeLessThan(6.5);
      expect(Math.max(...golpe.map((q) => q.distancia)), tipo).toBeLessThan(10);
    }
  }
  expect(erros).toEqual([]);
});

test('o herói contorna um tronco ao andar contra ele', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  // Árvore isolada em (20,13), longe dos goblins: tenta de baixo, dos lados e na diagonal.
  const centro = { x: 20.5 * 16, y: 13.5 * 16 };
  for (const [teclas, dx, dy] of [[['KeyW'], 0, -1], [['KeyS'], 0, 1], [['KeyA'], -1, 0], [['KeyW', 'KeyA'], -0.7, -0.7]]) {
    await page.evaluate(([x, y]) => {
      const cena = window.jogo.scene.getScene('jogo');
      cena.atualizarGoblins = () => {}; // um goblin no caminho pararia o herói
      cena.heroi.body.reset(x, y - 4);
    }, [centro.x - dx * 26, centro.y - dy * 26]);
    for (const tecla of teclas) await page.keyboard.down(tecla);
    await expect.poll(async () => {
      const { heroi } = await lerEstado(page);
      return (heroi.x - centro.x) * dx + (heroi.y - centro.y) * dy;
    }, { timeout: 3000, message: teclas.join('+') }).toBeGreaterThan(14);
    for (const tecla of teclas) await page.keyboard.up(tecla);
  }
  expect(erros).toEqual([]);
});

// Coloca o herói e, se pedido, um goblin atrás da parede de baixo das ruínas, à direita da porta.
const paredes = (page, { heroi, goblin, estado = 'parado' }) => page.evaluate(([h, g, e]) => {
  const cena = window.jogo.scene.getScene('jogo');
  for (const { lutador } of cena.goblins) Object.assign(lutador, { pista: null, rota: null, descansaAte: Infinity, viuEm: cena.agora }); // ninguém passeia
  cena.heroi.lutador.protegidoAte = Infinity;
  cena.heroi.body.reset(h.x, h.y);
  cena.goblins.forEach((outro, i) => {
    if (i === 0 && g) {
      outro.body.reset(g.x, g.y);
      outro.lutador.estado = e;
    } else {
      outro.body.reset(560 + i * 8, 400); // longe de tudo
      outro.lutador.estado = 'parado';
    }
  });
}, [heroi, goblin, estado]);
const blocosAbertos = (page) => page.evaluate(() => {
  const cena = window.jogo.scene.getScene('jogo');
  const trecho = cena.trechos.find((t) => t.blocos.length === 5);
  return {
    abertos: trecho.blocos.filter((b) => b.imagens[0].alpha < 0.3).length,
    contorno: trecho.contornos[0].alpha > 0.9,
  };
});

test('parede: 2 blocos abertos com o herói parado, 4 andando', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  await paredes(page, { heroi: { x: 208, y: 174 } });
  await expect.poll(() => blocosAbertos(page)).toEqual({ abertos: 2, contorno: true });
  await page.keyboard.down('KeyD'); // anda atrás da parede até encostar no canto
  await expect.poll(() => blocosAbertos(page), { intervals: [30] }).toEqual({ abertos: 4, contorno: true });
  await page.keyboard.up('KeyD');
  await expect.poll(() => blocosAbertos(page)).toEqual({ abertos: 2, contorno: true });
  expect(erros).toEqual([]);
});

test('goblin só abre a parede se estiver perseguindo ou perto', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  const atras = { x: 208, y: 167 }; // encostado na parede
  const longe = { x: 208, y: 330 };
  await paredes(page, { heroi: longe, goblin: atras });
  await page.waitForTimeout(700);
  expect(await blocosAbertos(page)).toEqual({ abertos: 0, contorno: false });

  await paredes(page, { heroi: longe, goblin: atras, estado: 'perseguindo' });
  await expect.poll(() => blocosAbertos(page), { intervals: [30] }).toEqual({ abertos: 4, contorno: true });

  // Perto, mas do outro lado da parede, sem que ele veja o herói.
  await paredes(page, { heroi: longe, goblin: atras });
  await expect.poll(() => blocosAbertos(page)).toEqual({ abertos: 0, contorno: false });
  await paredes(page, { heroi: { x: 208, y: 200 }, goblin: atras });
  await expect.poll(() => blocosAbertos(page)).toEqual({ abertos: 2, contorno: true });
  expect(erros).toEqual([]);
});

test('anda igual em telas de 30, 60, 90 e 120 Hz', async ({ page }) => {
  await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  // Para o relógio do navegador e avança o jogo à mão, um segundo em cada taxa.
  const resultados = await page.evaluate(() => {
    const { jogo } = window;
    const cena = jogo.scene.getScene('jogo');
    jogo.loop.stop();
    let tempo = performance.now();
    return [30, 60, 90, 120].map((hz) => {
      cena.goblins.forEach((g) => { g.body.reset(560, 60); g.lutador.estado = 'parado'; });
      cena.heroi.body.reset(200, 336);
      cena.entrada.direcao = () => ({ x: 0, y: 0 });
      jogo.step(tempo += 1000 / hz, 1000 / hz);
      cena.entrada.direcao = () => ({ x: 1, y: 0 });
      const inicio = cena.heroi.x;
      let parados = 0;
      let trocas = 0;
      for (let i = 0; i < hz; i++) {
        const { x, frame } = cena.heroi;
        jogo.step(tempo += 1000 / hz, 1000 / hz);
        if (i > 1 && cena.heroi.x === x) parados++;
        if (cena.heroi.frame !== frame) trocas++;
      }
      return { hz, andou: cena.heroi.x - inicio, parados, trocas };
    });
  });
  for (const { hz, andou, parados, trocas } of resultados) {
    expect(Math.abs(andou - 82), `${hz} Hz`).toBeLessThan(82 / hz + 0.1); // no máximo uma imagem de diferença
    expect(parados, `${hz} Hz`).toBe(0); // move em todas as imagens
    if (hz >= 60) expect(Math.abs(trocas - 12), `${hz} Hz`).toBeLessThanOrEqual(2); // 82 px / 56 px x 8 poses
  }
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
  await expect(page.getByRole('button', { name: 'Jogar', exact: true })).toBeVisible();
  await expect(page.locator('#carregando')).toHaveCount(0);
});

test('perde sem reagir, reinicia duas vezes e tudo volta ao começo', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  for (let vez = 0; vez < 2; vez++) {
    await expect(page.locator('#vida-texto')).toHaveText('115 / 115');
    await jogar(page, { atacar: false, ate: (e) => e.fase === 'fim' });
    await expect(page.getByRole('heading', { name: 'Você caiu' })).toBeVisible();
    await expect(page.locator('#vida-texto')).toHaveText('0 / 115');
    if (vez === 0) await page.screenshot({ path: 'test-results/pc-derrota.png' });
    await page.getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(page.locator('#painel')).toBeHidden();
    await expect.poll(async () => (await lerEstado(page)).fase).toBe('jogando');
  }
  const estado = await lerEstado(page);
  expect(estado.vida).toBe(115);
  expect(estado.goblins).toHaveLength(7);
  await page.keyboard.down('KeyD');
  await expect.poll(async () => (await lerEstado(page)).heroi.x).toBeGreaterThan(estado.heroi.x + 10);
  expect(erros).toEqual([]);
});

test('derrota goblins com a espada até vencer', async ({ page }) => {
  const erros = await abrir(page);
  await page.screenshot({ path: 'test-results/pc-inicio.png' });
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  await jogar(page, { atacar: true, passoAPasso: true, ate: (e) => e.goblins.length < 7 || e.fase === 'fim' });
  await expect(page.locator('#goblins')).toHaveAccessibleName(/^Goblins: [0-6]$/); // com dois juntos, um golpe pode derrubar ambos
  await jogar(page, { atacar: true, passoAPasso: true, ate: (e) => e.fase === 'fim' || e.goblins.some((g) => g.vida < 80) });
  await page.screenshot({ path: 'test-results/pc-combate.png' });
  await jogar(page, { atacar: true, passoAPasso: true, ate: (e) => e.fase === 'fim' });
  console.log('vida ao terminar:', (await lerEstado(page)).vida);
  await expect(page.getByRole('heading', { name: 'Vitória' })).toBeVisible();
  await expect(page.locator('#goblins')).toHaveAccessibleName('Goblins: 0'); // nenhum novo antes de continuar
  await page.screenshot({ path: 'test-results/pc-vitoria.png' });
  expect(erros).toEqual([]);
});

test('só desenha o cenário que aparece, sem deixar falhas na tela', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  const lugares = await page.evaluate(async () => {
    const cena = window.jogo.scene.getScene('jogo');
    const { worldView } = cena.cameras.main;
    cena.atualizarGoblins = () => {};
    const imagem = () => new Promise((pronto) => { window.jogo.events.once('postrender', pronto); });
    const cenario = cena.children.list.filter((o) => /^(copa|tronco|capim|muro|contorno)/.test(o.frame?.name));
    const resultado = [];
    for (const [x, y] of [[0.05, 0.05], [0.5, 0.5], [0.95, 0.1], [0.1, 0.95], [0.95, 0.95]]) {
      cena.heroi.body.reset(cena.physics.world.bounds.width * x, cena.physics.world.bounds.height * y);
      cena.cameras.main.centerOn(cena.heroi.x, cena.heroi.y);
      await imagem();
      await imagem();
      const desenhados = new Set(cenario.filter((o) => o.willRender(cena.cameras.main)));
      const faltando = cenario.filter((o) => {
        const b = o.getBounds();
        const aparece = b.right > worldView.x && b.x < worldView.right && b.bottom > worldView.y && b.y < worldView.bottom;
        return aparece && o.alpha > 0 && !desenhados.has(o);
      }).length;
      resultado.push({ faltando, parte: desenhados.size / cenario.length });
    }
    return resultado;
  });
  for (const { faltando, parte } of lugares) {
    expect(faltando).toBe(0);
    expect(parte).toBeGreaterThan(0);
    expect(parte).toBeLessThan(0.8);
  }
  expect(erros).toEqual([]);
});

test('a espada gira sempre do lado para onde o herói ataca', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  const desvios = await page.evaluate((espera) => {
    const { jogo } = window;
    jogo.loop.stop();
    const cena = jogo.scene.getScene('jogo');
    cena.atualizarGoblins = () => {};
    cena.goblins.forEach((goblin) => goblin.setVelocity(0, 0)); // senão deslizam, e a mira vira para quem chega perto
    let atacar = false;
    Object.assign(cena.entrada, { direcao: () => ({ x: 0, y: 0 }), mira: () => null, querAtacar: () => atacar, toqueNovo: () => atacar });
    let tempo = performance.now();
    const resultado = [];
    for (const graus of [0, 45, 90, 135, 150, 170, 180, -178, -165, -150, -135, -115, -90, -45]) {
      const mira = (graus * Math.PI) / 180;
      cena.direcao = { x: Math.cos(mira), y: Math.sin(mira) };
      atacar = true;
      let maior = 0;
      let quadros = 0;
      for (let i = 0; i * 16 <= espera; i++) {
        jogo.step(tempo += 16, 16);
        atacar = false;
        if (!cena.espada.visible) continue;
        quadros++;
        const giro = cena.espada.rotation - mira;
        maior = Math.max(maior, Math.abs(Math.atan2(Math.sin(giro), Math.cos(giro))));
      }
      resultado.push({ graus, quadros, desvio: Math.round((maior * 180) / Math.PI) });
    }
    return resultado;
  }, HEROI.esperaAtaque);
  for (const { graus, quadros, desvio } of desvios) {
    expect(quadros, `${graus}°`).toBeGreaterThan(3);
    expect(desvio, `${graus}°`).toBeLessThan(90);
  }
  expect(erros).toEqual([]);
});

test('um clique um pouco antes da hora fica guardado', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  await conferirToqueAntecipado(page, () => page.mouse.click(400, 300));
  expect(erros).toEqual([]);
});

test('a velocidade é a mesma com FPS baixo, ao voltar ao jogo e sem foco', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  const { resultados, salto } = await page.evaluate(() => {
    const { loop, scene } = window.jogo;
    const cena = scene.getScene('jogo');
    loop.stop();
    cena.atualizarGoblins = () => {};
    cena.entrada.direcao = () => ({ x: 1, y: 0 });
    let tempo;
    const comecar = () => {
      loop.resetDelta(); // o que a Phaser faz ao abrir ou voltar ao jogo
      tempo = loop.lastTime;
      cena.heroi.body.reset(200, 336);
    };
    const resultado = [];
    for (const foco of [true, false]) {
      for (const fps of [12, 20, 36, 60, 90]) {
        comecar();
        loop.inFocus = foco;
        loop.step(tempo += 1000 / fps);
        const { x } = cena.heroi;
        const { agora } = cena;
        for (let i = 0; i < fps; i++) loop.step(tempo += 1000 / fps);
        resultado.push({ caso: `${fps} FPS, foco ${foco}`, andou: cena.heroi.x - x, relogio: cena.agora - agora });
      }
    }
    comecar();
    loop.step(tempo += 16);
    loop.step(tempo += 16);
    const antes = cena.heroi.x;
    loop.step(tempo += 5000); // uma travada de 5 segundos
    return { resultados: resultado, salto: cena.heroi.x - antes };
  });
  for (const { caso, andou, relogio } of resultados) {
    expect(Math.abs(andou - 82), caso).toBeLessThan(1);
    expect(Math.abs(relogio - 1000), caso).toBeLessThan(1);
  }
  expect(salto).toBeLessThan(9); // meio quadrado
  expect(erros).toEqual([]);
});

test('um goblin empurrado pelos outros não entra na parede nem na água', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  const invasoes = await page.evaluate(() => {
    const { jogo } = window;
    const cena = jogo.scene.getScene('jogo');
    jogo.loop.stop();
    cena.atualizarGoblins = () => {};
    let tempo = performance.now();
    let quantas = 0;
    // Três goblins em fila apertam o da ponta contra o obstáculo, nos quatro lados.
    for (const [x, y, dx, dy] of [
      [90, 100, -1, 0], [170, 100, 1, 0], [130, 86, 0, -1], [130, 170, 0, 1], // parede, por dentro
      [362, 130, 1, 0], [450, 208, 0, -1], // água
    ]) {
      const fila = cena.goblins.slice(0, 3);
      fila.forEach((g, i) => {
        g.body.reset(x - dx * i * 11, y - dy * i * 9);
        g.livre = { x: g.body.x, y: g.body.y };
      });
      for (let i = 0; i < 120; i++) {
        fila.forEach((g, n) => g.setVelocity(n ? dx * 46 : -dx * 20, n ? dy * 46 : -dy * 20));
        jogo.step(tempo += 16, 16);
        const { body } = fila[0];
        const dentro = [body.x + 0.1, body.right - 0.1].some((px) => [body.y + 0.1, body.bottom - 0.1]
          .some((py) => cena.mapa.fechado(Math.floor(px / 16), Math.floor(py / 16))));
        if (dentro) quantas++;
      }
    }
    return quantas;
  });
  expect(invasoes).toBe(0);
  expect(erros).toEqual([]);
});

test('com duas teclas, o herói usa o desenho da diagonal ao andar, parar e atacar', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    cena.atualizarGoblins = () => {};
    cena.goblins.forEach((g) => g.body.reset(560, 400));
  });
  const quadro = () => page.evaluate(() => window.jogo.scene.getScene('jogo').heroi.frame.name);
  const virado = async () => (await lerEstado(page)).virado;
  for (const [teclas, lado] of [
    [['KeyD', 'KeyS'], 'frente-lado'], [['KeyA', 'KeyS'], 'frente-lado-esquerda'],
    [['KeyA', 'KeyW'], 'costas-lado-esquerda'], [['KeyD', 'KeyW'], 'costas-lado'],
  ]) {
    await page.evaluate(() => window.jogo.scene.getScene('jogo').heroi.body.reset(168, 120)); // piso das ruínas
    for (const tecla of teclas) await page.keyboard.down(tecla);
    await expect.poll(virado).toBe(lado);
    await expect.poll(quadro).toMatch(/^heroi-(frente|costas)-lado-\d$/); // andando
    for (const tecla of teclas) await page.keyboard.up(tecla); // uma um pouco antes da outra
    await expect.poll(quadro).toMatch(/^heroi-(frente|costas)-lado-parado$/);
    expect(await virado()).toBe(lado);
  }
  const { heroi } = await lerEstado(page);
  await page.mouse.click(heroi.tela.x - 90, heroi.tela.y + 90);
  await expect.poll(virado).toBe('frente-lado-esquerda');
  expect(erros).toEqual([]);
});

test('muros em pé não têm linha clara entre os blocos, e a estrada encosta na entrada', async ({ page }) => {
  await abrir(page);
  const r = await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    const cor = (textura, x, y) => [...cena.textures.get(textura).context.getImageData(x, y, 1, 1).data.slice(0, 3)].join();
    const quina = (nome) => {
      const { cutX, cutY } = cena.textures.getFrame('arte', nome);
      return cor('arte', cutX + 8, cutY + 15) === '207,199,183';
    };
    const estrada = [];
    for (let x = 9 * 16 + 4; x < 11 * 16 - 4; x++) estrada.push(cor('chao', 64 + x, 64 + 12 * 16)); // logo abaixo do piso
    return { emPe: quina('muro-12'), ponta: quina('muro-4'), deitado: quina('muro-3'), grama: estrada.filter((c) => c === '110,160,74').length };
  });
  expect(r).toEqual({ emPe: false, ponta: true, deitado: true, grama: 0 });
});

test('a HUD cresce com a janela no PC, sem uma peça tapar a outra', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Configurações' }).click();
  await page.getByRole('tab', { name: 'Desenvolvimento' }).click();
  await page.locator('input[name="diagnostico"]').check();
  await page.getByRole('button', { name: 'Voltar' }).click();
  await page.getByRole('button', { name: 'Jogar' }).click();
  for (const [width, height, vezes] of [[1920, 1080, 2], [1920, 843, 1.5], [1366, 650, 1.5], [1024, 600, 1]]) {
    await page.setViewportSize({ width, height });
    const caixas = await Promise.all(['#barras', '#goblins', '#fps', '#abrir-personagem', '#pausar', '#diagnostico']
      .map((peca) => page.locator(peca).boundingBox()));
    expect(caixas[4].width, `${width}x${height}`).toBeCloseTo(48 * vezes, 0);
    expect((await page.locator('#vida').boundingBox()).width).toBeCloseTo(208 * vezes, 0);
    caixas.forEach((a, i) => {
      expect(a.x >= 0 && a.y >= 0 && a.x + a.width <= width && a.y + a.height <= height).toBe(true);
      for (const b of caixas.slice(i + 1)) {
        expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y,
          `${width}x${height}`).toBe(true);
      }
    });
  }
  expect(erros).toEqual([]);
});

test('na janela ampliada do PC, o item arrastado segue o mouse e entra no lugar', async ({ page }) => {
  const erros = await abrir(page);
  await page.setViewportSize({ width: 1920, height: 843 });
  await page.getByRole('button', { name: 'Jogar' }).click();
  await page.keyboard.press('i');
  await page.getByRole('tab', { name: 'Inventário' }).click();
  const janela = await page.locator('.janela').boundingBox();
  expect(janela.width).toBeCloseTo(1080, 0);
  expect(janela.y >= 0 && janela.y + janela.height <= 843).toBe(true);
  const item = await page.locator('#equipados .casa:not(.vazia)').first().boundingBox();
  await page.mouse.move(item.x + 20, item.y + 20);
  await page.mouse.down();
  await page.mouse.move(700, 400, { steps: 4 });
  const icone = await page.locator('.fantasma').boundingBox();
  expect(icone.x + icone.width / 2).toBeCloseTo(700, 0);
  expect(icone.y + icone.height / 2).toBeCloseTo(400, 0);
  await page.mouse.up();
  expect(erros).toEqual([]);
});

test('a tecla E abre o baú só de perto, e o ponto amarelo aparece e some com a distância', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  expect((await lerBau(page)).semPonto).toBe(true);
  await irAoBau(page, 60);
  await expect.poll(async () => (await lerBau(page)).ponto).toBe(true);
  await page.keyboard.press('e');
  await expect.poll(async () => (await lerBau(page)).longe).toBe(true);
  expect((await lerBau(page)).aberto).toBe(false);
  await irAoBau(page, 90);
  await expect.poll(async () => (await lerBau(page)).semPonto).toBe(true);
  await irAoBau(page, 24);
  await expect.poll(async () => (await lerBau(page)).ponto).toBe(true);
  await page.keyboard.press('e');
  await expect.poll(async () => (await lerBau(page)).aberto).toBe(true);
  await expect.poll(async () => (await lerBau(page)).semPonto).toBe(true);
  // É sólido: andando para cima, o herói para nele.
  await page.keyboard.down('w');
  await page.waitForTimeout(600);
  await page.keyboard.up('w');
  const { heroi } = await lerEstado(page);
  expect(heroi.y).toBeGreaterThan(96);
  expect(erros).toEqual([]);
});

test('baú: segurar desvenda, outro clique pega, a partida não para e o menu some de longe', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  await irAoBau(page, 24);
  await expect.poll(async () => (await lerBau(page)).cor).toBe('amarelo');
  await page.waitForTimeout(700); // a câmera chega
  await page.keyboard.press('e');
  await expect.poll(async () => (await lerBau(page)).menu).toBe(true);
  const { agora } = await page.evaluate(() => ({ agora: window.jogo.scene.getScene('jogo').agora }));
  const arco = async () => (await lerBau(page)).espacos.find(({ item }) => item === 'arco');
  let alvo = await arco();
  await page.mouse.click(alvo.x, alvo.y); // rápido demais para desvendar
  await page.waitForTimeout(150);
  expect((await arco()).visto).toBe(false);
  await page.mouse.down();
  await expect.poll(async () => (await arco()).visto).toBe(true);
  await page.mouse.up();
  await page.waitForTimeout(100);
  expect((await arco()).item).toBe('arco'); // soltar não pega
  expect((await lerEstado(page)).golpeando).toBe(false);
  expect(await page.evaluate(() => window.jogo.scene.getScene('jogo').agora)).toBeGreaterThan(agora + 500);

  // De longe, some; de volta, só reaparece ao abrir, com o arco ainda à vista e o ponto branco.
  await irAoBau(page, 50);
  await expect.poll(async () => (await lerBau(page)).menu).toBe(false);
  await expect.poll(async () => { const b = await lerBau(page); return b.ponto && b.cor; }).toBe('branco');
  await irAoBau(page, 24);
  await page.waitForTimeout(700);
  expect((await lerBau(page)).menu).toBe(false);
  await page.keyboard.press('e');
  await expect.poll(async () => (await lerBau(page)).menu).toBe(true);
  const abridor = page.locator('#abrir-personagem');
  await expect(abridor).not.toHaveClass(/com-item-novo/);
  alvo = await arco();
  expect(alvo.visto).toBe(true);
  await page.mouse.click(alvo.x, alvo.y);
  await expect.poll(arco).toBe(undefined);
  await expect(abridor).toHaveClass(/com-item-novo/);
  await irAoBau(page, 50);
  await page.waitForTimeout(400);
  expect((await lerBau(page)).semPonto).toBe(true);

  await page.keyboard.press('i');
  await expect(abridor).toHaveClass(/com-item-novo/); // ainda na guia Status
  await page.getByRole('tab', { name: 'Inventário' }).click();
  await expect(abridor).not.toHaveClass(/com-item-novo/);
  await expect(page.getByRole('button', { name: 'Mochila 1: Arco', exact: true })).toBeVisible();
  expect(erros).toEqual([]);
});

test('os itens iniciais já vêm equipados; sem arma, o herói dá socos, uma mão de cada vez', async ({ page }) => {
  const erros = await abrir(page);
  await expect(page.locator('#vida')).toHaveAttribute('aria-valuemax', '115');
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  await page.keyboard.press('i');
  await page.getByRole('tab', { name: 'Inventário' }).click();
  for (const nome of ['Arma: Espada', 'Cabeça: Capacete', 'Escudo: Escudo de madeira', 'Anel: Anel']) {
    await expect(page.getByRole('button', { name: nome, exact: true })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Arma: Espada', exact: true }).click();
  await page.getByRole('button', { name: 'Mochila 1: vazio', exact: true }).click();
  await page.keyboard.press('i');
  await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    cena.atualizarGoblins = () => {};
    cena.goblins.forEach((g, i) => g.body.reset(i ? 600 : cena.heroi.x + 20, i ? 40 : cena.heroi.y));
    Math.random = () => 0.5; // sem crítico
  });
  await pararRelogio(page);
  const socar = async () => {
    await page.evaluate(() => {
      const cena = window.jogo.scene.getScene('jogo');
      cena.mirar = () => ({ direcao: { x: 1, y: 0 } });
      cena.atacar();
    });
    await avancar(page, 30);
    return page.evaluate(() => {
      const { espada, braco, heroi, goblins } = window.jogo.scene.getScene('jogo');
      return { espada: espada.visible, braco: braco.visible, desenho: heroi.frame.name.slice(0, 11), vida: goblins[0].lutador.vida };
    });
  };
  expect(await socar()).toEqual({ espada: false, braco: true, desenho: 'heroi-soco-', vida: 64 });
  const mao = () => page.evaluate(() => window.jogo.scene.getScene('jogo').maoDoSoco);
  const primeira = await mao();
  await avancar(page, 700);
  expect(await page.evaluate(() => window.jogo.scene.getScene('jogo').braco.visible)).toBe(false);
  await page.evaluate(() => { // o golpe empurrou o goblin
    const cena = window.jogo.scene.getScene('jogo');
    cena.goblins[0].body.reset(cena.heroi.x + 20, cena.heroi.y);
  });
  expect((await socar()).vida).toBe(48);
  expect(await mao()).toBe(1 - primeira);
  expect(erros).toEqual([]);
});

test('arco: segurar carrega e deixa lento, soltar atira no cursor, e Q troca para a espada', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  await equiparArco(page);
  const ler = () => page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    const { heroi, flechas, arco, atributos } = cena;
    return {
      forca: cena.forcaDoArco(), flechas: flechas.length, angulo: flechas[0]?.angulo, arco: arco.visible,
      veloz: heroi.body.velocity.length() / atributos.velocidade, vida: cena.goblins[0].lutador.vida, estado: cena.goblins[0].lutador.estado, dano: atributos.dano,
    };
  });
  const alvo = await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    const { worldView, zoom } = cena.cameras.main;
    const [goblin] = cena.goblins;
    return { x: (goblin.x - worldView.x) * zoom, y: (goblin.y - worldView.y) * zoom };
  });
  await page.mouse.move(alvo.x, alvo.y);
  await page.mouse.down();
  await avancar(page, 500);
  expect(await ler()).toMatchObject({ flechas: 0, arco: true, vida: 80 });
  expect((await ler()).forca).toBeCloseTo(0.5, 1);
  await avancar(page, 700);
  expect((await ler()).forca).toBe(1);
  await page.keyboard.down('a');
  await avancar(page, 50);
  expect((await ler()).veloz).toBeCloseTo(0.5, 2);
  await page.keyboard.up('a');
  await avancar(page, 200);
  await page.mouse.up();
  await avancar(page, 20);
  const voando = await ler();
  expect(voando).toMatchObject({ flechas: 1, arco: false, forca: 0 });
  expect(Math.abs(voando.angulo)).toBeLessThan(0.1);
  await avancar(page, 600);
  expect(await ler()).toMatchObject({ flechas: 0, vida: 46, dano: 20 }); // 34 de dano, e o goblin parado acordou
  expect((await ler()).estado).not.toBe('parado');

  // Um clique rápido sai fraco; a pausa com o botão seguro não atira.
  await page.mouse.click(alvo.x, alvo.y);
  await avancar(page, 20);
  expect((await ler()).flechas).toBe(1);
  await avancar(page, 1000);
  await page.mouse.down();
  await avancar(page, 300);
  await page.keyboard.press('i');
  await page.mouse.up();
  await page.keyboard.press('i');
  await avancar(page, 50);
  expect(await ler()).toMatchObject({ flechas: 0, forca: 0 });

  await page.keyboard.press('q');
  await avancar(page, 20);
  expect((await ler()).dano).toBe(26);
  await page.mouse.click(alvo.x, alvo.y);
  await avancar(page, 20);
  expect((await lerEstado(page)).golpeando).toBe(true);
  expect(erros).toEqual([]);
});

test('flecha: sangra quem acerta no corpo, e gasta 30% a mais do escudo que a defende', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  await equiparArco(page);
  const atingir = (sorteio, comEscudo) => page.evaluate(([valor, escudo]) => {
    const cena = window.jogo.scene.getScene('jogo');
    const goblin = cena.goblins.find((g) => Boolean(g.escudo) === escudo);
    goblin.lutador.estado = escudo ? 'guarda' : 'parado';
    goblin.lutador.ate = Infinity;
    if (escudo) cena.animar(goblin, false, { x: cena.heroi.x - goblin.x, y: cena.heroi.y - goblin.y });
    window.alvo = goblin;
    Math.random = () => valor;
    cena.acertarFlecha({ origem: { x: cena.heroi.x, y: cena.heroi.y + 4 }, dano: 20, critico: 0, interrompe: true, podeSangrar: true }, goblin);
    Math.random = () => 0.5;
  }, [sorteio, comEscudo]);
  const ler = () => page.evaluate(() => ({ vida: window.alvo.lutador.vida, escudo: window.alvo.lutador.escudo, sangra: Boolean(window.alvo.lutador.sangra) }));
  await atingir(0.9, false);
  expect(await ler()).toMatchObject({ vida: 60, sangra: false });
  await atingir(0.1, false);
  expect(await ler()).toMatchObject({ vida: 40, sangra: true });
  await avancar(page, 1100);
  expect((await ler()).vida).toBe(40 - ARCO.sangramento.dano);
  await avancar(page, ARCO.sangramento.duracao);
  expect(await ler()).toMatchObject({ vida: 40 - ARCO.sangramento.dano * 3, sangra: false });
  await avancar(page, 500); // o que estava virado há pouco não defende
  await page.evaluate(() => { const c = window.jogo.scene.getScene('jogo'); const g = c.goblins.find((q) => q.escudo); c.animar(g, false, { x: c.heroi.x - g.x, y: c.heroi.y - g.y }); });
  await avancar(page, 600);
  await atingir(0.1, true);
  expect(await ler()).toMatchObject({ vida: 80, escudo: 130 - 26, sangra: false });
  // A gota que tira o resto da vida derrota.
  await atingir(0.1, false);
  await page.evaluate(() => { // o último goblin do mapa: dá XP e a vitória
    const cena = window.jogo.scene.getScene('jogo');
    window.alvo.lutador.vida = 1;
    cena.goblins.splice(0, cena.goblins.length, window.alvo);
  });
  await avancar(page, 1100);
  expect(await page.evaluate(() => {
    const { goblins, personagem, venceu } = window.jogo.scene.getScene('jogo');
    return [goblins.length, personagem.xp, venceu];
  })).toEqual([0, 10, true]);
  expect(erros).toEqual([]);
});

test('no PC, as telas de configurações crescem e cabem sem rolar', async ({ page }) => {
  const erros = await abrir(page);
  for (const tamanho of [{ width: 1600, height: 800 }, { width: 1920, height: 885 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(tamanho);
    const medir = async (seletor) => {
      const c = await page.locator(`${seletor} .caixa`).boundingBox();
      expect(c.y >= 0 && c.y + c.height <= tamanho.height, `${seletor} em ${tamanho.width}x${tamanho.height}`).toBe(true);
      return c.width;
    };
    await page.getByRole('button', { name: 'Configurações' }).click();
    expect(await medir('#configuracoes')).toBeCloseTo(720, 0);
    await page.getByRole('tab', { name: 'Desenvolvimento' }).click();
    await page.locator('#abrir-nascimento').click();
    expect(await medir('#nascimento')).toBeCloseTo(1440, 0);
    await page.getByRole('button', { name: 'Pronto' }).click();
    await page.getByRole('button', { name: 'Voltar' }).click();
  }
  expect(erros).toEqual([]);
});

test('o goblin comum usa a arte antiga, de 16 px', async ({ page }) => {
  const erros = await abrir(page);
  const visto = await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    const [goblin] = cena.goblins;
    cena.animar(goblin, false, { x: 1, y: 1 });
    return [goblin.frame.name, goblin.frame.width, goblin.displayWidth, cena.textures.exists('goblin-32')];
  });
  expect(visto).toEqual(['goblin-lado-parado', 16, 16, false]);
  expect(erros).toEqual([]);
});

test('a arte guardada do goblin comum, de 32 px, continua funcionando quando ligada', async ({ page }) => {
  const erros = await abrir(page, { endereco: '/?goblin32' });
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  await pararRelogio(page);
  const visto = await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    const [goblin] = cena.goblins;
    const medir = () => [goblin.frame.width, goblin.displayWidth, goblin.body.width, goblin.body.height, goblin.body.x - goblin.x, goblin.body.y - goblin.y];
    const comum = medir();
    const direcoes = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]].map(([x, y]) => {
      cena.animar(goblin, false, { x, y });
      return goblin.frame.name + (goblin.flipX ? ' espelhado' : '');
    });
    cena.mutar(goblin, ['agil']); // estava na diagonal, que este não tem
    return { comum, direcoes, mutante: medir(), quadro: goblin.frame.name };
  });
  expect(visto.direcoes).toEqual([
    'goblin-lado-parado', 'goblin-frente-lado-parado', 'goblin-frente-parado', 'goblin-frente-lado-parado espelhado',
    'goblin-lado-parado espelhado', 'goblin-costas-lado-parado espelhado', 'goblin-costas-parado', 'goblin-costas-lado-parado',
  ]);
  expect(visto.comum.slice(0, 2)).toEqual([32, 16]);
  expect(visto.mutante.slice(0, 2)).toEqual([16, 16]);
  expect(visto.mutante.slice(2)).toEqual(visto.comum.slice(2));
  expect(visto.quadro).toBe('goblin-agil-costas-parado');
  expect(erros).toEqual([]);
});

test('som: o goblin que vê o herói chama outro que está perto, e quem está longe não ouve', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  const visto = await page.evaluate(() => {
    const { jogo } = window;
    jogo.loop.stop();
    const cena = jogo.scene.getScene('jogo');
    for (const outro of cena.goblins.splice(3)) outro.destroy();
    // A parede das ruínas esconde o herói do segundo; o terceiro está longe.
    const lugares = [[208, 260], [208, 150], [560, 60]];
    cena.goblins.forEach((goblin, i) => {
      goblin.body.reset(...lugares[i]);
      goblin.lutador.descansaAte = Infinity;
    });
    cena.heroi.body.reset(208, 230);
    let tempo = performance.now();
    const passar = (ms) => {
      for (let i = 0; i < ms / 16; i++) {
        cena.heroi.lutador.vida = 100;
        jogo.step(tempo += 16, 16);
      }
      return cena.goblins.map(({ lutador }) => [lutador.estado === 'parado', lutador.duvidaAte > cena.agora]);
    };
    return [passar(400), passar(300)];
  });
  expect(visto[0]).toEqual([[false, false], [true, false], [true, false]]);
  expect(visto[1]).toEqual([[false, false], [false, false], [true, false]]); // ouviu, e sem "?"
  expect(erros).toEqual([]);
});

test('goblin: perde o herói de vista, mostra o "?", procura onde o viu e depois passeia', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  const visto = await page.evaluate(() => {
    const { jogo } = window;
    jogo.loop.stop();
    const cena = jogo.scene.getScene('jogo');
    for (const outro of cena.goblins.splice(1)) outro.destroy();
    const [goblin] = cena.goblins;
    const { lutador } = goblin;
    let tempo = performance.now();
    const passar = (ms, cada = () => {}) => {
      for (let i = 0; i < ms / 16; i++) {
        cena.heroi.lutador.vida = 100;
        jogo.step(tempo += 16, 16);
        cada();
      }
    };
    const por = (quem, x, y) => quem.body.reset(x, y);
    const historia = [];
    const anotar = () => { if (historia.at(-1) !== lutador.estado) historia.push(lutador.estado); };
    // Campo aberto no sul do mapa.
    por(goblin, 200, 372);
    por(cena.heroi, 290, 372);
    passar(300, anotar);
    const percebeu = lutador.estado;
    por(cena.heroi, 600, 372); // longe demais
    passar(50, anotar);
    const perdeu = { estado: lutador.estado, duvida: lutador.duvidaAte > cena.agora };
    passar(1600);
    const semDuvida = lutador.duvidaAte <= cena.agora;
    por(cena.heroi, 40, 40);
    const passeios = new Set();
    passar(60_000, () => {
      anotar();
      if (lutador.estado === 'parado' && lutador.rota) passeios.add(lutador.rota);
    });
    return { percebeu, perdeu, semDuvida, historia, passeios: passeios.size };
  });
  expect(visto.percebeu).toBe('perseguindo');
  expect(visto.perdeu).toEqual({ estado: 'procurando', duvida: true });
  expect(visto.semDuvida).toBe(true);
  expect(visto.historia.slice(0, 3)).toEqual(['perseguindo', 'procurando', 'parado']);
  expect(visto.passeios).toBeGreaterThan(3);
  expect(erros).toEqual([]);
});

test('partida que acaba no meio de um soco: o herói volta a ter os dois braços', async ({ page }) => {
  await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  await pararRelogio(page);
  const ler = () => page.evaluate(() => {
    const { heroi, braco, fase } = window.jogo.scene.getScene('jogo');
    return { fase, desenho: heroi.frame.name.replace(/-(frente|costas|lado).*/, ''), braco: braco.visible };
  });
  await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    cena.personagem.equipados.arma = null;
    cena.atacar();
    cena.terminar('vitoria');
  });
  await avancar(page, 50);
  expect(await ler()).toEqual({ fase: 'fim', desenho: 'heroi-soco-0', braco: true });
  await avancar(page, 150);
  expect(await ler()).toEqual({ fase: 'fim', desenho: 'heroi', braco: false });
});

test('herói invisível: os goblins não o percebem, apanham sem reagir e não dão XP; a visão deles aparece', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Configurações' }).click();
  await page.getByRole('tab', { name: 'Desenvolvimento' }).click();
  await page.getByRole('switch', { name: 'Herói invisível' }).check();
  await page.getByRole('switch', { name: 'Visão dos goblins' }).check();
  await page.getByRole('button', { name: 'Voltar' }).click();
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  const visto = await page.evaluate(() => {
    const { jogo } = window;
    jogo.loop.stop();
    const cena = jogo.scene.getScene('jogo');
    let tempo = performance.now();
    const passar = (ms) => { for (let i = 0; i < ms / 16; i++) jogo.step(tempo += 16, 16); };
    for (const outro of cena.goblins.slice(2)) outro.body.reset(560, 60);
    const [goblin, outro] = cena.goblins;
    const { x, y } = cena.heroi;
    goblin.body.reset(x + 20, y);
    outro.body.reset(x + 50, y);
    for (const { lutador } of [goblin, outro]) Object.assign(lutador, { estado: 'parado', pista: null, rota: null, descansaAte: Infinity });
    passar(1500);
    const parado = { vida: cena.heroi.lutador.vida, estados: [goblin, outro].map((g) => g.lutador.estado), aviso: cena.invisivel.visible, alpha: cena.heroi.alpha, palavra: goblin.palavra.frame.name };
    cena.mirar = () => ({ direcao: { x: 1, y: 0 } });
    cena.atributos.critico = 0;
    cena.atacar();
    const duvida = goblin.lutador.duvidaAte > cena.agora;
    passar(400);
    const palavra = goblin.palavra.frame.name;
    passar(1100);
    const depois = { vida: goblin.lutador.vida, palavra, longe: Math.hypot(goblin.x - x, goblin.y - y) > 45, duvida, vizinho: outro.lutador.estado, heroi: cena.heroi.lutador.vida };
    cena.derrotarGoblin(goblin);
    const { xp } = cena.personagem;
    // Visível de novo, é percebido, e quem vê avisa o outro com uma linha; invisível, some na hora.
    cena.opcoes.heroiInvisivel = false;
    const [terceiro] = cena.goblins.slice(1);
    terceiro.body.reset(x + 90, y);
    Object.assign(terceiro.lutador, { estado: 'parado', pista: null, rota: null, descansaAte: Infinity });
    passar(50);
    const percebeu = outro.lutador.estado;
    cena.opcoes.heroiInvisivel = true;
    passar(16);
    const perdeu = [outro.lutador.estado, outro.lutador.duvidaAte > cena.agora];
    cena.derrotarGoblin(terceiro);
    cena.opcoes.heroiInvisivel = false;
    cena.derrotarGoblin(outro);
    return { parado, depois, xp, percebeu, perdeu, xpVisivel: cena.personagem.xp };
  });
  expect(visto.parado).toEqual({ vida: 115, estados: ['parado', 'parado'], aviso: true, alpha: 0.45, palavra: 'palavra-passeando' });
  expect(visto.depois).toEqual({ vida: 54, palavra: 'palavra-confuso', longe: true, duvida: true, vizinho: 'parado', heroi: 115 });
  expect(visto.xp).toBe(0);
  expect(visto.percebeu).toBe('perseguindo');
  expect(visto.perdeu).toEqual(['procurando', true]);
  expect(visto.xpVisivel).toBeGreaterThan(0);

  await page.reload();
  const opcoes = await page.evaluate(() => {
    const { heroiInvisivel, mostrarVisao } = window.jogo.registry.get('configuracoes');
    return [heroiInvisivel, mostrarVisao];
  });
  expect(opcoes).toEqual([false, true]);
  expect(erros).toEqual([]);
});

test('sem o capacete aparece o cabelo, parado, andando e socando; com ele de volta, some', async ({ page }) => {
  await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  await pararRelogio(page);
  const visto = await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    cena.atualizarGoblins = () => {};
    const { equipados } = cena.personagem;
    const desenho = (andando = false) => {
      cena.animar(cena.heroi, andando, { x: 0, y: 1 });
      return cena.heroi.frame.name;
    };
    const com = desenho();
    equipados.cabeca = null;
    const sem = desenho();
    cena.heroi.x += 6;
    const andando = desenho(true);
    cena.socoAte = cena.agora + 1000;
    cena.maoDoSoco = 1;
    const socando = desenho();
    cena.socoAte = 0;
    equipados.cabeca = 'capacete';
    return { com, sem, andando, socando, volta: desenho() };
  });
  expect(visto).toMatchObject({
    com: 'heroi-frente-parado', sem: 'heroi-sem-capacete-frente-parado', socando: 'heroi-soco-1-sem-capacete-frente-parado',
    volta: 'heroi-frente-parado',
  });
  expect(visto.andando).toMatch(/^heroi-sem-capacete-frente-\d$/);
});

test('a barra de força fica abaixo do arco e da flecha em todos os ângulos, sempre no mesmo lugar', async ({ page }) => {
  await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  await equiparArco(page);
  const medidas = await page.evaluate(() => {
    const cena = window.jogo.scene.getScene('jogo');
    const barras = new Set();
    const folgas = [];
    const { fillRect } = cena.avisos;
    for (const forca of [0, 0.5, 1]) {
      for (let i = 0; i < 16; i++) {
        const angulo = (i * Math.PI) / 8;
        cena.direcao = { x: Math.cos(angulo), y: Math.sin(angulo) };
        cena.cargaDesde = cena.agora - forca * 5000;
        cena.desenharArco();
        let topo = Infinity;
        cena.avisos.fillRect = function (x, y, w, h) { topo = Math.min(topo, y); return fillRect.call(this, x, y, w, h); };
        cena.desenharForca();
        cena.avisos.fillRect = fillRect;
        const baixo = Math.max(cena.arco.getBounds().bottom, cena.flechaNoArco.getBounds().bottom);
        folgas.push(topo - baixo);
        barras.add(cena.firme ? topo + 1 : topo);
      }
    }
    cena.cargaDesde = null;
    return { barras: barras.size, menor: Math.min(...folgas) };
  });
  expect(medidas.barras).toBe(1);
  expect(medidas.menor).toBeGreaterThanOrEqual(0);
});

test('arremesso: quem só corre recebe a faca; o goblin a busca, e um golpe no aviso cancela', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  const visto = await page.evaluate(() => {
    const { jogo } = window;
    jogo.loop.stop();
    const cena = jogo.scene.getScene('jogo');
    let tempo = performance.now();
    const passar = () => jogo.headlessStep(tempo += 16, 16);
    // Corre até `parar()` ou um limite de tempo.
    const correr = (parar) => {
      for (let i = 0; i < 700 && !parar(); i++) passar();
      return parar();
    };
    cena.opcoes.mostrarVisao = true;
    for (const outro of cena.goblins.slice(1)) outro.body.reset(560, 60);
    const goblin = cena.goblins.find(({ nomeArma }) => nomeArma === 'faca');
    const [primeiro] = cena.goblins;
    if (goblin !== primeiro) primeiro.body.reset(560, 90);
    const chao = 23.5 * 16;
    const largada = () => {
      cena.heroi.body.reset(80, chao);
      goblin.body.reset(56, chao);
      Object.assign(goblin.lutador, { estado: 'perseguindo', viuEm: cena.agora, fogeDesde: null, arremessaEm: 0 });
      cena.proximoArremesso = 0;
      cena.heroi.lutador.vida = 115;
      passar();
    };
    let andar = { x: 1, y: 0 };
    cena.entrada.direcao = () => andar;
    Math.random = () => 0.5; // vai buscar

    largada();
    const mirou = correr(() => goblin.lutador.estado === 'mirando');
    const exclama = cena.parteDoAviso(goblin.lutador) !== null;
    const voou = correr(() => cena.arremessos.length === 1);
    const semArma = goblin.nomeArma;
    const acertou = correr(() => cena.heroi.lutador.vida < 115);
    const vida = cena.heroi.lutador.vida;
    andar = { x: 0, y: 0 };
    cena.opcoes.heroiInvisivel = true; // o herói não atrapalha a busca
    const buscando = correr(() => goblin.palavra.frame.name === 'palavra-arma');
    const pegou = correr(() => goblin.nomeArma === 'faca');
    const noChao = cena.arremessos.length;
    cena.opcoes.heroiInvisivel = false;

    andar = { x: 1, y: 0 };
    largada();
    correr(() => goblin.lutador.estado === 'mirando');
    cena.ferirGoblin(goblin, { x: 0, y: chao }, { x: goblin.x, y: goblin.y });
    for (let i = 0; i < 60; i++) passar(); // mais que o aviso inteiro
    const cancelou = cena.arremessos.length === 0 && goblin.nomeArma === 'faca';

    // Abandonada, a arma some.
    Math.random = () => 0.9;
    largada();
    correr(() => cena.arremessos.length === 1);
    const caiu = correr(() => cena.arremessos[0]?.lugar);
    andar = { x: 0, y: 0 };
    const sumiu = correr(() => cena.arremessos.length === 0);
    return {
      mirou, exclama, voou, semArma, acertou, vida, buscando, pegou, noChao, cancelou, caiu: Boolean(caiu), sumiu, depois: goblin.nomeArma,
    };
  });
  expect(visto).toEqual({
    mirou: true, exclama: true, voou: true, semArma: 'punho', acertou: true, vida: 90, buscando: true, pegou: true, noChao: 0,
    cancelou: true, caiu: true, sumiu: true, depois: 'punho',
  });
  expect(erros).toEqual([]);
});

test('arremesso do escudo: tira 10 sem atordoar, deixa sem defesa e volta com a mesma durabilidade', async ({ page }) => {
  const erros = await abrir(page);
  await page.getByRole('button', { name: 'Jogar', exact: true }).click();
  const visto = await page.evaluate(() => {
    const { jogo } = window;
    jogo.loop.stop();
    const cena = jogo.scene.getScene('jogo');
    let tempo = performance.now();
    const correr = (parar) => {
      for (let i = 0; i < 700 && !parar(); i++) jogo.headlessStep(tempo += 16, 16);
      return parar();
    };
    const goblin = cena.goblins.find(({ nomeArma, escudo }) => nomeArma === 'punho' && escudo);
    for (const outro of cena.goblins) if (outro !== goblin) outro.body.reset(560, 60);
    const chao = 23.5 * 16;
    cena.heroi.body.reset(80, chao);
    goblin.body.reset(56, chao);
    Object.assign(goblin.lutador, { estado: 'perseguindo', viuEm: cena.agora, escudo: 40 });
    let andar = { x: 1, y: 0 };
    cena.entrada.direcao = () => andar;
    Math.random = () => 0; // vai buscar
    const voou = correr(() => cena.arremessos.length === 1);
    const sem = { imagem: goblin.escudo, durabilidade: goblin.lutador.escudo };
    correr(() => cena.heroi.lutador.vida < 115);
    const vida = cena.heroi.lutador.vida;
    const atordoado = cena.agora < cena.atordoamento.ate;
    andar = { x: 0, y: 0 };
    cena.opcoes.heroiInvisivel = true;
    const pegou = correr(() => goblin.lutador.escudo > 0);
    return { voou, sem, vida, atordoado, pegou, durabilidade: goblin.lutador.escudo, desenho: goblin.escudo?.frame.name, noChao: cena.arremessos.length };
  });
  expect(visto).toEqual({
    voou: true, sem: { imagem: null, durabilidade: 0 }, vida: 105, atordoado: false, pegou: true, durabilidade: 40, desenho: 'escudo-1', noChao: 0,
  });
  expect(erros).toEqual([]);
});
