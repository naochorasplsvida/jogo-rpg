import { TILE } from './mapa.js';

// Troncos são círculos, não quadrados: quem esbarra desliza em volta em vez de travar.
// O tronco desenhado tem 5 de raio; a colisão começa um pouco para dentro dele, para passar entre
// árvores sempre que o vão parecer aberto. Coladas lado a lado, elas continuam fechadas.
export const TRONCO = 4;
const CORPO = 5; // metade da largura de quem anda
export const RAIO_TRONCO = TRONCO + CORPO;

const vaoAberto = (a, b) => a && a !== b && Math.hypot(a.x - b.x, a.y - b.y) > RAIO_TRONCO * 2;

export function criarDesvio() {
  return { sentido: 0, tronco: null, preso: 0, insistir: 0, ultimo: 0, x: 0, y: 0, dx: 0, dy: 0 };
}

// Ajusta a velocidade para contornar os troncos. `desvio` guarda, entre um quadro e outro,
// por qual lado a volta começou; assim quem bate de frente não fica indeciso no meio.
export function contornarTroncos(centro, velocidade, troncos, dt, desvio) {
  const rapidez = Math.hypot(velocidade.x, velocidade.y);
  if (!rapidez) {
    desvio.sentido = 0;
    desvio.preso = 0;
    return { x: 0, y: 0 };
  }
  const dx = velocidade.x / rapidez;
  const dy = velocidade.y / rapidez;
  if (dx * desvio.dx + dy * desvio.dy < 0.5) { // mudou de direção
    desvio.sentido = 0;
    desvio.insistir = 0;
  }
  desvio.dx = dx;
  desvio.dy = dy;

  // Quase 0,4 s sem sair do lugar, parado ou balançando em um canto: insiste pelo outro lado.
  desvio.preso += dt;
  desvio.insistir = Math.max(0, desvio.insistir - dt);
  if (Math.hypot(centro.x - desvio.x, centro.y - desvio.y) > 4) {
    desvio.x = centro.x;
    desvio.y = centro.y;
    desvio.preso = 0;
  } else if (desvio.preso > 0.4) {
    desvio.sentido = -desvio.ultimo || 0;
    desvio.preso = 0;
    desvio.insistir = 0.8;
  }

  // Roda para cada personagem a cada imagem: só cria objetos para os poucos troncos perto.
  const alcance = RAIO_TRONCO + rapidez * dt + 1;
  const perto = [];
  for (const t of troncos) {
    const nx = centro.x - t.x;
    const ny = centro.y - t.y;
    if (Math.abs(nx) >= alcance || Math.abs(ny) >= alcance) continue;
    const distancia = Math.hypot(nx, ny) || 0.01;
    if (distancia < alcance) perto.push({ x: nx, y: ny, distancia, tronco: t });
  }

  let { x, y } = velocidade;
  let tocou = false;
  for (let i = 0; i < 3; i++) {
    let contato = null;
    for (const n of perto) {
      const aproximacao = -(x * n.x + y * n.y) / n.distancia;
      const folga = n.distancia - RAIO_TRONCO;
      if (aproximacao > 0.01 && folga < aproximacao * dt && (!contato || folga < contato.folga)) {
        contato = { x: n.x / n.distancia, y: n.y / n.distancia, folga, tronco: n.tronco };
      }
    }
    if (!contato) break;
    tocou = true;
    // Do outro lado de um vão aberto, a volta é no sentido contrário: segue para onde já ia.
    if (!desvio.sentido || (!desvio.insistir && vaoAberto(desvio.tronco, contato.tronco))) {
      desvio.sentido = contato.x * y - contato.y * x >= 0 ? 1 : -1;
    }
    desvio.tronco = contato.tronco;
    desvio.ultimo = desvio.sentido;
    const saida = Math.min(rapidez, Math.max(0, -contato.folga / dt)); // se entrou, empurra para fora
    x = -contato.y * desvio.sentido * rapidez + contato.x * saida;
    y = contato.x * desvio.sentido * rapidez + contato.y * saida;
  }
  if (!tocou && !desvio.insistir) desvio.sentido = 0;
  return { x, y };
}

// O herói não atravessa goblins. Quem anda de frente para um deles para ao encostar; só quem já vai mais
// de lado desliza em volta, senão empurrar o goblin levaria sozinho às costas dele. Afastar-se sempre dá.
export const ENCOSTADO = CORPO * 2; // distância entre os dois
export function pararNosGoblins(centro, velocidade, goblins, dt) {
  let { x, y } = velocidade;
  const alcance = ENCOSTADO + Math.hypot(x, y) * dt;
  const perto = [];
  for (const goblin of goblins) {
    const nx = centro.x - goblin.x;
    const ny = centro.y - goblin.y;
    const distancia = Math.hypot(nx, ny) || 0.01;
    if (distancia < alcance) perto.push({ x: nx / distancia, y: ny / distancia, folga: Math.max(0, distancia - ENCOSTADO) / dt });
  }
  for (let i = 0; i < 4; i++) {
    let livre = true;
    for (const n of perto) {
      const aproximacao = -(x * n.x + y * n.y);
      if (aproximacao <= n.folga + 0.01) continue;
      livre = false;
      const deFrente = aproximacao > Math.abs(x * n.y - y * n.x);
      x = deFrente ? -n.x * n.folga : x + n.x * (aproximacao - n.folga);
      y = deFrente ? -n.y * n.folga : y + n.y * (aproximacao - n.folga);
    }
    if (livre) return { x, y };
  }
  return { x: 0, y: 0 }; // apertado entre vários
}

// Um personagem empurrado por outro pode ir parar dentro de muro, água ou borda, de onde a colisão
// comum não o tira mais. Devolve a posição permitida mais próxima da pedida: desliza em um dos
// eixos ou volta para `livre`, a última posição boa. Posições são do canto de cima do corpo.
export function semInvadir({ x, y }, livre, { width, height }, fechado) {
  const BORDA = 0.01; // encostar não é invadir
  const cabe = (px, py) => {
    for (let ty = Math.floor((py + BORDA) / TILE); ty <= Math.floor((py + height - BORDA) / TILE); ty++) {
      for (let tx = Math.floor((px + BORDA) / TILE); tx <= Math.floor((px + width - BORDA) / TILE); tx++) {
        if (fechado(tx, ty)) return false;
      }
    }
    return true;
  };
  if (cabe(x, y)) return { x, y };
  if (cabe(x, livre.y)) return { x, y: livre.y };
  if (cabe(livre.x, y)) return { x: livre.x, y };
  return livre;
}
