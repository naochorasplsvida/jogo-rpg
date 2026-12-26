// Números do combate. Tempos em milissegundos, distâncias em pixels do mapa (1 quadrado = 16).
export const HEROI = {
  vida: 100,
  velocidade: 82,
  dano: 20,
  critico: 0.05, // chance sem nenhum ponto em Sorte
  danoCritico: 2, // quantas vezes o dano normal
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
  durabilidade: 130,
  espera: 800, // depois de defender, até poder defender de novo
  erguido: 400, // quanto dura o gesto de defender
  velocidade: 0.9, // do goblin que anda com o escudo erguido
  // Atingido durante o "!", com que chance ele defende ou leva o golpe sem parar o ataque.
  // No que sobra, erra a defesa: leva o golpe e perde o ataque.
  noAviso: { defende: 0.6, continua: 0.2 },
  chanceDeDefender: 0.8, // fora do "!"
  // Golpes seguidos do herói por perto fazem o goblin segurar o escudo erguido até eles pararem.
  insistencia: { golpes: 3, intervalo: 700, distancia: 64, guarda: 1000 },
  chanceDeAtacar: 0.5, // sem arma, quantos ataques são com o escudo; os outros são socos
  gasto: 10, // durabilidade perdida em cada golpe de escudo que acerta
  chanceDeAtordoar: 0.2,
  atordoa: 500, // quanto tempo o herói fica sem andar nem atacar
  atordoaDeNovo: 1200, // quando o novo atordoamento vem logo depois do anterior
  logoDepois: 2000, // contado do fim do anterior
  protecao: 3000, // depois do atordoamento longo, sem poder ser atordoado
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
    golpesVistos: 0,
    ultimoVisto: -Infinity,
  };
}

// O goblin vê cada golpe do herói por perto, mesmo os que não o alcançam. Depois de alguns seguidos,
// larga o que estava fazendo e fica em guarda.
export function perceberGolpe(goblin, agora) {
  if (!goblin.escudo || goblin.estado === 'parado') return;
  const { golpes, intervalo, guarda } = ESCUDO.insistencia;
  goblin.golpesVistos = agora - goblin.ultimoVisto <= intervalo ? goblin.golpesVistos + 1 : 1;
  goblin.ultimoVisto = agora;
  if (goblin.golpesVistos < golpes) return;
  goblin.estado = 'guarda';
  goblin.ate = agora + guarda;
}

// O que ele faz com um golpe que o alcança: 'defende', 'continua' (leva o dano, mas o ataque dele sai)
// ou 'erra' (leva o dano e é interrompido).
export function reagir(goblin, agora, sorteio = Math.random()) {
  if (!goblin.escudo) return 'erra';
  if (goblin.estado === 'guarda') return 'defende';
  let reacao = 'erra';
  if (goblin.estado === 'preparando') {
    const { defende, continua } = ESCUDO.noAviso;
    if (sorteio < defende) reacao = 'defende';
    else if (sorteio < defende + continua) reacao = 'continua';
  } else if (goblin.estado === 'perseguindo' || goblin.estado === 'descansando') {
    if (sorteio < ESCUDO.chanceDeDefender) reacao = 'defende';
  }
  return reacao === 'defende' && agora < goblin.defendeEm ? 'erra' : reacao;
}

// O dano vai todo para o escudo. Defender durante o "!" troca o ataque pela defesa.
export function aparar(goblin, dano, agora) {
  goblin.escudo = Math.max(0, goblin.escudo - dano);
  goblin.defendeEm = agora + ESCUDO.espera;
  if (goblin.estado === 'preparando' || (!goblin.escudo && goblin.estado === 'guarda')) goblin.estado = 'perseguindo';
}

export const atacaComEscudo = (goblin, armado, sorteio = Math.random()) => (
  goblin.escudo > 0 && !armado && sorteio < ESCUDO.chanceDeAtacar
);

// Um golpe de escudo que acertou: gasta o escudo e devolve true se atordoa o herói.
export function baterComEscudo(goblin, sorteio = Math.random()) {
  goblin.escudo = Math.max(0, goblin.escudo - ESCUDO.gasto);
  return sorteio < ESCUDO.chanceDeAtordoar;
}

// `ate` é quando acaba, ou acabou, o último atordoamento do herói. Devolve o mesmo objeto se ele não puder
// ser atordoado agora: já está, ou acabou de sair do atordoamento longo.
export const SEM_ATORDOAR = { ate: -Infinity, livreAte: -Infinity };
export function atordoarHeroi(anterior, agora) {
  if (agora < anterior.ate || agora < anterior.livreAte) return anterior;
  if (agora - anterior.ate > ESCUDO.logoDepois) return { ate: agora + ESCUDO.atordoa, livreAte: -Infinity };
  const ate = agora + ESCUDO.atordoaDeNovo;
  return { ate, livreAte: ate + ESCUDO.protecao };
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
    default: // descansando, atordoado ou em guarda
      if (agora >= goblin.ate) goblin.estado = 'perseguindo';
      return false;
  }
}
