// O goblin sem o herói à vista: segue uma pista até o fim ou passeia pelo mapa.
import { TILE, centroDoTile } from './mapa.js';
import { calcularDistancias, caminhoLivre, passosAte, proximoPasso, tileEm } from './navegacao.js';

export const BUSCA = {
  memoria: 2000, // tempo sem ver o herói até perdê-lo
  duvida: 1500, // quanto dura o "?"
  adiante: 5, // blocos que ele segue na direção em que o herói ia
  pista: 5 * TILE, // erro da pista de quem nasce depois da vitória
  passeio: {
    velocidade: 0.6, // vezes a de sempre
    descanso: { menor: 500, maior: 1500 },
    pertoDeCasa: 8 * TILE, // os primeiros; depois de procurar o herói, voltam para lá
    alcance: 12 * TILE, // de um descanso ao outro, para quem anda pelo mapa todo
    passos: 24, // caminho mais longo que isso: escolhe outro lugar
  },
  chegou: 10,
  preso: 1000, // tempo sem sair do lugar até desistir do caminho
};

// Quem está vendo o herói avisa os goblins desocupados por perto, até através das paredes.
export const SOM = {
  alcance: 7 * TILE,
  primeiro: 500, // depois de ver o herói
  intervalo: 3000,
  erro: 2 * TILE, // quem ouve vai para perto do herói, não para o lugar exato
};

export const cienteDoHeroi = ({ estado }) => estado !== 'parado' && estado !== 'procurando';

// `rumo` é para onde o herói ia, com tamanho 1, ou null.
export function receberPista(goblin, alvo, rumo = null) {
  goblin.pista = { alvo, rumo, adiante: null };
  goblin.rota = null;
  if (goblin.estado !== 'atordoado') goblin.estado = 'procurando'; // atordoado, começa depois
}

// Apanhou sem saber do herói: estranha, com o "?", e vai ver de onde o golpe veio.
export function estranhar(goblin, lugar, agora) {
  receberPista(goblin, lugar);
  goblin.duvidaAte = agora + BUSCA.duvida;
}

// O herói ficou invisível: quem sabia dele o perde na hora, larga o ataque e procura onde o viu por último.
export function perderHeroi(goblin, alvo, rumo, agora) {
  goblin.contra = null;
  if (!cienteDoHeroi(goblin) || goblin.pista) return;
  estranhar(goblin, alvo, agora);
  goblin.pista.rumo = rumo;
}

// Atingido por quem ele não vê: confuso, sai do local, para longe de onde o golpe veio.
export function fugirDoLocal(goblin, mapa, lugar, origem, agora) {
  const angulo = Math.atan2(lugar.y - origem.y, lugar.x - origem.x);
  const rumos = [0, 1, -1, 2, -2, 3, -3, 4].map((giro) => angulo + giro * (Math.PI / 4))
    .map((a) => ({ x: Math.cos(a), y: Math.sin(a) }));
  const livre = ({ x, y }) => [2, 3].every((blocos) => {
    const tile = tileEm({ x: lugar.x + x * blocos * TILE, y: lugar.y + y * blocos * TILE });
    return !mapa.solido(tile.x, tile.y);
  });
  estranhar(goblin, lugar, agora);
  Object.assign(goblin.pista, { rumo: rumos.find(livre) ?? rumos[0], adiante: BUSCA.adiante, confuso: true });
}

// O que ele está fazendo, para a opção de ver a visão dos goblins.
export function atividade({ estado, pista, buscaArma }) {
  if (buscaArma?.indo) return 'arma';
  if (pista) return pista.confuso ? 'confuso' : 'procurando';
  return estado === 'parado' ? 'passeando' : 'perseguindo';
}

// Devolve true no instante em que o goblin avisa os outros. Só avisa quem vê o herói agora; com pista,
// ele ainda não o percebeu: é o caso de quem uma flecha atordoou de surpresa.
export function gritar(goblin, agora) {
  if (goblin.viuEm !== agora || !cienteDoHeroi(goblin) || goblin.pista || agora < goblin.gritaEm) return false;
  goblin.gritaEm = agora + SOM.intervalo;
  return true;
}

// Só ouve quem não está ocupado: nem lutando, nem seguindo outra pista. `distancia` é até quem gritou.
// Não mostra o "?", que é só de quem perdeu o herói ou apanhou sem saber dele.
// Devolve true se ouviu.
export function ouvir(goblin, distancia, lugar) {
  if (goblin.estado !== 'parado' || distancia > SOM.alcance) return false;
  receberPista(goblin, lugar());
  return true;
}

// Perto do herói, sem ser o lugar exato. `distancias` vem de calcularDistancias, a partir dele.
export function sortearPista(mapa, distancias, heroi, sorteio = Math.random(), erro = BUSCA.pista) {
  const lugares = [];
  for (let i = 0; i < distancias.length; i++) {
    const x = i % mapa.largura;
    const y = Math.floor(i / mapa.largura);
    if (distancias[i] < 0 || mapa.solido(x, y)) continue;
    const lugar = centroDoTile(x, y);
    if (Math.hypot(lugar.x - heroi.x, lugar.y - heroi.y) <= erro) lugares.push(lugar);
  }
  return lugares[Math.floor(sorteio * lugares.length)] ?? heroi;
}

// Null se não há caminho de até `maximo` quadrados.
export function criarRota(mapa, destino, origem, maximo, agora) {
  const distancias = calcularDistancias(mapa, destino);
  const passos = passosAte(mapa, distancias, origem);
  if (passos < 0 || passos > maximo) return null;
  return { destino, distancias, tile: null, proximo: null, parada: origem, desde: agora };
}

// O próximo ponto do caminho, ou null se chegou ou ficou preso.
export function seguirRota(mapa, rota, origem, folga, agora) {
  const { destino, parada } = rota;
  if (Math.hypot(destino.x - origem.x, destino.y - origem.y) <= BUSCA.chegou) return null;
  if (Math.hypot(parada.x - origem.x, parada.y - origem.y) > 4) Object.assign(rota, { parada: origem, desde: agora });
  else if (agora - rota.desde > BUSCA.preso) return null;
  const tile = tileEm(origem);
  if (tile.x !== rota.tile?.x || tile.y !== rota.tile?.y) { // só refaz a conta ao mudar de quadrado
    rota.tile = tile;
    rota.proximo = caminhoLivre(mapa, origem, destino, folga) ? destino : proximoPasso(mapa, rota.distancias, origem, destino);
  }
  return rota.proximo;
}

function passear(goblin, agora, sorteio) {
  const { menor, maior } = BUSCA.passeio.descanso;
  goblin.estado = 'parado';
  goblin.pista = null;
  goblin.descansaAte = agora + menor + sorteio() * (maior - menor);
}

// Escolhe o próximo caminho. Devolve true se calculou um, mesmo que não sirva.
function escolherRota(goblin, mapa, origem, agora, sorteio) {
  const { pista } = goblin;
  if (goblin.estado === 'procurando') {
    if (pista.adiante === null) {
      pista.adiante = pista.rumo ? BUSCA.adiante : 0;
      goblin.rota = criarRota(mapa, pista.alvo, origem, Infinity, agora);
      return true;
    }
    // O ponto mais longe naquela direção aonde dá para ir sem uma volta grande.
    while (pista.adiante > 0) {
      const blocos = pista.adiante--;
      const { x, y } = tileEm({ x: pista.alvo.x + pista.rumo.x * blocos * TILE, y: pista.alvo.y + pista.rumo.y * blocos * TILE });
      if (mapa.solido(x, y)) continue;
      goblin.rota = criarRota(mapa, centroDoTile(x, y), origem, blocos + 4, agora);
      if (goblin.rota) pista.adiante = 0;
      return true;
    }
    passear(goblin, agora, sorteio);
    return false;
  }
  if (agora < goblin.descansaAte) return false;
  const { pertoDeCasa, alcance, passos } = BUSCA.passeio;
  const centro = goblin.casa ?? origem;
  const angulo = sorteio() * Math.PI * 2;
  const distancia = Math.sqrt(sorteio()) * (goblin.casa ? pertoDeCasa : alcance);
  const { x, y } = tileEm({ x: centro.x + Math.cos(angulo) * distancia, y: centro.y + Math.sin(angulo) * distancia });
  if (mapa.solido(x, y)) return false; // sorteia outro na próxima imagem
  const voltando = goblin.casa && Math.hypot(centro.x - origem.x, centro.y - origem.y) > pertoDeCasa;
  goblin.rota = criarRota(mapa, centroDoTile(x, y), origem, voltando ? Infinity : passos, agora);
  return true;
}

// Para onde ir agora, ou null para ficar parado. Calcular um caminho pesa: só com `podeCalcular`,
// e `calculou` diz se foi usado.
export function buscar(goblin, { mapa, origem, folga, podeCalcular }, agora, sorteio = Math.random) {
  if (goblin.rota) {
    const ponto = seguirRota(mapa, goblin.rota, origem, folga, agora);
    if (ponto) return { ponto, calculou: false };
    goblin.rota = null;
    if (goblin.estado === 'parado') passear(goblin, agora, sorteio);
  }
  const calculou = podeCalcular && escolherRota(goblin, mapa, origem, agora, sorteio);
  return { ponto: null, calculou };
}
