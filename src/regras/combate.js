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
  armas: ['adaga', 'faca'],
};

export const ESCUDO = {
  durabilidade: 200,
  espera: 800, // depois de defender, até poder defender de novo
  erguido: 220, // quanto dura o gesto de defender
  chanceDeAtacar: 0.5, // sem arma, quantos ataques são com o escudo; os outros são socos
  gasto: 10, // durabilidade perdida em cada golpe de escudo que acerta
  chanceDeAtordoar: 0.2,
  atordoa: 500, // quanto tempo o herói fica sem andar nem atacar
};

// Tipos de goblin e a chance de cada um no sorteio (a soma é 100).
export const TIPOS = [
  { chance: 25, armado: false, escudo: false },
  { chance: 35, armado: true, escudo: false },
  { chance: 25, armado: false, escudo: true },
  { chance: 15, armado: true, escudo: true },
];

// Os goblins do começo são sempre estes, na ordem do mapa. O sorteio vale para os que aparecem depois.
export const PRIMEIROS = [
  { arma: 'adaga', escudo: false }, { arma: 'faca', escudo: false }, { arma: 'punho', escudo: false },
  { arma: 'adaga', escudo: true }, { arma: 'faca', escudo: false }, { arma: 'punho', escudo: true },
  { arma: 'punho', escudo: true },
];

export function sortearTipo(sorteio = Math.random(), sorteioDaArma = Math.random()) {
  let resto = sorteio * 100;
  const tipo = TIPOS.find(({ chance }) => (resto -= chance) < 0) ?? TIPOS.at(-1);
  const arma = tipo.armado ? GOBLIN.armas[Math.floor(sorteioDaArma * GOBLIN.armas.length)] : 'punho';
  return { arma, escudo: tipo.escudo };
}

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

// `cacador` já nasce atrás do herói e nunca desiste.
export function criarGoblin({ escudo = false, cacador = false } = {}) {
  return {
    ...criarLutador(GOBLIN.vida),
    estado: cacador ? 'perseguindo' : 'parado',
    ate: 0,
    cacador,
    escudo: escudo ? ESCUDO.durabilidade : 0,
    defendeEm: 0, // quando pode defender de novo
  };
}

// Tenta aparar um golpe do herói. Se der, o dano vai todo para o escudo. Durante o "!" e atordoado,
// o goblin está aberto. Defender não interrompe o que ele estava fazendo.
export function defender(goblin, dano, agora) {
  const atento = goblin.estado === 'perseguindo' || goblin.estado === 'descansando';
  if (!goblin.escudo || !atento || agora < goblin.defendeEm) return false;
  goblin.escudo = Math.max(0, goblin.escudo - dano);
  goblin.defendeEm = agora + ESCUDO.espera;
  return true;
}

export const atacaComEscudo = (goblin, armado, sorteio = Math.random()) => (
  goblin.escudo > 0 && !armado && sorteio < ESCUDO.chanceDeAtacar
);

// Um golpe de escudo que acertou: gasta o escudo e devolve true se atordoa o herói.
export function baterComEscudo(goblin, sorteio = Math.random()) {
  goblin.escudo = Math.max(0, goblin.escudo - ESCUDO.gasto);
  return sorteio < ESCUDO.chanceDeAtordoar;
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
      if (distancia > GOBLIN.desiste && !goblin.cacador) {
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
