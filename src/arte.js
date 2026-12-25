// Arte provisória, desenhada em código para este projeto (sem arquivos de terceiros).
// Cada letra dos desenhos é um pixel; "." é transparente.
import { TILE } from './regras/mapa.js';

const CORES = {
  k: '#1a1423', s: '#d5dbe3', S: '#8d99ab', r: '#b3263a', b: '#3c62a8', y: '#f0c14b',
  f: '#eab98f', m: '#6b3a2a', M: '#a8693f', g: '#7cb342', G: '#4b7d2b', w: '#ffffff',
};

const HEROI = {
  frente: [
    '.......rr.......', '.....kkrrkk.....', '....kssssssk....', '....ksssssSk....',
    '....kkkkkkkk....', '....kfkffkfk....', '....kSffffSk....', '.....kkkkkk.....',
    '...kbbbyybbbk...', '..kSkbbyybbkSk..', '..kfkbbbbbbkfk..', '...kkmmyymmkk...',
    '....kbbbbbbk....',
  ],
  costas: [
    '.......rr.......', '.....kkrrkk.....', '....kssrrssk....', '....ksssssSk....',
    '....ksssssSk....', '....ksssssSk....', '....kSSSSSSk....', '.....kkkkkk.....',
    '...krrrrrrrrk...', '..kSkrrrrrrkSk..', '..kfkrrrrrrkfk..', '...kkrrrrrrkk...',
    '....krrrrrrk....',
  ],
  lado: [
    '.....rrr........', '....rrkkkk......', '....krssssk.....', '....ksssssSk....',
    '....ksskkkkk....', '....kssffkfk....', '....kSSffffk....', '.....kkkkkk.....',
    '.....kbbbbk.....', '....kbbSSbbk....', '....kbbSSbbk....', '....kmmffmyk....',
    '....kbbbbbbk....',
  ],
};

const CABECA_GOBLIN = ['................', '................', '.....kkkkkk.....', '....kggggggk....'];
const GOBLIN = {
  frente: [
    ...CABECA_GOBLIN,
    '.kk.kggggggk.kk.', '.kgggyyggyygggk.', '..kggykggkyggk..', '...kggGGGGggk...',
    '....kgwGGwgk....', '....kkkkkkkk....', '...kgkMmmMkgk...', '...kgkMmmMkgk...',
    '....kkmmmmkk....',
  ],
  costas: [
    ...CABECA_GOBLIN,
    '.kk.kggggggk.kk.', '.kggggggggggggk.', '..kggggggggggk..', '...kggggggggk...',
    '....kggggggk....', '....kkkkkkkk....', '...kgkmmmmkgk...', '...kgkmMMmkgk...',
    '....kkmmmmkk....',
  ],
  lado: [
    ...CABECA_GOBLIN,
    '.kk.kggggggk....', '.kggkggggyyk....', '..kggggggykgkk..', '...kggggggGGk...',
    '....kggGGGwk....', '.....kkkkkk.....', '.....kMgmmk.....', '.....kMggmk.....',
    '.....kmmmmk.....',
  ],
};

// Três quadros de pernas: parado, passo e outro passo.
const PERNAS = {
  frente: [
    ['....kSSkkSSk....', '....kmmkkmmk....', '.....kk..kk.....'],
    ['....kSSkkSSk....', '.....kkkkmmk....', '.........kk.....'],
    ['....kSSkkSSk....', '....kmmkkkk.....', '.....kk.........'],
  ],
  lado: [
    ['.....kSSSSk.....', '.....kmmmmk.....', '......kkkk......'],
    ['....kSSkkSSk....', '...kmmk..kmmk...', '....kk....kk....'],
    ['.....kSSSSk.....', '.....kmmmmk.....', '......kkkk......'],
  ],
};

const ARVORE = [
  '.........kkkkkk.........', '......kkkGGGGGGkkk......', '....kkGGGggggGGGGGkk....',
  '...kGGGggggggggGGGGGk...', '..kGGgggggGgggggGGGGGk..', '..kGggggggggggGgggGGGk..',
  '.kGGgggGgggggggggGGGGGk.', '.kGgggggggggGggggGGGGGk.', '.kGggggggGgggggggGGGGGk.',
  '.kGGgggggggggggGgGGGGGk.', '.kGGgGggggggGgggGGGGGGk.', '.kGGGgggggggggggGGGGGGk.',
  '..kGGGGggGgggGgGGGGGGk..', '..kGGGGGGggggGGGGGGGGk..', '...kGGGGGGGGGGGGGGGGk...',
  '....kkGGGGGGGGGGGGkk....', '......kkkGGGGGGkkk......', '.........kmMMmk.........',
  '.........kmMMmk.........', '.........kmMMmk.........', '........kmmMMmmk........',
  '........kkkkkkkk........',
];
const CORES_ARVORE = { ...CORES, g: '#4f8a3a', G: '#2f6130' };

const ESPADA = ['...y..........', 'mmmywwwwwwwww.', 'mmmysssssssss.', '...y..........'];

export function criarTexturas(cena) {
  for (const [nome, corpos, trocaPernas] of [
    ['heroi', HEROI, {}],
    ['goblin', GOBLIN, { S: 'g', m: 'G' }],
  ]) {
    for (const [lado, corpo] of Object.entries(corpos)) {
      const pernas = PERNAS[lado === 'lado' ? 'lado' : 'frente'];
      pernas.forEach((perna, quadro) => {
        const trocadas = perna.map((linha) => linha.replace(/[Sm]/g, (c) => trocaPernas[c] ?? c));
        pintar(cena, `${nome}-${lado}-${quadro}`, [...corpo, ...trocadas]);
      });
      cena.anims.create({
        key: `${nome}-${lado}-andar`,
        frames: [1, 0, 2, 0].map((quadro) => ({ key: `${nome}-${lado}-${quadro}` })),
        frameRate: 9,
        repeat: -1,
      });
    }
  }
  pintar(cena, 'arvore', ARVORE, CORES_ARVORE);
  pintar(cena, 'espada', ESPADA);
  pintar(cena, 'pixel', ['ww', 'ww']);
}

function pintar(cena, chave, linhas, cores = CORES) {
  const textura = cena.textures.createCanvas(chave, linhas[0].length, linhas.length);
  linhas.forEach((linha, y) => [...linha].forEach((letra, x) => {
    if (letra === '.') return;
    textura.context.fillStyle = cores[letra];
    textura.context.fillRect(x, y, 1, 1);
  }));
  textura.refresh();
}

// Pinta o chão inteiro em uma única imagem, com bordas onde o terreno muda.
export function pintarChao(cena, chave, mapa) {
  const textura = cena.textures.createCanvas(chave, mapa.largura * TILE, mapa.altura * TILE);
  const ctx = textura.context;
  const sorteio = criarSorteio(11);
  const ponto = (cor, x, y, w = 1, h = 1) => {
    ctx.fillStyle = cor;
    ctx.fillRect(x, y, w, h);
  };

  mapa.celulas.forEach((linha, ty) => linha.forEach((letra, tx) => {
    const x = tx * TILE;
    const y = ty * TILE;
    const vizinho = (dx, dy) => mapa.celulas[ty + dy]?.[tx + dx] ?? letra;
    const salpicar = (cor, vezes, w = 1, h = 1) => {
      for (let i = 0; i < vezes; i++) {
        ponto(cor, x + Math.floor(sorteio() * (TILE - w)), y + Math.floor(sorteio() * (TILE - h)), w, h);
      }
    };
    // Franja irregular nos lados em que o vizinho é de outro terreno.
    const franja = (cor, tamanho) => {
      for (let i = 0; i < TILE; i += 2) {
        const fundo = () => 1 + Math.floor(sorteio() * tamanho);
        if (vizinho(0, -1) !== letra) ponto(cor, x + i, y, 2, fundo());
        if (vizinho(-1, 0) !== letra) ponto(cor, x, y + i, fundo(), 2);
        if (vizinho(1, 0) !== letra) { const f = fundo(); ponto(cor, x + TILE - f, y + i, f, 2); }
        if (vizinho(0, 1) !== letra) { const f = fundo(); ponto(cor, x + i, y + TILE - f, 2, f); }
      }
    };

    if (letra === '=') {
      ponto('#b58a56', x, y, TILE, TILE);
      salpicar('#9c7345', 5, 2, 1);
      salpicar('#cda36d', 4, 2, 1);
      franja('#6ea04a', 3);
    } else if (letra === '~') {
      ponto('#3b78a8', x, y, TILE, TILE);
      salpicar('#5b9bc6', 2, 5, 1);
      salpicar('#316892', 2, 4, 1);
      if (vizinho(0, -1) !== '~') ponto('#2a587d', x, y, TILE, 4);
      franja('#d9c48c', 3);
    } else if (letra === '_') {
      ponto('#8b8478', x, y, TILE, TILE);
      ponto('#746d63', x, y + 7, TILE, 1);
      ponto('#746d63', x, y + 15, TILE, 1);
      ponto('#746d63', x + 5, y, 1, 7);
      ponto('#746d63', x + 12, y + 8, 1, 7);
      salpicar('#9b9487', 4, 2, 1);
      if (vizinho(0, -1) === '#') ponto('#5d574f', x, y, TILE, 3);
    } else if (letra === '#') {
      const temFrente = vizinho(0, 1) !== '#';
      ponto('#a59d8f', x, y, TILE, TILE);
      salpicar('#b8b0a1', 6, 2, 1);
      if (vizinho(0, -1) !== '#') ponto('#c9c1b1', x, y, TILE, 1);
      if (vizinho(-1, 0) !== '#') ponto('#4a4540', x, y, 1, TILE);
      if (vizinho(1, 0) !== '#') ponto('#4a4540', x + 15, y, 1, TILE);
      if (temFrente) {
        ponto('#6f685e', x, y + 6, TILE, 10);
        for (const [bx, by] of [[1, 7], [9, 7], [5, 12], [13, 12], [-3, 12]]) {
          const inicio = Math.max(0, bx);
          ponto('#857d71', x + inicio, y + by, Math.min(TILE, bx + 7) - inicio, 3);
        }
        ponto('#4a4540', x, y + 15, TILE, 1);
      }
    } else {
      ponto('#6ea04a', x, y, TILE, TILE);
      salpicar('#64953f', 5, 2, 1);
      salpicar('#7fb158', 3, 1, 2);
      if (letra === ',') {
        for (const cor of ['#f4e3a1', '#e98b9b', '#f7f3ea']) {
          const fx = x + 2 + Math.floor(sorteio() * 11);
          const fy = y + 2 + Math.floor(sorteio() * 11);
          ponto(cor, fx - 1, fy, 3, 1);
          ponto(cor, fx, fy - 1, 1, 3);
          ponto('#d99a2b', fx, fy);
        }
      }
    }
  }));
  textura.refresh();
}

// Sorteio com semente fixa: o cenário sai igual toda vez.
function criarSorteio(semente) {
  let valor = semente;
  return () => {
    valor = (valor * 16807) % 2147483647;
    return valor / 2147483647;
  };
}
