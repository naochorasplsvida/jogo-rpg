// Números do arco. Tempos em milissegundos, distâncias em pixels do mapa (1 quadrado = 16), desvios em graus.
// Nos pares, o primeiro número é o de um toque rápido, e o segundo, o da força máxima.
import { TILE } from './mapa.js';
import { caminhoLivre } from './navegacao.js';

export const ARCO = {
  carga: 1000, // tempo segurando até a força máxima
  espera: 400, // entre um tiro e o começo da próxima carga
  dano: [0.3, 1.7], // vezes o dano do herói
  alcance: [3 * TILE, 7 * TILE], // até a visão do goblin: de mais longe, ele nem reagiria
  desvio: { andando: [20, 10], parado: [8, 4] }, // quanto a flecha pode sair para cada lado
  tempoParado: 150, // sem andar há este tempo, vale o desvio menor
  lentidao: 0.5, // quanto da velocidade o herói perde com a força máxima
  interrompe: 0.5, // força mínima para a flecha parar e empurrar o goblin
  perfuracao: 1.3, // vezes o dano, quando o escudo defende
  // Só com quase toda a força, senão tocar rápido daria mais sorteios, e quando a flecha acerta o corpo.
  // O dano é por gota, sem crítico; outro sangramento recomeça o tempo.
  sangramento: { forca: 0.9, chance: 0.3, duracao: 3000, intervalo: 1000, dano: 6 },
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

export const danoNoEscudo = (dano) => Math.round(dano * ARCO.perfuracao);

export function fazerSangrar(goblin, agora, sorteio = Math.random()) {
  if (goblin.vida <= 0 || sorteio >= ARCO.sangramento.chance) return false;
  // Já sangrando, a próxima gota não se atrasa: senão, atirar depressa daria menos dano.
  goblin.sangra = { ate: agora + ARCO.sangramento.duracao, proxima: goblin.sangra?.proxima ?? agora + ARCO.sangramento.intervalo };
  return true;
}

// Devolve o dano das gotas que caíram desde a última vez.
export function sangrar(goblin, agora) {
  const { sangra } = goblin;
  if (!sangra) return 0;
  let dano = 0;
  for (; sangra.proxima <= Math.min(agora, sangra.ate); sangra.proxima += ARCO.sangramento.intervalo) dano += ARCO.sangramento.dano;
  if (sangra.proxima > sangra.ate) goblin.sangra = null;
  return dano;
}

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
    podeSangrar: forca >= ARCO.sangramento.forca,
  };
}

// Para a flecha, só muros, troncos e a borda fecham o caminho: ela passa por cima da água.
export const mapaDaFlecha = (mapa) => ({
  troncos: mapa.troncos,
  fechado: (x, y) => mapa.fechado(x, y) && mapa.celulas[y]?.[x] !== '~',
});

// Anda um passo. Devolve o índice do alvo atingido, 'parede', 'fim' (acabou o alcance) ou null, se segue voando.
export function moverFlecha(flecha, dt, alvos, mapa) {
  const passo = Math.min(flecha.resta, (flecha.velocidade ?? ARCO.velocidade) * dt); // a arma arremessada tem a dela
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
