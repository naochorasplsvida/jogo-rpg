import { TILE, centroDoTile } from './mapa.js';

const VIZINHOS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function tileEm(ponto) {
  return { x: Math.floor(ponto.x / TILE), y: Math.floor(ponto.y / TILE) };
}

// Não deixa passar na diagonal entre dois cantos sólidos.
function podePassar(mapa, x, y, dx, dy) {
  if (mapa.solido(x + dx, y + dy)) return false;
  return !(dx && dy) || (!mapa.solido(x + dx, y) && !mapa.solido(x, y + dy));
}

// Distância, em passos, de cada quadrado até o alvo. Um só cálculo serve para todos os goblins.
export function calcularDistancias(mapa, alvo) {
  const distancias = new Int32Array(mapa.largura * mapa.altura).fill(-1);
  const inicio = tileEm(alvo);
  if (mapa.solido(inicio.x, inicio.y)) return distancias;
  const fila = [inicio];
  distancias[inicio.y * mapa.largura + inicio.x] = 0;
  for (let i = 0; i < fila.length; i++) {
    const { x, y } = fila[i];
    const passo = distancias[y * mapa.largura + x] + 1;
    for (const [dx, dy] of VIZINHOS) {
      const indice = (y + dy) * mapa.largura + x + dx;
      if (!podePassar(mapa, x, y, dx, dy) || distancias[indice] !== -1) continue;
      distancias[indice] = passo;
      fila.push({ x: x + dx, y: y + dy });
    }
  }
  return distancias;
}

// Centro do próximo quadrado no caminho até o alvo, ou null se não houver caminho.
export function proximoPasso(mapa, distancias, origem) {
  const { x, y } = tileEm(origem);
  let menor = distancias[y * mapa.largura + x];
  if (menor === undefined || menor < 0) return null;
  let melhor = { x, y };
  for (const [dx, dy] of VIZINHOS) {
    if (!podePassar(mapa, x, y, dx, dy)) continue;
    const distancia = distancias[(y + dy) * mapa.largura + x + dx];
    if (distancia >= 0 && distancia < menor) {
      menor = distancia;
      melhor = { x: x + dx, y: y + dy };
    }
  }
  return centroDoTile(melhor.x, melhor.y);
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
        if (mapa.solido(tile.x, tile.y)) return false;
      }
    }
  }
  return true;
}
