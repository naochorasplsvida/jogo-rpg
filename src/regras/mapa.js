// O mapa é um desenho em texto: cada letra é um quadrado de 16 x 16 pixels.
// Para mudar o cenário, edite as linhas abaixo (todas com o mesmo comprimento).
//   .  grama        ,  flores       =  caminho de terra   _  piso de pedra
//   T  árvore       ~  água         #  muro
//   H  onde o herói começa          G  onde nasce um goblin       B  baú
export const TILE = 16;

// Tamanho dos desenhos, em pixels, a partir do pé. Passa do quadrado que eles ocupam no mapa.
export const ALTURA_MURO = 44;
export const ARVORE = { esquerda: 24, direita: 25, altura: 54 }; // já conta o balanço do vento

export const DESENHO = [
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TT....TT.....TT.TTT.,T.T,TT.TTTTTT....TT',
  'T...............,......,.T.......,..T..T',
  'TT................T..T.......T..,..,..TT',
  'T....###########,......................T',
  'TT...#____B____#..T...G...,.....,......T',
  'T....#______G__#......,..~~~~~~~.,G.T.TT',
  'TT...#__#_______.,.,...~~~~~~~~~~~....TT',
  'TT...#______#___..T....~~~~~~~~~~~.....T',
  'TT.,.#__G______#.T.....~~~~~~~~~~~.....T',
  'T....#_________#,......~~~~~~~~~~~.....T',
  'T.T..####__#####..,..,.~~~~~~~~~~~.....T',
  'T,.......==......,.......~~~~~~~....,.TT',
  'TT,....,.==..,,..TT.T......,...........T',
  'T.....,..==,....................==.T..,T',
  'TT.T....T=G...,T..,.............=G,...TT',
  'TT.......==.......,............T==..T..T',
  'TT....T..==..,...........T.T...,==.....T',
  'T........==..........,.,,.,...,.==T...TT',
  'TT.T...,.==..,..................==..,..T',
  'T.......T=========================....TT',
  'T.T......=========H========G======...,.T',
  'TT.......T..,.T........................T',
  'TT...................................,.T',
  'TT..,T.........,.T......T..............T',
  'T..........,.T.,.....,...,.........,..TT',
  'TT.T.T..T,..TT....T.....TT.T.,...,TT.T.T',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
];

const SOLIDOS = new Set(['T', '~', '#']);

export function lerMapa(desenho = DESENHO) {
  const altura = desenho.length;
  const largura = desenho[0].length;
  if (desenho.some((linha) => linha.length !== largura)) {
    throw new Error('Todas as linhas do mapa precisam ter o mesmo comprimento.');
  }

  let heroi = null;
  let bau = null; // só um por mapa
  const goblins = [];
  const celulas = desenho.map((linha, y) => [...linha].map((letra, x) => {
    if (letra !== 'H' && letra !== 'G' && letra !== 'B') return letra;
    const centro = centroDoTile(x, y);
    if (letra === 'H') heroi = centro;
    else if (letra === 'B') bau = { x: centro.x, y: centro.y + 5, tile: { x, y } }; // a base do desenho
    else goblins.push(centro);
    return chaoAoRedor(desenho, x, y);
  }));
  if (!heroi) throw new Error('O mapa precisa de um H, onde o herói começa.');

  const solido = (x, y) => SOLIDOS.has(celulas[y]?.[x] ?? '#') || (bau?.tile.x === x && bau.tile.y === y);
  // As árvores da borda formam uma parede contínua; as outras têm tronco redondo.
  const troncos = [];
  celulas.forEach((linha, y) => linha.forEach((letra, x) => {
    const naBorda = x === 0 || y === 0 || x === largura - 1 || y === altura - 1;
    if (letra === 'T' && !naBorda) troncos.push({ ...centroDoTile(x, y), tile: { x, y } });
  }));
  const comTronco = new Set(troncos.map(({ tile }) => tile.y * largura + tile.x));
  // Muro, água, baú e borda ocupam o quadrado todo; uma árvore ocupa só o círculo do tronco.
  const tronco = (x, y) => x >= 0 && x < largura && comTronco.has(y * largura + x);
  const fechado = (x, y) => solido(x, y) && !tronco(x, y);
  return { largura, altura, celulas, heroi, goblins, bau, solido, fechado, troncos };
}

export function centroDoTile(x, y) {
  return { x: (x + 0.5) * TILE, y: (y + 0.5) * TILE };
}

// H, G e B marcam uma posição, não um terreno: usa o terreno do vizinho.
function chaoAoRedor(desenho, x, y) {
  const vizinhos = [desenho[y][x - 1], desenho[y][x + 1], desenho[y - 1]?.[x], desenho[y + 1]?.[x]];
  return vizinhos.find((letra) => letra === '=' || letra === '_') ?? '.';
}
