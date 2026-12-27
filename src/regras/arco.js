// Números do arco. Tempos em milissegundos, distâncias em pixels do mapa (1 quadrado = 16), desvios em graus.
// Nos pares, o primeiro número é o de um toque rápido, e o segundo, o da força máxima.
import { TILE } from './mapa.js';
import { caminhoLivre } from './navegacao.js';

export const ARCO = {
  carga: 1000, // tempo segurando até a força máxima
  espera: 400, // entre um tiro e o começo da próxima carga
  dano: [0.3, 1.35], // vezes o dano do herói
  alcance: [3 * TILE, 7 * TILE], // até a visão do goblin: de mais longe, ele nem reagiria
  desvio: { andando: [20, 10], parado: [8, 4] }, // quanto a flecha pode sair para cada lado
  tempoParado: 150, // sem andar há este tempo, vale o desvio menor
  lentidao: 0.5, // quanto da velocidade o herói perde com a força máxima
  interrompe: 0.5, // força mínima para a flecha parar e empurrar o goblin
  velocidade: 260,
  raio: 8, // do corpo do goblin
  // Mira automática no toque. Na direção em que o jogador anda, a escolha dele vem antes.
  mira: { mira: 7 * TILE, alcance: 7 * TILE, abertura: Math.PI / 3 },
};

const entre = ([de, ate], forca) => de + (ate - de) * forca;

export const forcaDaCarga = (tempo) => Math.min(1, Math.max(0, tempo / ARCO.carga));
export const lentidaoDaCarga = (forca) => 1 - ARCO.lentidao * forca;
export const danoDaFlecha = (dano, forca) => Math.round(dano * entre(ARCO.dano, forca));
export const desvioDaFlecha = (forca, parado) => entre(ARCO.desvio[parado ? 'parado' : 'andando'], forca) * (Math.PI / 180);

// Uma flecha que sai de `origem`. Hoje não gasta nada; uma munição futura seria descontada por quem chama.
export function criarFlecha(origem, angulo, forca, parado, { dano, critico }, sorteio = Math.random()) {
  return {
    x: origem.x,
    y: origem.y,
    origem: { x: origem.x, y: origem.y },
    angulo: angulo + desvioDaFlecha(forca, parado) * (sorteio * 2 - 1),
    resta: entre(ARCO.alcance, forca),
    dano: danoDaFlecha(dano, forca),
    critico,
    interrompe: forca >= ARCO.interrompe,
  };
}

// Para a flecha, só muros, troncos e a borda fecham o caminho: ela passa por cima da água.
export const mapaDaFlecha = (mapa) => ({
  troncos: mapa.troncos,
  fechado: (x, y) => mapa.fechado(x, y) && mapa.celulas[y]?.[x] !== '~',
});

// Anda um passo. Devolve o índice do alvo atingido, 'parede', 'fim' (acabou o alcance) ou null, se segue voando.
export function moverFlecha(flecha, dt, alvos, mapa) {
  const passo = Math.min(flecha.resta, ARCO.velocidade * dt);
  const dx = Math.cos(flecha.angulo);
  const dy = Math.sin(flecha.angulo);
  let atingido = null;
  let anda = passo;
  alvos.forEach((alvo, i) => {
    const px = alvo.x - flecha.x;
    const py = alvo.y - flecha.y;
    const ate = Math.min(passo, Math.max(0, px * dx + py * dy)); // o ponto do trecho mais perto do alvo
    if (Math.hypot(px - dx * ate, py - dy * ate) > ARCO.raio || (atingido !== null && ate >= anda)) return;
    atingido = i;
    anda = ate;
  });
  const destino = { x: flecha.x + dx * anda, y: flecha.y + dy * anda };
  const livre = caminhoLivre(mapa, flecha, destino);
  flecha.x = destino.x;
  flecha.y = destino.y;
  flecha.resta -= anda;
  if (!livre) return 'parede';
  if (atingido !== null) return atingido;
  return flecha.resta <= 0 ? 'fim' : null;
}
