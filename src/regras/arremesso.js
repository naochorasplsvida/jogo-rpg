// O goblin arremessa a arma, ou o escudo já gasto, em quem só corre ou corre atacando. Depois vai buscar o que
// arremessou ou o abandona.
// Tempos em milissegundos, distâncias em pixels do mapa (1 quadrado = 16).
import { cienteDoHeroi, criarRota, seguirRota } from './busca.js';
import { TILE, centroDoTile } from './mapa.js';
import { tileEm } from './navegacao.js';

export const ARREMESSO = {
  fuga: 1000, // tempo com o herói se afastando
  folga: 300, // uma parada ou virada mais curta que isso não zera esse tempo
  aviso: 800, // "!" com o goblin parado: um golpe do herói cancela
  distancia: { menor: 3 * TILE, maior: 5.5 * TILE },
  velocidade: 260, // por segundo, como a flecha
  alcance: 16 * TILE, // o herói continua correndo durante o aviso: menos que isso não o alcança
  // De um arremesso até qualquer outro, sorteado a cada vez: em média, uns 2 por minuto, sem ritmo fixo.
  entreGoblins: { menor: 5000, maior: 40000 },
  espera: 8000, // até o mesmo goblin poder arremessar de novo
  chanceDeBuscar: 0.75,
  desiste: 8000, // tempo tentando chegar até a arma
  luta: 2.5 * TILE, // com o herói a esta distância, luta com socos em vez de ir buscar
  pega: 12,
  escudo: 0.5, // só o arremessa com esta parte da durabilidade, ou menos
  some: 3000, // quanto a arma abandonada fica no chão
};

// Marca desde quando o herói se afasta deste goblin, que precisa estar vendo.
export function perceberFuga(goblin, { distancia, ve, alvo, rumo }, origem, agora) {
  const afasta = ve && rumo && cienteDoHeroi(goblin)
    && (alvo.x - origem.x) * rumo.x + (alvo.y - origem.y) * rumo.y > 0.3 * distancia;
  if (afasta) {
    goblin.fogeDesde ??= agora;
    goblin.fugiuEm = agora;
  } else if (agora - goblin.fugiuEm > ARREMESSO.folga) goblin.fogeDesde = null;
}

// O que ele tem para arremessar agora: primeiro a arma, depois o escudo já gasto. Quem está buscando algo espera.
export function oQueArremessa({ escudo, escudoMaximo, buscaArma }, arma) {
  if (buscaArma) return null;
  if (arma !== 'punho') return arma;
  return escudo > 0 && escudo <= escudoMaximo * ARREMESSO.escudo ? 'escudo' : null;
}

export function podeArremessar(goblin, { distancia, ve }, agora) {
  const { fuga, distancia: { menor, maior } } = ARREMESSO;
  return goblin.estado === 'perseguindo' && ve && distancia >= menor && distancia <= maior
    && goblin.fogeDesde !== null && agora - goblin.fogeDesde >= fuga && agora >= goblin.arremessaEm;
}

export function sortearIntervalo(sorteio = Math.random()) {
  const { menor, maior } = ARREMESSO.entreGoblins;
  return menor + (maior - menor) * sorteio;
}

export function mirarArremesso(goblin, agora) {
  goblin.estado = 'mirando';
  goblin.ate = agora + ARREMESSO.aviso;
}

export function cancelarArremesso(goblin) {
  if (goblin.estado !== 'mirando') return;
  goblin.estado = 'perseguindo';
  goblin.fogeDesde = null;
}

// Devolve true no instante em que a arma sai da mão. Se o herói sumiu atrás de algo, desiste.
export function seguirArremesso(goblin, ve, agora) {
  if (goblin.estado !== 'mirando' || agora < goblin.ate) return false;
  if (!ve) {
    cancelarArremesso(goblin);
    return false;
  }
  goblin.estado = 'descansando';
  goblin.ate = agora + goblin.descanso;
  goblin.fogeDesde = null;
  goblin.arremessaEm = agora + ARREMESSO.espera;
  return true;
}

// Em linha reta para onde o herói está agora. Quem o move é `moverFlecha`.
export const criarArremesso = (origem, alvo, dano) => ({
  x: origem.x, y: origem.y, angulo: Math.atan2(alvo.y - origem.y, alvo.x - origem.x),
  resta: ARREMESSO.alcance, velocidade: ARREMESSO.velocidade, dano,
});

// Onde a arma cai. Dentro da água, de um muro ou de uma árvore, vai para o chão livre mais perto.
export function chaoLivre(mapa, ponto) {
  const { x, y } = tileEm(ponto);
  if (!mapa.solido(x, y)) return { x: ponto.x, y: ponto.y };
  let melhor = null;
  let menor = Infinity;
  for (let ty = 0; ty < mapa.altura; ty++) {
    for (let tx = 0; tx < mapa.largura; tx++) {
      const centro = centroDoTile(tx, ty);
      const distancia = Math.hypot(centro.x - ponto.x, centro.y - ponto.y);
      if (distancia >= menor || mapa.solido(tx, ty)) continue;
      menor = distancia;
      melhor = centro;
    }
  }
  return melhor;
}

export function decidirBusca(goblin, lugar, agora, sorteio = Math.random()) {
  if (sorteio >= ARREMESSO.chanceDeBuscar) return false;
  goblin.buscaArma = { lugar, ate: agora + ARREMESSO.desiste, rota: null, indo: false };
  return true;
}

// Um passo da busca da arma. Devolve 'pegou', 'desistiu', 'lutando' (o herói está perto demais),
// ou { ponto, calculou } como em `buscar`.
export function buscarArma(goblin, { mapa, origem, folga, podeCalcular, distancia, ve }, agora) {
  const { buscaArma } = goblin;
  const { lugar, ate } = buscaArma;
  buscaArma.indo = false;
  if (agora >= ate) return 'desistiu';
  if (ve && distancia <= ARREMESSO.luta) return 'lutando';
  if (Math.hypot(lugar.x - origem.x, lugar.y - origem.y) <= ARREMESSO.pega) return 'pegou';
  buscaArma.indo = true;
  if (!buscaArma.rota) {
    if (!podeCalcular) return { ponto: null, calculou: false };
    buscaArma.rota = criarRota(mapa, lugar, origem, Infinity, agora);
    return buscaArma.rota ? { ponto: null, calculou: true } : 'desistiu';
  }
  const ponto = seguirRota(mapa, buscaArma.rota, origem, folga, agora);
  if (!ponto) buscaArma.rota = null; // preso: calcula outro caminho
  return { ponto, calculou: false };
}
