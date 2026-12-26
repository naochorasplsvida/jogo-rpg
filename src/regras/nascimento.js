// Goblins que aparecem quando o jogador continua depois da vitória.
import { centroDoTile } from './mapa.js';

export const NASCIMENTO = {
  primeiro: 2000, // ms até o primeiro, depois de continuar
  intervalo: 8000, // e entre um goblin novo e o seguinte
  maximo: 10, // vivos ao mesmo tempo
  distancia: 160, // 10 quadrados: menos que isso é perto demais do herói
  margem: 24, // distância, em pixels, da borda do que a câmera mostra
};

// Um lugar longe do herói, fora da tela e com caminho até ele, ou null se não houver nenhum agora.
// `distancias` vem de calcularDistancias; `vista` é o retângulo do mapa que aparece na tela.
export function escolherNascimento(mapa, distancias, heroi, vista, ocupados = [], sorteio = Math.random()) {
  const { distancia, margem } = NASCIMENTO;
  const lugares = [];
  for (let i = 0; i < distancias.length; i++) {
    const tile = { x: i % mapa.largura, y: Math.floor(i / mapa.largura) };
    if (distancias[i] <= 0 || mapa.solido(tile.x, tile.y)) continue;
    const { x, y } = centroDoTile(tile.x, tile.y);
    const naTela = x > vista.x - margem && x < vista.x + vista.width + margem
      && y > vista.y - margem && y < vista.y + vista.height + margem;
    if (naTela || Math.hypot(x - heroi.x, y - heroi.y) < distancia) continue;
    if (ocupados.some((outro) => Math.hypot(x - outro.x, y - outro.y) < 16)) continue;
    lugares.push({ x, y });
  }
  return lugares[Math.floor(sorteio * lugares.length)] ?? null;
}
