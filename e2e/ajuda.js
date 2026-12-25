import { expect } from '@playwright/test';
import { lerMapa } from '../src/regras/mapa.js';
import { calcularDistancias, caminhoLivre, proximoPasso } from '../src/regras/navegacao.js';

const mapa = lerMapa();

// Abre o jogo e devolve a lista de erros da página, que deve terminar vazia.
export async function abrir(page) {
  const erros = [];
  page.on('pageerror', (erro) => erros.push(String(erro)));
  page.on('console', (msg) => { if (msg.type() === 'error') erros.push(msg.text()); });
  page.on('requestfailed', (req) => erros.push(`falhou: ${req.url()}`));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Jogo RPG' })).toBeVisible();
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
  const { base, pino } = window.jogo.scene.getScene('direcional');
  if (!base.visible) return null;
  const { x, y, width, height } = base.getBounds();
  return { x, y, width, height, centro: { x: base.x, y: base.y }, pino: { x: pino.x - base.x, y: pino.y - base.y } };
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
    : proximoPasso(mapa, calcularDistancias(mapa, alvo), heroi);
  return { x: destino.x - heroi.x, y: destino.y - heroi.y };
}
