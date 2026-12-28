// Arte provisória, desenhada em código para este projeto (sem arquivos de terceiros).
// Cada letra dos desenhos é um pixel; "." é transparente.
import { ICONES } from './icones.js';
import { ITENS, iconeDe } from './regras/itens.js';
import { ALTURA_MURO, TILE } from './regras/mapa.js';
import goblinParado from '../arte/goblin/goblin-32.png';
import goblinAndando from '../arte/goblin/goblin-32-andar.png';

// Desenhos feitos no Aseprite, em 32 px. Cada direção é uma coluna no parado e uma linha no andando,
// na ordem dos setores de regras/direcao.js. As da esquerda não são usadas: o jogo espelha as da direita.
const FOLHAS = { 'goblin-32': goblinParado, 'goblin-32-andar': goblinAndando };
const LADO_FOLHA = 32;
// A arte nova do goblin comum está guardada: o jogo usa a antiga, desenhada em código mais abaixo.
// Para voltar a usar a nova, troque para true. No build de teste, ?goblin32 também a liga.
const USAR_GOBLIN_32 = false;
const comGoblin32 = () => USAR_GOBLIN_32
  || (import.meta.env.MODE === 'teste' && new URLSearchParams(window.location.search).has('goblin32'));
const DIRECAO_NA_FOLHA = { lado: 0, 'frente-lado': 1, frente: 2, costas: 6, 'costas-lado': 7 };

export const CORES = {
  T: '#66717f', n: '#43241a', q: '#375c1f',
  L: '#c98a57', k: '#1a1423', s: '#d5dbe3', S: '#8d99ab', r: '#b3263a', b: '#3c62a8', y: '#f0c14b',
  f: '#eab98f', F: '#c98f68', m: '#6b3a2a', M: '#a8693f', g: '#7cb342', G: '#4b7d2b', w: '#ffffff',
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
  // Diagonais para a direita; as da esquerda são as mesmas, espelhadas.
  'frente-lado': [
    '......rr........', '.....krrkkk.....', '....ksrssssk....', '....ksssssSk....',
    '....kskkkkkk....', '....ksfkffkk....', '....kSSffffk....', '.....kkkkkk.....',
    '...kbbbbyybbk...', '..kSSkbbyybkSk..', '..kffkbbbbbkfk..', '...kkmmmyymkk...',
    '....kbbbbbbk....',
  ],
  'costas-lado': [
    '.......rr.......', '.....kkrrkk.....', '....ksrrsssk....', '....ksrsssSk....',
    '....ksssskkk....', '....ksssssfk....', '....kSSSSSSk....', '.....kkkkkk.....',
    '...krrrrrrbbk...', '..kSkrrrrrbkSk..', '..kfkrrrrrbkfk..', '...kkrrrrrmkk...',
    '....krrrrrbk....',
  ],
};

// Socando, o braço do golpe sai do corpo e vira um desenho à parte, que gira para a mira. Primeiro o da
// direita do desenho, depois o da esquerda. De lado, o segundo é o que o corpo já escondia.
const LINHAS_DO_SOCO = [
  {
    frente: { 9: '..kSkbbyybbk....', 10: '..kfkbbbbbbk....' },
    costas: { 9: '..kSkrrrrrrk....', 10: '..kfkrrrrrrk....' },
    lado: { 9: '....kbbbbbbk....', 10: '....kbbbbbbk....', 11: '....kmmmmmyk....' },
    'frente-lado': { 9: '..kSSkbbyybk....', 10: '..kffkbbbbbk....' },
    'costas-lado': { 9: '..kSkrrrrrbk....', 10: '..kfkrrrrrbk....' },
  },
  {
    frente: { 9: '....kbbyybbkSk..', 10: '....kbbbbbbkfk..' },
    costas: { 9: '....krrrrrrkSk..', 10: '....krrrrrrkfk..' },
    lado: {},
    'frente-lado': { 9: '....kbbbyybkSk..', 10: '....kbbbbbbkfk..' },
    'costas-lado': { 9: '....krrrrrbkSk..', 10: '....krrrrrbkfk..' },
  },
];
const HEROI_SOCANDO = LINHAS_DO_SOCO.map((trocas) => Object.fromEntries(Object.entries(HEROI).map(([lado, corpo]) => (
  [lado, corpo.map((linha, y) => trocas[lado][y] ?? linha)]
))));
// Sem capacete: a cabeça troca as 8 primeiras linhas do corpo, com ou sem o soco.
export const CABELO = { c: '#54321f', l: '#7a4c2f', d: '#392116' };
const CABECA_SEM_CAPACETE = {
  frente: [
    '................', '.....kkkkkk.....', '....kcllccck....', '....kcccccdk....',
    '....kcfccfdk....', '....kfkffkfk....', '....kffffffk....', '.....kkkkkk.....',
  ],
  'frente-lado': [
    '................', '.....kkkkkk.....', '....kcllccck....', '....kcccccck....',
    '....kccfcffk....', '....kcfkffkk....', '....kdfffffk....', '.....kkkkkk.....',
  ],
  lado: [
    '................', '.....kkkkkk.....', '....kcllccck....', '....kcccccck....',
    '....kcccfffk....', '....kccffkfk....', '....kdfffffk....', '.....kkkkkk.....',
  ],
  'costas-lado': [
    '................', '.....kkkkkk.....', '....kcllccck....', '....kcccccdk....',
    '....kcccccfk....', '....kccccffk....', '....kddddffk....', '.....kkkkkk.....',
  ],
  costas: [
    '................', '.....kkkkkk.....', '....kcllccck....', '....kcccccdk....',
    '....kcccccdk....', '....kdccccdk....', '....kfddddfk....', '.....kkkkkk.....',
  ],
};
const semCapacete = (corpos) => Object.fromEntries(Object.entries(corpos).map(([lado, corpo]) => (
  [lado, [...CABECA_SEM_CAPACETE[lado], ...corpo.slice(8)]]
)));
const BRACO = ['kkkkkkk.', 'kSSkfffk', 'kSSkffFk', 'kkkkkkk.'];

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

// Sinais das mutações, por cima do corpo; "." mantém o que está embaixo. A ponta da faixa só aparece de costas:
// de lado, parecia parte da orelha.
const SINAIS = {
  faixa: {
    frente: { 3: '.....vvvvvv.....' },
    costas: { 3: '.....vvvvvv.....', 4: '.......vv.......', 5: '.......vv.......', 6: '......v..v......' },
    lado: { 3: '.....vvvvvv.....' },
  },
  resistente: {
    frente: { 9: '..kk........kk..', 10: '..kssk....kssk..', 11: '..kSSk....kSSk..' },
    costas: { 9: '..kk........kk..', 10: '..kssk....kssk..', 11: '..kSSk....kSSk..' },
    lado: { 9: '....kk..........', 10: '....kssss.......', 11: '....kSSSS.......' },
  },
  firme: {
    frente: { 0: '..kk........kk..', 1: '..kok......kok..', 2: '..kook....kook..', 3: '...kk......kk...' },
    costas: { 0: '..kk........kk..', 1: '..kok......kok..', 2: '..kook....kook..', 3: '...kk......kk...' },
    lado: { 0: '...kk.....kk....', 1: '...kok...kok....', 2: '...kook.kook....', 3: '....kk....kk....' },
  },
};
const CHIFRE = '#fff3d6';
const PELE_RESISTENTE = { g: '#5d7d6a', G: '#3c5548', q: '#2b3d34' };

// Os nomes seguem a ordem das mutações em regras/mutacoes.js. Afiada com Ágil usa uma faixa só, na mistura das cores.
const GOBLINS_MUTANTES = [
  { nome: 'afiada', faixa: '#d8323f' },
  { nome: 'agil', faixa: '#3fd0e0' },
  { nome: 'afiada-agil', faixa: '#9b4fd6' },
  { nome: 'resistente', resistente: true },
  { nome: 'afiada-resistente', faixa: '#d8323f', resistente: true },
  { nome: 'resistente-agil', faixa: '#3fd0e0', resistente: true },
  { nome: 'firme', firme: true },
  { nome: 'afiada-firme', faixa: '#d8323f', firme: true },
  { nome: 'resistente-firme', resistente: true, firme: true },
  { nome: 'agil-firme', faixa: '#3fd0e0', firme: true },
];

// Poses das pernas. T e n são a perna de trás, mais escura. A primeira pose é a de parado.
const PERNAS = {
  frente: [
    ['....kSSkkSSk....', '....kmmkkmmk....', '.....kk..kk.....'],
    ['....kSSkkSSk....', '....kmmkkmmk....', '.........kk.....'],
    ['....kSSkkSSk....', '.....kkkkmmk....', '.........kk.....'],
    ['....kSSkkSSk....', '....kmmkkmmk....', '.....kk.........'],
    ['....kSSkkSSk....', '....kmmkkkk.....', '.....kk.........'],
  ],
  lado: [
    ['.....kSSSSk.....', '.....kmmmmk.....', '......kkkk......'],
    ['.....kTkSSk.....', '....knnkkmmk....', '.....kk..kk.....'],
    ['....kTTkkSSk....', '..knnk....kmmk..', '..kkk......kkk..'],
    ['.....kSkTTk.....', '....kmmkknnk....', '.....kk..kk.....'],
    ['....kSSkkTTk....', '..kmmk....knnk..', '..kkk......kkk..'],
  ],
  // Na diagonal, o pé que vai à frente desce ou sobe junto com o rumo.
  'frente-lado': [
    ['....kSSkkSSk....', '....kmmkkmmk....', '.....kk..kk.....'],
    ['....kTTkkSSk....', '....knnkkmmk....', '.........kk.....'],
    ['....kTTkkSSk....', '...knnkk.kmmk...', '..........kk....'],
    ['....kSSkkTTk....', '....kmmkknnk....', '.....kk.........'],
    ['.....kSSkTTk....', '.....kmmknnk....', '......kk........'],
  ],
  'costas-lado': [
    ['....kSSkkSSk....', '....kmmkkmmk....', '.....kk..kk.....'],
    ['....kSSkkTTk....', '....kmmkknnk....', '.....kk.........'],
    ['....kSSkkTTk....', '...kmmk.kknnk...', '....kk..........'],
    ['....kTTkkSSk....', '....knnkkmmk....', '.........kk.....'],
    ['....kTTkSSk.....', '....knnkmmk.....', '........kk......'],
  ],
};
// Ordem das poses em uma passada completa: um pé, juntos, o outro pé, juntos.
const PASSADA = [2, 1, 0, 3, 4, 3, 0, 1];

const CORES_ARVORE = { contorno: '#1b2a1c', escuro: '#285a2d', medio: '#38733a', claro: '#4f8a3a', brilho: '#6ba548' };

const ESPADA = ['...y..........', 'mmmywwwwwwwww.', 'mmmysssssssss.', '...y..........'];
const ADAGA = ['..y......', 'mmywwwww.', 'mmyssssss', '..y......']; // reta, com guarda
const FACA = ['...kkkk..', 'mmkwwwwk.', 'mmksssssk', '..kkkkkk.']; // larga e sem guarda

const PEIXE = [
  ['....kkkk..', 'o.koooook.', 'ookoooowk.', 'o.koOOook.', '....kkkk..'],
  ['....kkkk..', '..koooook.', 'ookoooowk.', '..koOOook.', '....kkkk..'],
];
// Punho do goblin sem arma, que só aparece no soco.
const PUNHO = ['.kkk.', 'kgggk', 'kgGgk', '.kkk.'];

// Escudo de tábuas com aro de metal em cima. No segundo desenho, já rachado.
const ESCUDOS = [
  ['..kkkk..', '.kssssk.', 'ksMmMmSk', 'kMMmMmmk', 'kMMwsmmk', 'kMMmMmmk', '.kMmMmk.', '..kkkk..'],
  ['..kk.k..', '.kssksk.', 'ksMkkmSk', 'kMMmkmmk', 'kMkwsmmk', 'kMMkMkkk', '.kMkMm..', '..kk.k..'],
];
// O reforçado é maior, com o aro inteiro e brilho.
const ESCUDOS_REFORCADOS = [
  ['...kkkk...', '..kssssk..', '.kswmMmSk.', 'kswMmMmmSk', 'ksMMmMmmSk', 'ksMMwsmmSk', 'ksMMmMmwSk', '.ksMmMwSk.', '..kSSSSk..', '...kkkk...'],
  ['...kk.k...', '..ksskSk..', '.kswmkmSk.', 'kswMkkmmSk', 'ksMMmkmmSk', 'kskMwkmmkk', 'ksMkmkkwSk', '.ksMkkwSk.', '..kSkSSk..', '...k.kk...'],
];
// Arco do herói: corda solta, no meio e no fim. A flecha aponta para a direita, como ele.
const ARCOS = [
  [
    '.................', '.................', '........k........', '.......kyk.......', '........wMk......',
    '........wkMk.....', '........w.kMk....', '........w.kmk....', '........w.kmk....', '........w.kmk....',
    '........w.kMk....', '........wkMk.....', '........wMk......', '.......kyk.......', '........k........',
    '.................', '.................',
  ],
  [
    '.................', '.................', '........k........', '.......kyk.......', '.......wkMk......',
    '.......w.kMk.....', '......w...kMk....', '......w...kmk....', '.....w....kmk....', '......w...kmk....',
    '......w...kMk....', '.......w.kMk.....', '.......wkMk......', '.......kyk.......', '........k........',
    '.................', '.................',
  ],
  [
    '.................', '.................', '.................', '.......kk........', '......kyMk.......',
    '......wkkMk......', '....ww...kMk.....', '...w......kmk....', '..w.......kmk....', '...w......kmk....',
    '....ww...kMk.....', '......wkkMk......', '......kyyk.......', '.......kk........', '.................',
    '.................', '.................',
  ],
];
const FLECHA = [
  '.kk........k..',
  'krrkkkkkkkksk.',
  '.kwMMMMMMMMssk',
  'krrkkkkkkkksk.',
  '.kk........k..',
];
// Estrelas em volta da cabeça do herói atordoado, em dois quadros.
const TONTO = [
  ['........y........', '.......ywy.......', '.y......y......y.', 'ywy...........ywy', '.y.............y.'],
  ['.y.............y.', 'ywy.....y.....ywy', '.y.....ywy.....y.', '........y........', '.................'],
];
const CORES_TONTO = { y: '#ffd84d', w: '#ffffff', k: '#1a1423' };
// Clarão da espada no escudo, em dois quadros.
const IMPACTO = [
  ['....w....', '....w....', '..y.w.y..', '...www...', 'wwwwwwwww', '...www...', '..y.w.y..', '....w....', '....w....'],
  ['w...y...w', '.y.....y.', '.........', '.........', 'y.......y', '.........', '.........', '.y.....y.', 'w...y...w'],
];
// Pedaços do escudo quebrado: aro, tábua inteira, tábua partida e lasca.
const DESTROCOS = [
  ['.kkkk.', 'kssssk', 'kSkkSk', '.k..k.'],
  ['.kk.', 'kMMk', 'kMmk', 'kMmk', 'kmmk', '.kk.'],
  ['.kkk.', 'kMMmk', 'kmmk.', '.kk..'],
  ['kk.', 'kMk', '.kk'],
];

const CORES_PEIXE = { k: '#7a3b1e', o: '#f08a3c', O: '#ffc27a', w: '#1a1423' };
const CORES_PEIXE_FUNDO = { k: '#12305a', o: '#8fbbd6', O: '#cfe9f0', w: '#0b1c38' }; // debaixo d'água

// O mesmo tufo em pé, inclinado e bem inclinado pelo vento.
const CAPIM = [
  ['.........', '..g...g..', '..g.g.g..', '...ggg...', '...GGG...'],
  ['.........', '...g...g.', '..g..g.g.', '...ggg...', '...GGG...'],
  ['.........', '.........', '...gg.ggg', '...ggg...', '...GGG...'],
];
const CORES_CAPIM = { g: '#4f8636', G: '#3f6f2c' };

// Todos os desenhos pequenos ficam em uma só textura. No celular, o Phaser faz um pedido à placa de
// vídeo a cada troca de textura; com uma só, o cenário e os personagens vão juntos no mesmo pedido.
// Baú da Dungeon: fechado, aberto e o ponto que indica que dá para abrir.
const BAU_FECHADO = [
  '..kkkkkkkkkkkk..',
  '.kLLLLLLLLLLLLk.',
  '.kSMMMMMMMMMMSk.',
  'kSSmmmmmmmmmmSSk',
  'kSsMMMMMMMMMMsSk',
  'kSSSSSkyykSSSSSk',
  'kkkkkkkyykkkkkkk',
  'kSsMMMkYYkMMMsSk',
  'kSsMMMMkkMMMMsSk',
  'kSsmmmmmmmmmmsSk',
  'kSSSSSSSSSSSSSSk',
  'kkkkkkkkkkkkkkkk',
];
const BAU_ABERTO = [
  '..kkkkkkkkkkkk..',
  '.kSSSSSSSSSSSSk.',
  '.kSsmmmmmmmmsSk.',
  '.kSsnnnnnnnnsSk.',
  '.kSSSSSyySSSSSk.',
  'kkkkkkkkkkkkkkkk',
  'ksseeeeeeeeeessk',
  'kSsnnnnnnnnnnsSk',
  'kSSSSSSSSSSSSSSk',
  'kkkkkkkkkkkkkkkk',
  'kSsMMMMkkMMMMsSk',
  'kSsMMMMMMMMMMsSk',
  'kSsmmmmmmmmmmsSk',
  'kSSSSSSSSSSSSSSk',
  'kkkkkkkkkkkkkkkk',
];
const CORES_BAU = { k: '#1a1423', s: '#d5dbe3', S: '#8d99ab', M: '#a8693f', m: '#6b3a2a', L: '#c98a57', n: '#43241a', e: '#241318', y: '#f0c14b', Y: '#a8692a' };
const PONTO_INTERACAO = ['.yy.', 'ywyy', 'yyyo', '.oo.']; // sem contorno, para não chamar atenção
const CORES_PONTO = { w: '#fff3b0', y: '#f5d565', o: '#d9b04a' }; // nunca aberto
const CORES_PONTO_ABERTO = { w: '#ffffff', y: '#f0f0f4', o: '#c3c5cf' }; // já aberto e ainda com item

// Menu do baú, em pixels do mapa: os espaços, a barra que enche ao desvendar e a frase.
export const MENU_BAU = {
  largura: 80, altura: 43, casa: 20, passo: 24,
  casas: { x: 6, y: 10 }, barra: { x: 6, y: 5, largura: 68, altura: 2 }, frase: 30,
};
function pintarMenuDoBau(desenhos) {
  const { largura, altura, casa, barra } = MENU_BAU;
  const quadros = (ctx, w, h, ...cores) => cores.forEach((cor, i) => {
    ctx.fillStyle = cor;
    ctx.fillRect(i, i, w - i * 2, h - i * 2);
  });
  const fundo = novaTela(desenhos, 'menu-bau', largura, altura + 4);
  quadros(fundo, largura, altura, '#1a1423', '#dba53c', '#1a1423', '#3b2a3f');
  fundo.fillStyle = '#1a1423';
  fundo.fillRect(barra.x - 1, barra.y - 1, barra.largura + 2, barra.altura + 2);
  for (let i = 0; i < 4; i++) { // a ponta para o baú
    fundo.fillStyle = '#1a1423';
    fundo.fillRect(largura / 2 - 4 + i, altura - 1 + i, 8 - i * 2, 2);
    fundo.fillStyle = '#dba53c';
    if (i < 3) fundo.fillRect(largura / 2 - 3 + i, altura - 2 + i, 6 - i * 2, 1);
  }
  for (const [nome, borda] of [['casa-fechada', '#a8692a'], ['casa-item', '#ffd84d'], ['casa-vazia', '#54425a']]) {
    const ctx = novaTela(desenhos, nome, casa, casa);
    quadros(ctx, casa, casa, '#1a1423', borda, '#2a1e30');
    if (nome !== 'casa-fechada') continue;
    ctx.fillStyle = '#8b7a90';
    ['.www.', 'w...w', '....w', '..ww.', '..w..', '.....', '..w..'].forEach((linha, y) => [...linha].forEach((letra, x) => {
      if (letra === 'w') ctx.fillRect(x + 7, y + 6, 1, 1);
    }));
  }
  for (const [nome, frase] of Object.entries(FRASES_BAU)) pintarAviso(desenhos, `frase-${nome}`, escrever(frase));
}
const FRASES_BAU = { desvendar: 'SEGURE PARA VER', pegar: 'TOQUE PARA PEGAR', vazio: 'BAÚ VAZIO', cheio: 'INVENTÁRIO CHEIO' };
const PALAVRAS = {
  invisivel: 'INVISÍVEL', passeando: 'PASSEANDO', procurando: 'PROCURANDO', perseguindo: 'PERSEGUINDO', confuso: 'CONFUSO',
  arma: 'BUSCANDO ARMA',
};
// Letras de 5 pixels de altura; nas acentuadas, o acento ocupa mais duas linhas em cima, com um vão.
const LETRAS = {
  A: '.w./w.w/www/w.w/w.w', B: 'ww./w.w/ww./w.w/ww.', C: '.ww/w../w../w../.ww', E: 'www/w../ww./w../www',
  D: 'ww./w.w/w.w/w.w/ww.', F: 'www/w../ww./w../w..', G: '.ww/w../w.w/w.w/.ww', H: 'w.w/w.w/www/w.w/w.w', I: 'w/w/w/w/w', L: 'w../w../w../w../www', M: 'w...w/ww.ww/w.w.w/w...w/w...w', N: 'w..w/ww.w/w.ww/w..w/w..w', O: 'www/w.w/w.w/w.w/www',
  P: 'ww./w.w/ww./w../w..', Q: 'www/w.w/w.w/www/..w', R: 'ww./w.w/ww./w.w/w.w', S: '.ww/w../.w./..w/ww.', T: 'www/.w./.w./.w./.w.',
  U: 'w.w/w.w/w.w/w.w/www', V: 'w.w/w.w/w.w/w.w/.w.', Z: 'www/..w/.w./w../www', ' ': '../../../../..',
};
function escrever(texto) {
  const letras = [...texto].map((letra) => {
    const [base, acento] = letra.normalize('NFD');
    const linhas = LETRAS[base].split('/');
    const vazia = '.'.repeat(linhas[0].length);
    return [...(acento ? ['..w', '.w.'] : [vazia, vazia]), vazia, ...linhas];
  });
  return letras[0].map((_, y) => letras.map((linhas) => linhas[y]).join('.'));
}

export const ARTE = 'arte';

export function carregarFolhas(cena) {
  if (!comGoblin32()) return;
  for (const [chave, url] of Object.entries(FOLHAS)) cena.load.image(chave, url);
}

// Troca o goblin comum pelo de 32 px. Sem as folhas (desligadas ou se não carregarem), fica o desenho em código.
function recortarGoblin(cena, desenhos) {
  if (!Object.keys(FOLHAS).every((chave) => cena.textures.exists(chave))) return;
  const recortar = (nome, folha, coluna, linha) => novaTela(desenhos, nome, LADO_FOLHA, LADO_FOLHA).drawImage(
    cena.textures.get(folha).getSourceImage(),
    coluna * LADO_FOLHA, linha * LADO_FOLHA, LADO_FOLHA, LADO_FOLHA, 0, 0, LADO_FOLHA, LADO_FOLHA,
  );
  for (const [lado, direcao] of Object.entries(DIRECAO_NA_FOLHA)) {
    recortar(`goblin-${lado}-parado`, 'goblin-32', direcao, 0);
    PASSADA.forEach((_, quadro) => recortar(`goblin-${lado}-${quadro}`, 'goblin-32-andar', quadro, direcao));
  }
}

export function criarTexturas(cena, simples, tamanhoDirecional) {
  const desenhos = new Map(); // nome do desenho e sua tela, antes de juntar tudo
  const pernasDoGoblin = { S: 'g', m: 'G', T: 'G', n: 'q' };
  for (const [nome, corpos, trocaPernas, cores] of [
    ...[['heroi', HEROI], ...HEROI_SOCANDO.map((corpos, mao) => [`heroi-soco-${mao}`, corpos])].flatMap(([nome, corpos]) => [
      [nome, corpos, {}, CORES],
      [`${nome}-sem-capacete`, semCapacete(corpos), {}, { ...CORES, ...CABELO }],
    ]),
    ['goblin', GOBLIN, pernasDoGoblin, CORES],
    ...GOBLINS_MUTANTES.map(({ nome, faixa, resistente, firme }) => [
      `goblin-${nome}`, comSinais(...(faixa ? ['faixa'] : []), ...(resistente ? ['resistente'] : []), ...(firme ? ['firme'] : [])),
      pernasDoGoblin, { ...CORES, ...(resistente && PELE_RESISTENTE), v: faixa, o: CHIFRE },
    ]),
  ]) {
    for (const [lado, corpo] of Object.entries(corpos)) {
      const pernas = PERNAS[lado] ?? PERNAS.frente;
      const poses = pernas.map((perna) => [
        ...corpo, ...perna.map((linha) => linha.replace(/[SmTn]/g, (c) => trocaPernas[c] ?? c)),
      ]);
      pintar(desenhos, `${nome}-${lado}-parado`, poses[0], cores);
      PASSADA.forEach((pose, quadro) => pintar(desenhos, `${nome}-${lado}-${quadro}`, poses[pose], cores));
    }
  }
  recortarGoblin(cena, desenhos);
  pintarArvore(desenhos, simples);
  pintarMuros(desenhos, simples);
  pintarContornos(desenhos);
  pintar(desenhos, 'espada', ESPADA);
  pintar(desenhos, 'braco', BRACO);
  pintarQuadros(desenhos, 'arco', ARCOS, CORES);
  pintar(desenhos, 'flecha', FLECHA);
  pintar(desenhos, 'adaga', ADAGA);
  pintar(desenhos, 'faca', FACA);
  pintar(desenhos, 'punho', PUNHO);
  pintar(desenhos, 'punho-resistente', PUNHO, { ...CORES, ...PELE_RESISTENTE });
  pintarQuadros(desenhos, 'escudo', ESCUDOS, CORES);
  pintarQuadros(desenhos, 'escudo-reforcado', ESCUDOS_REFORCADOS, CORES);
  pintarQuadros(desenhos, 'tonto', TONTO.map(contornar), CORES_TONTO);
  pintarQuadros(desenhos, 'impacto', IMPACTO, CORES_TONTO);
  pintarQuadros(desenhos, 'destroco', DESTROCOS, CORES);
  pintarQuadros(desenhos, 'peixe', PEIXE, CORES_PEIXE);
  pintar(desenhos, 'bau-fechado', BAU_FECHADO, CORES_BAU);
  pintar(desenhos, 'bau-aberto', BAU_ABERTO, CORES_BAU);
  pintar(desenhos, 'ponto-amarelo', PONTO_INTERACAO, CORES_PONTO);
  pintar(desenhos, 'ponto-branco', PONTO_INTERACAO, CORES_PONTO_ABERTO);
  pintarMenuDoBau(desenhos);
  for (const item of Object.keys(ITENS)) pintar(desenhos, `item-${item}`, ICONES[iconeDe(item)]);
  pintarQuadros(desenhos, 'peixe-fundo', ondularPeixe(), CORES_PEIXE_FUNDO);
  pintarQuadros(desenhos, 'capim', CAPIM, CORES_CAPIM);
  pintar(desenhos, 'folha', ['.w', 'ww', 'w.']);
  pintar(desenhos, 'pixel', ['ww', 'ww']);
  pintarAviso(desenhos, 'muito-longe', MUITO_LONGE);
  pintarAviso(desenhos, 'level-up', LEVEL_UP, FOGO);
  pintarAviso(desenhos, 'mais-um', MAIS_UM, FOGO);
  pintarAviso(desenhos, 'critico', CRITICO, FOGO);
  for (const [nome, palavra] of Object.entries(PALAVRAS)) pintarAviso(desenhos, `palavra-${nome}`, escrever(palavra));
  pintarDirecional(novaTela(desenhos, 'direcional', LADO_DIRECIONAL, LADO_DIRECIONAL), novaTela(desenhos, 'direcional-pino', LADO_PINO, LADO_PINO), tamanhoDirecional);
  juntarDesenhos(cena, desenhos);
  telaLimpa(cena, 'solido', TILE, TILE); // em branco: só marca as colisões
}

function comSinais(...sinais) {
  return Object.fromEntries(Object.entries(GOBLIN).map(([lado, corpo]) => [lado, sinais.reduce(
    (linhas, nome) => linhas.map((linha, y) => {
      const sinal = SINAIS[nome][lado][y];
      return sinal ? [...linha].map((letra, x) => (sinal[x] === '.' ? letra : sinal[x])).join('') : linha;
    }), corpo,
  )]));
}

function novaTela(desenhos, nome, largura, altura) {
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  desenhos.set(nome, tela);
  return tela.getContext('2d');
}

// Ao trocar a qualidade, repinta a textura que já existe: quem a usa na cena não precisa ser refeito.
function telaLimpa(cena, chave, largura, altura) {
  if (!cena.textures.exists(chave)) return cena.textures.createCanvas(chave, largura, altura);
  const textura = cena.textures.get(chave);
  textura.context.clearRect(0, 0, largura, altura);
  return textura;
}

// Arruma os desenhos em fileiras, dos mais altos aos mais baixos, com um vão entre eles.
function juntarDesenhos(cena, desenhos) {
  const LARGURA = 512;
  const VAO = 2;
  const lugares = [];
  let x = VAO;
  let y = VAO;
  let fileira = 0;
  for (const [nome, tela] of [...desenhos].sort(([, a], [, b]) => b.height - a.height)) {
    if (x + tela.width + VAO > LARGURA) {
      x = VAO;
      y += fileira + VAO;
      fileira = 0;
    }
    lugares.push({ nome, tela, x, y });
    x += tela.width + VAO;
    fileira = Math.max(fileira, tela.height);
  }
  const textura = telaLimpa(cena, ARTE, LARGURA, y + fileira + VAO);
  for (const lugar of lugares) {
    textura.context.drawImage(lugar.tela, lugar.x, lugar.y);
    if (!textura.has(lugar.nome)) textura.add(lugar.nome, 0, lugar.x, lugar.y, lugar.tela.width, lugar.tela.height);
  }
  textura.refresh();
}

function pintar(desenhos, nome, linhas, cores = CORES) {
  const ctx = novaTela(desenhos, nome, linhas[0].length, linhas.length);
  linhas.forEach((linha, y) => [...linha].forEach((letra, x) => {
    if (letra === '.') return;
    ctx.fillStyle = cores[letra];
    ctx.fillRect(x, y, 1, 1);
  }));
}

// Põe um contorno (k) só nos quatro lados de cada pixel; nos cantos, desenhos pequenos virariam uma bola.
function contornar(linhas) {
  const vazia = '.'.repeat(linhas[0].length + 2);
  const maior = [vazia, ...linhas.map((linha) => `.${linha}.`), vazia];
  const cheio = (x, y) => (maior[y]?.[x] ?? '.') !== '.';
  return maior.map((linha, y) => [...linha].map((letra, x) => (
    letra === '.' && (cheio(x - 1, y) || cheio(x + 1, y) || cheio(x, y - 1) || cheio(x, y + 1)) ? 'k' : letra
  )).join(''));
}

// Texto em pixels, com contorno escuro para se ler sobre qualquer chão.
const MUITO_LONGE = [
  'w...w.w.w.w.www.www....w...www.w..w.www.www',
  'ww.ww.w.w.w..w..w.w....w...w.w.ww.w.w...w..',
  'w.w.w.w.w.w..w..w.w....w...w.w.w.ww.w.w.ww.',
  'w...w.w.w.w..w..w.w....w...w.w.w..w.w.w.w..',
  'w...w.www.w..w..www....www.www.w..w.www.www',
];
const LEVEL_UP = [
  'ww....wwwww.ww.ww.wwwww.ww.......ww.ww.wwww.',
  'ww....ww....ww.ww.ww....ww.......ww.ww.ww.ww',
  'ww....ww....ww.ww.ww....ww.......ww.ww.ww.ww',
  'ww....wwww..ww.ww.wwww..ww.......ww.ww.wwww.',
  'ww....ww....ww.ww.ww....ww.......ww.ww.ww...',
  'wwwww.ww.....www..ww....wwwww....wwwww.ww...',
  'wwwww.wwwww...w...wwwww.wwwww.....www..ww...',
];
const MAIS_UM = [ // com uma seta verde ao lado
  '.......ww........a..',
  '..w...www.......aaa.',
  '..w....ww......aaaaa',
  'wwwww..ww.......aaa.',
  '..w....ww.......aaa.',
  '..w....ww.......aaa.',
  '......wwww..........',
];
const CRITICO = [
  '.....w...................w',
  '..........w..............w',
  '.ww.w.w.w.www.w..ww..ww..w',
  'w...ww..w..w..w.w...w..w.w',
  'w...w...w..w..w.w...w..w..',
  '.ww.w...w...w.w..ww..ww..w',
];
const FOGO = ['#ffe45c', '#ffd23f', '#ffb52e', '#ff9226', '#f56a24', '#e04526', '#c22a2a']; // uma cor por linha
function pintarAviso(desenhos, nome, linhas, cores = []) {
  const ctx = novaTela(desenhos, nome, linhas[0].length + 2, linhas.length + 2);
  for (const borda of [1, 0]) {
    linhas.forEach((linha, y) => [...linha].forEach((letra, x) => {
      if (letra === '.') return;
      const cor = letra === 'a' ? '#4fd13b' : cores[y] ?? '#fff';
      ctx.fillStyle = borda ? '#1a1423' : cor;
      ctx.fillRect(x + 1 - borda, y + 1 - borda, 1 + borda * 2, 1 + borda * 2);
    }));
  }
}

// Quatro quadros em que cada linha do peixe escorrega para os lados, como visto através da água.
function ondularPeixe() {
  return [0, 1, 2, 3].map((quadro) => PEIXE[quadro % 2].map((linha, y) => {
    const desvio = 1 + Math.round(Math.sin(((quadro + y) / 4) * Math.PI * 2));
    return '.'.repeat(desvio) + linha + '.'.repeat(2 - desvio);
  }));
}

// Um desenho por quadro, numerados a partir de zero: capim-0, capim-1...
function pintarQuadros(desenhos, nome, quadros, cores) {
  quadros.forEach((quadro, i) => pintar(desenhos, `${nome}-${i}`, quadro, cores));
}

// Direcional do celular, em tamanho real: um pixel do desenho é um pixel da tela. O espaço dele na
// textura já serve para o maior tamanho; ao mudar o ajuste, só esse pedaço é repintado.
const LADO_DIRECIONAL = 160;
const LADO_PINO = 68;
export const raioDirecional = (tamanho) => Math.round(56 * tamanho / 100);

function pintarDirecional(base, pino, tamanho) {
  const disco = (ctx, cor, meio, raio) => {
    ctx.fillStyle = cor;
    ctx.beginPath();
    ctx.arc(meio, meio, raio, 0, Math.PI * 2);
    ctx.fill();
  };
  const meio = LADO_DIRECIONAL / 2;
  const raio = raioDirecional(tamanho);
  disco(base, 'rgba(26, 20, 35, 0.3)', meio, raio);
  base.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  base.lineWidth = 3;
  base.beginPath();
  base.arc(meio, meio, raio - 1.5, 0, Math.PI * 2);
  base.stroke();
  disco(pino, 'rgba(255, 255, 255, 0.75)', LADO_PINO / 2, Math.round(23 * tamanho / 100));
}

export function repintarDirecional(cena, tamanho) {
  const desenhos = new Map();
  const nomes = [['direcional', LADO_DIRECIONAL], ['direcional-pino', LADO_PINO]];
  pintarDirecional(...nomes.map(([nome, lado]) => novaTela(desenhos, nome, lado, lado)), tamanho);
  const textura = cena.textures.get(ARTE);
  for (const [nome, lado] of nomes) {
    const { cutX, cutY } = textura.get(nome);
    textura.context.clearRect(cutX, cutY, lado, lado);
    textura.context.drawImage(desenhos.get(nome), cutX, cutY);
  }
  textura.refresh();
}

const ALTURA_TRONCO = 38;
// Tronco e copa separados, para só a copa balançar com o vento.
function pintarArvore(desenhos, simples) {
  const ponto = (ctx, cor, x, y, w = 1, h = 1) => { ctx.fillStyle = cor; ctx.fillRect(x, y, w, h); };
  const t = novaTela(desenhos, 'tronco', 18, ALTURA_TRONCO);
  const chao = ALTURA_TRONCO - 24; // onde começa a parte sempre à vista
  ponto(t, '#1a1423', 4, chao, 10, 23);
  ponto(t, '#5b3324', 5, chao, 8, 24);
  ponto(t, '#7d4b32', 6, chao, 3, 24);
  ponto(t, '#9c6442', 7, chao + 4, 1, 15);
  ponto(t, '#43241a', 11, chao + 3, 1, 21);
  // Dentro da copa o tronco afina e some aos poucos. Só se vê quando a árvore fica transparente;
  // sem isso, ele terminava em um corte reto.
  for (let y = 0; y < chao; y += 1) {
    const w = 6 + Math.round((y / chao) * 4);
    const x = 9 - Math.floor(w / 2);
    ponto(t, '#1a1423', x, y, w, 1);
    ponto(t, '#5b3324', x + 1, y, w - 2, 1);
    ponto(t, '#7d4b32', x + 2, y, Math.ceil(w / 4), 1);
  }
  const escondido = chao + 6; // a copa cobre o tronco até aqui
  t.globalCompositeOperation = 'destination-in';
  const sumir = t.createLinearGradient(0, 0, 0, escondido);
  sumir.addColorStop(0, 'rgba(0, 0, 0, 0)');
  sumir.addColorStop(1, '#000');
  t.fillStyle = sumir;
  t.fillRect(0, 0, 18, ALTURA_TRONCO);
  t.globalCompositeOperation = 'source-over';
  // Sem base: o tronco entra direto no chão, com o capim na frente.
  for (const [x, altura] of [[3, 1], [4, 3], [6, 2], [8, 1], [9, 3], [11, 2], [13, 3], [14, 1]]) {
    ponto(t, '#5f8f3a', x, ALTURA_TRONCO - altura, 1, altura);
  }

  // Bolas de folhagem sobrepostas: contorno, sombra, corpo, luz e folhas soltas.
  const c = novaTela(desenhos, 'copa', 46, 40);
  const bolas = [[23, 13, 12], [12, 20, 11], [34, 20, 11], [18, 27, 11], [29, 27, 11], [23, 21, 13]];
  const disco = (cor, x, y, raio) => {
    for (let dy = -raio; dy <= raio; dy++) {
      const meia = Math.floor(Math.sqrt(raio * raio - dy * dy + raio * 0.8));
      ponto(c, cor, x - meia, y + dy, meia * 2 + 1, 1);
    }
  };
  for (const [x, y, r] of bolas) disco(CORES_ARVORE.contorno, x, y, r);
  for (const [x, y, r] of bolas) disco(CORES_ARVORE.escuro, x, y, r - 1);
  for (const [x, y, r] of bolas) disco(CORES_ARVORE.medio, x - 1, y - 2, r - 3);
  for (const [x, y, r] of bolas) disco(CORES_ARVORE.claro, x - 2, y - 4, r - 6);
  const sorteio = criarSorteio(5);
  for (let i = 0; i < (simples ? 0 : 95); i++) {
    const [x, y, r] = bolas[Math.floor(sorteio() * bolas.length)];
    const angulo = sorteio() * Math.PI * 2;
    const raio = sorteio() * (r - 3);
    const alto = Math.sin(angulo) < 0;
    ponto(c, alto ? CORES_ARVORE.brilho : CORES_ARVORE.escuro, Math.round(x + Math.cos(angulo) * raio), Math.round(y + Math.sin(angulo) * raio), 2, 1);
  }
}

// Um muro por combinação de vizinhos: 1 = há muro à esquerda, 2 = à direita, 4 = atrás, 8 = na frente.
function pintarMuros(desenhos, simples) {
  for (let vizinhos = 0; vizinhos < 16; vizinhos++) {
    const ctx = novaTela(desenhos, `muro-${vizinhos}`, TILE, ALTURA_MURO);
    const ponto = (cor, x, y, w = 1, h = 1) => { ctx.fillStyle = cor; ctx.fillRect(x, y, w, h); };
    const sorteio = criarSorteio(23 + (vizinhos & 7));
    const face = ALTURA_MURO - TILE;
    ponto('#a59d8f', 0, 0, TILE, TILE);
    for (let i = 0; i < (simples ? 0 : 9); i++) ponto(i % 2 ? '#b8b0a1' : '#938b7e', sorteio() * 13 | 0, sorteio() * 15 | 0, 3, 1);
    ponto('#6f685e', 0, TILE, TILE, face);
    for (let fiada = 0; fiada * 7 < face; fiada++) {
      const y = TILE + 1 + fiada * 7;
      for (let x = fiada % 2 ? -5 : 0; x < TILE; x += 10) {
        const inicio = Math.max(0, x);
        const fim = Math.min(TILE, x + 9);
        const altura = Math.min(6, ALTURA_MURO - y);
        ponto(['#857d71', '#7d756a', '#8d8578'][simples ? 0 : Math.floor(sorteio() * 3)], inicio, y, fim - inicio, altura);
        ponto('#9a9285', inicio, y, fim - inicio, 1);
      }
    }
    // Quina clara entre o topo e a face. Com outro muro na frente, o topo continua e não há quina.
    if (!(vizinhos & 8)) ponto('#cfc7b7', 0, TILE - 1, TILE, 1);
    ponto('rgba(26, 20, 35, 0.35)', 0, ALTURA_MURO - 5, TILE, 5);
    for (let i = 0; i < (simples ? 0 : 7); i++) ponto(i % 2 ? '#5f7d3c' : '#4c6832', sorteio() * 14 | 0, ALTURA_MURO - 1 - (sorteio() * 9 | 0), 2, 2);
    if (!(vizinhos & 1)) ponto('#39332f', 0, 0, 1, ALTURA_MURO);
    if (!(vizinhos & 2)) ponto('#39332f', TILE - 1, 0, 1, ALTURA_MURO);
    if (!(vizinhos & 4)) ponto('#39332f', 0, 0, TILE, 1);
    ponto('#39332f', 0, ALTURA_MURO - 1, TILE, 1);
  }
}

// Contorno forte, mostrado enquanto o muro está transparente. Soma 8 quando há muro na frente.
function pintarContornos(desenhos) {
  for (let vizinhos = 0; vizinhos < 16; vizinhos++) {
    const ctx = novaTela(desenhos, `contorno-${vizinhos}`, TILE, ALTURA_MURO);
    // Linha clara por dentro e escura por fora: aparece sobre piso, grama ou terra.
    for (const [cor, recuo] of [['#f3e6c8', 1], ['#1a1423', 0]]) {
      ctx.fillStyle = cor;
      if (!(vizinhos & 1)) ctx.fillRect(recuo, 0, 1, ALTURA_MURO);
      if (!(vizinhos & 2)) ctx.fillRect(TILE - 1 - recuo, 0, 1, ALTURA_MURO);
      if (!(vizinhos & 4)) ctx.fillRect(0, recuo, TILE, 1);
      if (!(vizinhos & 8)) ctx.fillRect(0, ALTURA_MURO - 1 - recuo, TILE, 1);
    }
  }
}

// Pinta o chão inteiro em uma única imagem, com bordas onde o terreno muda.
// Em volta do mapa há uma margem de mata fechada, para a tela nunca mostrar um vazio.
export const MARGEM = 4 * TILE;
export function pintarChao(cena, chave, mapa, simples) {
  const larguraTotal = mapa.largura * TILE + MARGEM * 2;
  const alturaTotal = mapa.altura * TILE + MARGEM * 2;
  const textura = telaLimpa(cena, chave, larguraTotal, alturaTotal);
  const ctx = textura.context;
  ctx.fillStyle = '#28492a';
  ctx.fillRect(0, 0, larguraTotal, alturaTotal);
  ctx.save();
  ctx.translate(MARGEM, MARGEM);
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
      for (let i = 0; i < (simples ? 0 : vezes); i++) {
        ponto(cor, x + Math.floor(sorteio() * (TILE - w)), y + Math.floor(sorteio() * (TILE - h)), w, h);
      }
    };
    // Franja irregular nos lados em que o vizinho é de outro terreno.
    // Encostada no piso de pedra, a terra vai até o fim, sem capim no meio.
    const franja = (cor, tamanho) => {
      const pintarBorda = (dx, dy, desenhar) => {
        if (vizinho(dx, dy) === letra) return;
        const fundo = 1 + Math.floor(sorteio() * tamanho); // sorteia sempre, para o resto do chão não mudar
        if (vizinho(dx, dy) !== '_') desenhar(fundo);
      };
      for (let i = 0; i < TILE; i += 2) {
        pintarBorda(0, -1, (f) => ponto(cor, x + i, y, 2, f));
        pintarBorda(-1, 0, (f) => ponto(cor, x, y + i, f, 2));
        pintarBorda(1, 0, (f) => ponto(cor, x + TILE - f, y + i, f, 2));
        pintarBorda(0, 1, (f) => ponto(cor, x + i, y + TILE - f, 2, f));
      }
    };

    if (letra === '=') {
      ponto('#b58a56', x, y, TILE, TILE);
      salpicar('#9c7345', 5, 2, 1);
      salpicar('#cda36d', 4, 2, 1);
      franja('#6ea04a', 3);
    } else if (letra === '_') {
      ponto('#8b8478', x, y, TILE, TILE);
      ponto('#746d63', x, y + 7, TILE, 1);
      ponto('#746d63', x, y + 15, TILE, 1);
      ponto('#746d63', x + 5, y, 1, 7);
      ponto('#746d63', x + 12, y + 8, 1, 7);
      salpicar('#9b9487', 4, 2, 1);
      if (vizinho(0, -1) === '#') ponto('#5d574f', x, y, TILE, 5); // sombra do muro
    } else if (letra === '#') {
      ponto('#4a453f', x, y, TILE, TILE);
    } else {
      ponto('#6ea04a', x, y, TILE, TILE);
      salpicar('#64953f', 5, 2, 1);
      salpicar('#7fb158', 3, 1, 2);
      if (letra === ',' && !simples) {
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
  ctx.restore();
  plantarMargem(cena, ctx, mapa);
  textura.refresh();
}

// Árvores paradas da margem. Embaixo, começam duas fileiras depois do mapa,
// porque a copa sobe e não pode cobrir a área onde se anda.
function plantarMargem(cena, ctx, mapa) {
  const desenhar = (nome, x, y) => {
    const { source, cutX, cutY, cutWidth, cutHeight } = cena.textures.getFrame(ARTE, nome);
    ctx.drawImage(source.image, cutX, cutY, cutWidth, cutHeight, x, y, cutWidth, cutHeight);
  };
  const fileiras = MARGEM / TILE;
  for (let y = -fileiras; y < mapa.altura + fileiras + 2; y++) {
    for (let x = -fileiras; x < mapa.largura + fileiras; x++) {
      const dosLados = x < 0 || x >= mapa.largura;
      if (!dosLados && y >= 0 && y < mapa.altura + 2) continue;
      const centro = MARGEM + (x + 0.5) * TILE + (y % 2 ? 4 : -4);
      const base = MARGEM + (y + 1) * TILE;
      desenhar('tronco', Math.round(centro - 9), base - ALTURA_TRONCO);
      desenhar('copa', Math.round(centro - 23), base - 54);
    }
  }
}

// Sorteio com semente fixa: o cenário sai igual toda vez.
function criarSorteio(semente) {
  let valor = semente;
  return () => {
    valor = (valor * 16807) % 2147483647;
    return valor / 2147483647;
  };
}
