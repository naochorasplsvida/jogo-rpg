import { BUSCA, SOM, cienteDoHeroi, receberPista } from './busca.js';

// Números do combate. Tempos em milissegundos, distâncias em pixels do mapa (1 quadrado = 16).
export const HEROI = {
  vida: 100,
  velocidade: 82,
  dano: 20,
  danoDoSoco: 16, // sem nenhuma arma equipada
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
  // Conforme a arma, também no contra-golpe; o ataque normal com o escudo vale um soco. `escudo` é o arremessado.
  dano: { punho: 10, adaga: 20, faca: 25, escudo: 10 },
  visao: 112,
  desiste: 192, // distância em que perde o herói (12 quadrados)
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
  atordoa: 800, // quanto tempo o herói fica sem andar nem atacar
  protecao: 1000, // depois do atordoamento, sem poder ser atordoado de novo
  virada: 500, // só defende quem já estava virado para o herói há este tempo
  costas: (100 * Math.PI) / 180, // a partir deste desvio, o golpe vem pelas costas
};

// Contra-golpe: a resposta do goblin em guarda a quem ataca sem parar.
export const CONTRA = {
  chance: 0.5, // a cada golpe defendido em guarda
  comEscudo: { semArma: 0.6, armado: 0.5 }, // chance de ser com o escudo; no resto, usa a mão ou a arma
  dano: 5, // do escudo; mão e arma causam o dano de sempre
  chanceDeAtordoar: 0.5, // só com o escudo
  aviso: 150, // "!" curto: não dá tempo de sair segurando o botão
  intervalo: 1200, // entre dois contra-golpes do mesmo goblin
  folga: 100, // um toque dado até este tempo depois da espera ainda é atacar sem parar
  alcance: 36, // durante o "!" ele avança, então quem recua não escapa
  avanco: 110, // velocidade desse avanço
};

// Os goblins do começo são sempre estes, na ordem do mapa. O sorteio de nascimento.js vale para os que aparecem depois.
export const PRIMEIROS = [
  { arma: 'adaga', escudo: false }, { arma: 'faca', escudo: false }, { arma: 'punho', escudo: false },
  { arma: 'adaga', escudo: true }, { arma: 'faca', escudo: false }, { arma: 'punho', escudo: true },
  { arma: 'punho', escudo: true },
];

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
// se a arma já alcança algum na direção em que o jogador anda (rumo), a escolha dele vem antes.
export function escolherAlvo(origem, rumo, alvos, livre, arma = HEROI) {
  const distancia = ({ x, y }) => Math.hypot(x - origem.x, y - origem.y);
  const proximos = alvos
    .filter((alvo) => distancia(alvo) <= arma.mira && livre(alvo))
    .sort((a, b) => distancia(a) - distancia(b));
  const naFrente = (rumo.x || rumo.y) && proximos.find((alvo) => golpeAcerta(origem, Math.atan2(rumo.y, rumo.x), alvo, arma));
  return naFrente || proximos[0];
}

// `casa` é em volta de onde ele passeia; sem ela, passeia pelo mapa todo.
export function criarGoblin({ escudo = false, casa = null } = {}) {
  return {
    ...criarLutador(GOBLIN.vida),
    estado: 'parado', // sem saber do herói: descansa ou passeia (ver busca.js)
    ate: 0,
    casa,
    descansaAte: 0,
    pista: null, // aonde vai procurar o herói
    rota: null,
    viuEm: -Infinity, // quando viu o herói pela última vez
    gritaEm: 0, // quando pode avisar os outros
    duvidaAte: 0, // enquanto mostra o "?"
    descanso: GOBLIN.descanso,
    firmeza: 0, // chance de não perder o ataque ao ser atingido durante o "!"
    escudo: escudo ? ESCUDO.durabilidade : 0,
    escudoMaximo: escudo ? ESCUDO.durabilidade : 0,
    defendeEm: 0, // quando pode defender de novo
    golpesVistos: 0,
    ultimoVisto: -Infinity,
    olhares: [{ angulo: Math.PI / 2, ate: Infinity }], // para onde olha e para onde olhou há pouco
    contra: null, // o contra-golpe que está por vir
    sangra: null, // enquanto sangra por uma flecha (ver arco.js)
    contraEm: 0, // quando pode contra-golpear de novo
    fogeDesde: null, // desde quando o herói se afasta dele (ver arremesso.js)
    fugiuEm: -Infinity,
    arremessaEm: 0, // quando pode arremessar a arma de novo
    buscaArma: null, // a arma arremessada que vai buscar
  };
}

// O goblin vê cada golpe do herói por perto, mesmo os que não o alcançam. Depois de alguns seguidos,
// larga o que estava fazendo e fica em guarda.
export function perceberGolpe(goblin, agora) {
  if (!goblin.escudo || !cienteDoHeroi(goblin)) return;
  const { golpes, intervalo, guarda } = ESCUDO.insistencia;
  goblin.golpesVistos = agora - goblin.ultimoVisto <= intervalo ? goblin.golpesVistos + 1 : 1;
  goblin.ultimoVisto = agora;
  if (goblin.golpesVistos < golpes) return;
  goblin.estado = 'guarda';
  goblin.ate = agora + guarda;
}

// Chamada sempre que o goblin olha para algum lado. Guarda para onde ele olhava antes, até deixar de importar.
export function olhar(goblin, angulo, agora) {
  const atual = goblin.olhares.at(-1);
  if (atual.angulo === angulo) return;
  atual.ate = agora;
  goblin.olhares = goblin.olhares.filter(({ ate }) => agora - ate < ESCUDO.virada);
  goblin.olhares.push({ angulo, ate: Infinity });
}

// Falso se o golpe vem pelas costas, ou viria se o goblin não tivesse se virado em cima da hora.
export function estaDeFrente(goblin, angulo, agora) {
  return goblin.olhares.every((olhado) => (
    agora - olhado.ate >= ESCUDO.virada
    || Math.cos(olhado.angulo - angulo) >= Math.cos(ESCUDO.costas)
  ));
}

// O que ele faz com um golpe que o alcança: 'defende', 'continua' (leva o dano, mas o ataque dele sai)
// ou 'erra' (leva o dano e é interrompido).
export function reagir(goblin, agora, sorteio = Math.random(), deFrente = true, sorteioFirme = Math.random()) {
  const reacao = usarEscudo(goblin, agora, sorteio, deFrente);
  const firme = reacao === 'erra' && goblin.estado === 'preparando' && sorteioFirme < goblin.firmeza;
  return firme ? 'continua' : reacao;
}

function usarEscudo(goblin, agora, sorteio, deFrente) {
  if (!goblin.escudo) return 'erra';
  if (goblin.estado === 'guarda') return deFrente ? 'defende' : 'erra';
  let reacao = 'erra';
  if (goblin.estado === 'preparando') {
    const { defende, continua } = ESCUDO.noAviso;
    if (sorteio < defende) reacao = 'defende';
    else if (sorteio < defende + continua) reacao = 'continua';
  } else if (goblin.estado === 'perseguindo' || goblin.estado === 'descansando') {
    if (sorteio < ESCUDO.chanceDeDefender) reacao = 'defende';
  }
  return reacao === 'defende' && (!deFrente || agora < goblin.defendeEm) ? 'erra' : reacao;
}

// O dano vai todo para o escudo. Defender durante o "!" troca o ataque pela defesa.
export function aparar(goblin, dano, agora) {
  goblin.escudo = Math.max(0, goblin.escudo - dano);
  goblin.defendeEm = agora + ESCUDO.espera;
  if (goblin.estado === 'preparando' || (!goblin.escudo && goblin.estado === 'guarda')) goblin.estado = 'perseguindo';
}

// Chamada a cada golpe defendido de quem ataca sem parar. Com o escudo, o contra-golpe sai junto com o próximo golpe
// do herói; com a mão ou a arma, em qualquer momento até lá.
export function planejarContraGolpe(goblin, armado, agora, sorteios = [Math.random(), Math.random(), Math.random()]) {
  const [chance, tipo, momento] = sorteios;
  if (goblin.estado !== 'guarda' || goblin.contra || agora < goblin.contraEm || chance >= CONTRA.chance) return;
  const comEscudo = tipo < CONTRA.comEscudo[armado ? 'armado' : 'semArma'];
  const ate = agora + (comEscudo ? HEROI.esperaAtaque : CONTRA.aviso + momento * (HEROI.esperaAtaque - CONTRA.aviso));
  goblin.contra = { comEscudo, avisou: false, ate };
}

// Mostra o "!" na hora certa e devolve true quando o golpe com a mão ou a arma sai. O de escudo espera o do
// herói (ver `contraGolpearComEscudo`). `insiste`: o herói continua atacando sem parar.
export function seguirContraGolpe(goblin, { insiste, perto }, agora) {
  const { contra } = goblin;
  if (!contra) return false;
  if (goblin.estado !== 'guarda' || (!contra.avisou && !insiste)) {
    goblin.contra = null;
    return false;
  }
  if (!contra.avisou && agora >= contra.ate - CONTRA.aviso) {
    if (perto) contra.avisou = true;
    else goblin.contra = null;
  }
  if (!goblin.contra || agora < contra.ate + (contra.comEscudo ? CONTRA.folga : 0)) return false;
  goblin.contra = null;
  if (contra.comEscudo) return false; // o herói parou a tempo
  goblin.contraEm = agora + CONTRA.intervalo;
  return true;
}

// Chamada quando o golpe do herói sai. Devolve { dano, atordoa }, ou null se não há contra-golpe de escudo.
export function contraGolpearComEscudo(goblin, agora, sorteio = Math.random()) {
  if (goblin.estado !== 'guarda' || !goblin.contra?.comEscudo || !goblin.contra.avisou) return null;
  goblin.contra = null;
  goblin.contraEm = agora + CONTRA.intervalo;
  return { dano: CONTRA.dano, atordoa: sorteio < CONTRA.chanceDeAtordoar };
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
// ser atordoado agora: já está, ou ainda está protegido pelo anterior.
export const SEM_ATORDOAR = { ate: -Infinity, livreAte: -Infinity };
export function atordoarHeroi(anterior, agora) {
  if (agora < anterior.ate || agora < anterior.livreAte) return anterior;
  const ate = agora + ESCUDO.atordoa;
  return { ate, livreAte: ate + ESCUDO.protecao };
}

export function atordoar(goblin, agora) {
  goblin.estado = 'atordoado';
  goblin.ate = agora + GOBLIN.atordoado;
}

// Decide o que o goblin faz neste instante. Devolve true no momento em que o golpe sai.
// visao = { distancia até o herói, ve: se não há obstáculo no meio, alvo: onde ele está, rumo: para onde anda }
export function pensarGoblin(goblin, { distancia, ve, alvo, rumo }, agora) {
  if (ve && distancia <= (cienteDoHeroi(goblin) ? GOBLIN.desiste : GOBLIN.visao)) goblin.viuEm = agora;
  switch (goblin.estado) {
    case 'parado':
    case 'procurando':
      if (goblin.viuEm === agora) {
        Object.assign(goblin, { estado: 'perseguindo', pista: null, rota: null, duvidaAte: 0, gritaEm: agora + SOM.primeiro });
      }
      return false;
    case 'perseguindo':
      if (distancia > GOBLIN.desiste || agora - goblin.viuEm >= BUSCA.memoria) {
        receberPista(goblin, alvo, rumo);
        goblin.duvidaAte = agora + BUSCA.duvida;
      } else if (ve && distancia <= GOBLIN.distanciaAtaque) {
        goblin.estado = 'preparando';
        goblin.ate = agora + GOBLIN.preparo;
      }
      return false;
    case 'preparando':
      if (agora < goblin.ate) return false;
      goblin.estado = 'descansando';
      goblin.ate = agora + goblin.descanso;
      return true;
    case 'mirando': // um arremesso (ver arremesso.js)
      return false;
    default: // descansando, atordoado ou em guarda
      if (agora >= goblin.ate) goblin.estado = goblin.pista ? 'procurando' : 'perseguindo';
      return false;
  }
}
