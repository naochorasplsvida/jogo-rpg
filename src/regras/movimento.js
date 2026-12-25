// Troncos são círculos, não quadrados: quem esbarra desliza em volta em vez de travar.
// O raio já inclui metade do corpo de quem anda. Passa um pouco do canto do quadrado
// da árvore (11,3), para ninguém entrar em um quadrado que a navegação considera sólido.
export const RAIO_TRONCO = 11.5;

export function criarDesvio() {
  return { sentido: 0, parado: 0, x: 0, y: 0, dx: 0, dy: 0 };
}

// Ajusta a velocidade para contornar os troncos. `desvio` guarda, entre um quadro e outro,
// por qual lado a volta começou; assim quem bate de frente não fica indeciso no meio.
export function contornarTroncos(centro, velocidade, troncos, dt, desvio) {
  const rapidez = Math.hypot(velocidade.x, velocidade.y);
  if (!rapidez) {
    desvio.sentido = 0;
    return { x: 0, y: 0 };
  }
  const dx = velocidade.x / rapidez;
  const dy = velocidade.y / rapidez;
  if (dx * desvio.dx + dy * desvio.dy < 0.5) desvio.sentido = 0; // mudou de direção
  desvio.dx = dx;
  desvio.dy = dy;

  // Preso em um canto sem saída: tenta o outro lado.
  const andou = Math.hypot(centro.x - desvio.x, centro.y - desvio.y);
  desvio.parado = desvio.sentido && andou < 0.1 * rapidez * dt ? desvio.parado + 1 : Math.min(desvio.parado, 0);
  desvio.x = centro.x;
  desvio.y = centro.y;
  if (desvio.parado > 6) {
    desvio.sentido *= -1;
    desvio.parado = -30;
  }

  // Roda para cada personagem a cada imagem: só cria objetos para os poucos troncos perto.
  const alcance = RAIO_TRONCO + rapidez * dt + 1;
  const perto = [];
  for (const t of troncos) {
    const nx = centro.x - t.x;
    const ny = centro.y - t.y;
    if (Math.abs(nx) >= alcance || Math.abs(ny) >= alcance) continue;
    const distancia = Math.hypot(nx, ny) || 0.01;
    if (distancia < alcance) perto.push({ x: nx, y: ny, distancia });
  }

  let { x, y } = velocidade;
  let tocou = false;
  for (let i = 0; i < 3; i++) {
    let contato = null;
    for (const n of perto) {
      const aproximacao = -(x * n.x + y * n.y) / n.distancia;
      const folga = n.distancia - RAIO_TRONCO;
      if (aproximacao > 0.01 && folga < aproximacao * dt && (!contato || folga < contato.folga)) {
        contato = { x: n.x / n.distancia, y: n.y / n.distancia, folga };
      }
    }
    if (!contato) break;
    tocou = true;
    if (!desvio.sentido) desvio.sentido = contato.x * y - contato.y * x >= 0 ? 1 : -1;
    const saida = Math.min(rapidez, Math.max(0, -contato.folga / dt)); // se entrou, empurra para fora
    x = -contato.y * desvio.sentido * rapidez + contato.x * saida;
    y = contato.x * desvio.sentido * rapidez + contato.y * saida;
  }
  if (!tocou) desvio.sentido = 0;
  return { x, y };
}
