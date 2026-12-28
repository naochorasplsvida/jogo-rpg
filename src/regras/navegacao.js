import { TILE, centroDoTile } from './mapa.js';
import { TRONCO } from './movimento.js';

const VIZINHOS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function tileEm(ponto) {
  return { x: Math.floor(ponto.x / TILE), y: Math.floor(ponto.y / TILE) };
}

// Não deixa cortar o canto de um muro. O de uma árvore pode: o tronco é redondo e sobra espaço.
function cantoLivre(mapa, x, y, dx, dy) {
  return !(dx && dy) || (!mapa.fechado(x + dx, y) && !mapa.fechado(x, y + dy));
}

// Distância, em passos, de cada quadrado até o alvo. Um só cálculo serve para todos os goblins.
export function calcularDistancias(mapa, alvo) {
  const distancias = new Int32Array(mapa.largura * mapa.altura).fill(-1);
  const inicio = tileEm(alvo);
  if (mapa.fechado(inicio.x, inicio.y)) return distancias; // no quadrado de uma árvore, dá para estar ao lado do tronco
  const fila = [inicio];
  distancias[inicio.y * mapa.largura + inicio.x] = 0;
  for (let i = 0; i < fila.length; i++) {
    const { x, y } = fila[i];
    const passo = distancias[y * mapa.largura + x] + 1;
    for (const [dx, dy] of VIZINHOS) {
      const indice = (y + dy) * mapa.largura + x + dx;
      if (mapa.solido(x + dx, y + dy) || distancias[indice] !== -1 || !cantoLivre(mapa, x, y, dx, dy)) continue;
      distancias[indice] = passo;
      fila.push({ x: x + dx, y: y + dy });
    }
  }
  return distancias;
}

// Quantos quadrados faltam até o alvo, ou -1 se não houver caminho.
export function passosAte(mapa, distancias, origem) {
  const { x, y } = tileEm(origem);
  const aqui = distancias[y * mapa.largura + x];
  if (aqui >= 0 || mapa.fechado(x, y)) return aqui ?? -1;
  const perto = VIZINHOS // encostado em um tronco
    .filter(([dx, dy]) => cantoLivre(mapa, x, y, dx, dy))
    .map(([dx, dy]) => distancias[(y + dy) * mapa.largura + x + dx])
    .filter((distancia) => distancia >= 0);
  return perto.length ? Math.min(...perto) + 1 : -1;
}

// Centro do próximo quadrado no caminho até o alvo, ou null se não houver caminho.
// Se o alvo está encostado em uma árvore, o último passo é ele mesmo: o centro ali é o tronco.
export function proximoPasso(mapa, distancias, origem, alvo) {
  const { x, y } = tileEm(origem);
  let menor = distancias[y * mapa.largura + x];
  if (menor === undefined || mapa.fechado(x, y)) return null;
  if (menor < 0) menor = Infinity; // encostado em um tronco: sai pelo melhor vizinho
  let melhor = menor === Infinity ? null : { x, y };
  for (const [dx, dy] of VIZINHOS) {
    if (!cantoLivre(mapa, x, y, dx, dy)) continue;
    const distancia = distancias[(y + dy) * mapa.largura + x + dx];
    if (distancia >= 0 && distancia < menor) { // sólidos ficam com -1, menos a árvore onde o alvo está encostado
      menor = distancia;
      melhor = { x: x + dx, y: y + dy };
    }
  }
  if (menor === 0 && mapa.solido(melhor.x, melhor.y)) return alvo;
  return melhor && centroDoTile(melhor.x, melhor.y);
}

function distanciaAteLinha(ponto, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const parte = ((ponto.x - a.x) * dx + (ponto.y - a.y) * dy) / (dx * dx + dy * dy || 1);
  const t = Math.min(1, Math.max(0, parte));
  return Math.hypot(ponto.x - a.x - dx * t, ponto.y - a.y - dy * t);
}

// Verdadeiro se dá para ir em linha reta de a até b. `folga` é metade da largura do corpo.
export function caminhoLivre(mapa, a, b, folga = 0) {
  const distancia = Math.hypot(b.x - a.x, b.y - a.y);
  const passos = Math.max(1, Math.ceil(distancia / 4));
  for (let i = 0; i <= passos; i++) {
    const x = a.x + ((b.x - a.x) * i) / passos;
    const y = a.y + ((b.y - a.y) * i) / passos;
    for (const dx of [-folga, folga]) {
      for (const dy of [-folga, folga]) {
        const tile = tileEm({ x: x + dx, y: y + dy });
        if (mapa.fechado(tile.x, tile.y)) return false;
      }
    }
  }
  return !mapa.troncos.some((tronco) => distanciaAteLinha(tronco, a, b) < TRONCO + folga - 0.5);
}
