// Números do combate. Tempos em milissegundos, distâncias em pixels do mapa (1 quadrado = 16).
export const HEROI = {
  vida: 100,
  velocidade: 82,
  dano: 20,
  alcance: 28,
  mira: 64, // no toque, o herói se vira para o goblin mais perto até esta distância
  abertura: Math.PI * 0.8, // largura do golpe, em radianos
  esperaAtaque: 600, // tempo mínimo entre dois golpes
  toqueAntecipado: 200, // no fim da espera, um toque fica guardado e o golpe sai assim que puder
  invulneravel: 700, // tempo sem levar outro dano depois de ser atingido
};

export const GOBLIN = {
  vida: 80,
  velocidade: 46,
  dano: { punho: 15, adaga: 20, faca: 20 }, // conforme a arma
  visao: 112,
  desiste: 190, // distância em que para de perseguir
  distanciaAtaque: 18,
  alcance: 25,
  preparo: 420, // aviso antes do golpe: é a chance de o jogador recuar
  descanso: 650,
  atordoado: 260,
  golpe: 240, // duração da animação de ataque
  armas: ['adaga', 'faca', 'punho'], // distribuídas em sequência
};

export function criarLutador(vida) {
  return { vida, vidaMaxima: vida, protegidoAte: 0 };
}

// Aplica o dano e devolve true se ele valeu.
export function sofrerDano(lutador, dano, agora, invulneravel = 0) {
  if (lutador.vida <= 0 || agora < lutador.protegidoAte) return false;
  lutador.vida = Math.max(0, lutador.vida - dano);
  lutador.protegidoAte = agora + invulneravel;
  return true;
}

export function golpeAcerta(origem, angulo, alvo, { alcance, abertura }) {
  const dx = alvo.x - origem.x;
  const dy = alvo.y - origem.y;
  const distancia = Math.hypot(dx, dy);
  if (distancia > alcance) return false;
  if (distancia < 8) return true; // colado no herói: acerta para qualquer lado
  const diferenca = Math.atan2(dy, dx) - angulo;
  return Math.abs(Math.atan2(Math.sin(diferenca), Math.cos(diferenca))) <= abertura / 2;
}

// O alvo sem obstáculo no meio para onde o herói se vira no toque, ou undefined. Vale o mais perto;
// se a espada já alcança algum na direção em que o jogador anda (rumo), a escolha dele vem antes.
export function escolherAlvo(origem, rumo, alvos, livre) {
  const distancia = ({ x, y }) => Math.hypot(x - origem.x, y - origem.y);
  const proximos = alvos
    .filter((alvo) => distancia(alvo) <= HEROI.mira && livre(alvo))
    .sort((a, b) => distancia(a) - distancia(b));
  const naFrente = (rumo.x || rumo.y) && proximos.find((alvo) => golpeAcerta(origem, Math.atan2(rumo.y, rumo.x), alvo, HEROI));
  return naFrente || proximos[0];
}

export function criarGoblin() {
  return { ...criarLutador(GOBLIN.vida), estado: 'parado', ate: 0 };
}

export function atordoar(goblin, agora) {
  goblin.estado = 'atordoado';
  goblin.ate = agora + GOBLIN.atordoado;
}

// Decide o que o goblin faz neste instante. Devolve true no momento em que o golpe sai.
// visao = { distancia até o herói, ve: se não há obstáculo no meio }
export function pensarGoblin(goblin, { distancia, ve }, agora) {
  switch (goblin.estado) {
    case 'parado':
      if (ve && distancia <= GOBLIN.visao) goblin.estado = 'perseguindo';
      return false;
    case 'perseguindo':
      if (distancia > GOBLIN.desiste) {
        goblin.estado = 'parado';
      } else if (ve && distancia <= GOBLIN.distanciaAtaque) {
        goblin.estado = 'preparando';
        goblin.ate = agora + GOBLIN.preparo;
      }
      return false;
    case 'preparando':
      if (agora < goblin.ate) return false;
      goblin.estado = 'descansando';
      goblin.ate = agora + GOBLIN.descanso;
      return true;
    default: // descansando ou atordoado
      if (agora >= goblin.ate) goblin.estado = 'perseguindo';
      return false;
  }
}
