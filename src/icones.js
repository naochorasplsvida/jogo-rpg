// Ícones do menu do personagem, 16 x 16, com as letras de CORES em arte.js.
import { CABELO, CORES } from './arte.js';

export const ICONES = {
  cabeca: [
    '.......rr.......', '......krrk......', '....kkkrrkkk....', '...kswssssSSk...',
    '..kswsssssssSk..', '..kswsssssssSk..', '..ksssssssssSk..', '..kkkkkkkkkkkk..',
    '..kSk.kk.kkkSk..', '..kSkkkkkkkkSk..', '..kSSkssSkkSSk..', '..kSSkssSkkSSk..',
    '...kSkssSkkSk...', '....kkkkkkkk....', '................', '................',
  ],
  corpo: [
    '................', '..kkkk....kkkk..', '.kssSk....kSssk.', '.ksssSkkkkSsssk.',
    '.kSsswssssssSSk.', '..kkswssssssSk..', '...kswssssSSk...', '...kssssssSSk...',
    '...ksyyyyyySk...', '...kssssssSSk...', '...kswssssSSk...', '...ksssssSSSk...',
    '....kSSSSSSk....', '.....kkkkkk.....', '................', '................',
  ],
  pernas: [
    '................', '...kkkkkkkkkk...', '...kmmyyyymmk...', '...kMMMMMMmmk...',
    '...kMMMMMMmmk...', '...kMMMkkMmmk...', '...kMMk..kMmk...', '...kMMk..kMmk...',
    '...kMMk..kMmk...', '...kMMk..kMmk...', '...kMMk..kMmk...', '...kMMk..kMmk...',
    '...kmmk..kmmk...', '...kkkk..kkkk...', '................', '................',
  ],
  luvas: [
    '................', '....k.k.k.......', '...kMkMkMk......', '...kMkMkMkk.....',
    '...kMkMkMkMk....', '...kMMMMMkMk....', '.kkkMMMMMMMk....', '.kMkMMMMMmmk....',
    '.kMMMMMMMmmk....', '..kMMMMMmmk.....', '...kMMMMmk......', '...kkkkkkk......',
    '...kyyyyyk......', '...kmmmmmk......', '....kkkkk.......', '................',
  ],
  botas: [
    '................', '..kkkkkk........', '..kyyyyk........', '..kMMmmk........',
    '..kMMmmk........', '..kMMmmk........', '..kMMmmk........', '..kMMmmkkk......',
    '..kMMMMmmmkk....', '..kMMMMMMmmmk...', '..kMMMMMMMmmk...', '..kkkkkkkkkkk...',
    '..kmmk..kmmmk...', '..kkkk..kkkkk...', '................', '................',
  ],
  arma: [
    '............kkk.', '...........kwsk.', '..........kwssk.', '.........kwssk..',
    '........kwssk...', '.......kwssk....', '......kwssk.....', '.....kwssk......',
    '.kk.kwssk.......', '.kykwssk........', '..kyksk.........', '..kkyk..........',
    '.kmkkyk.........', 'kmmk.kk.........', 'kmk.............', '.k..............',
  ],
  arco: [
    '................', '...kkkkk........', '..kMMMMMkk......', '...kskmmMMk.....',
    '.....skkkmyk....', '......s..kyyk...', '.......s..kmMk..', '........s..kMk..',
    '.........s.kmMk.', '..........skmMk.', '...........skMk.', '............sMk.',
    '............kMk.', '.............k..', '................', '................',
  ],
  escudo: [
    '................', '.....kkkkkk.....', '...kkssssssk....', '..ksssmMMmssk...',
    '..ksMmMMmMMSk...', '.ksMMmMMmMMmSk..', '.kMMMmMMmMMmmk..', '.kMMMmwwmMMmmk..',
    '.kMMMmwsmMMmmk..', '.kMMMmMMmMMmmk..', '.kMMMmMMmMMmmk..', '..kMMmMMmMmmk...',
    '..kkMmMMmMmkk...', '....kkMMmkk.....', '......kkk.......', '................',
  ],
  amuleto: [
    '................', '...kkkkkkkkk....', '..kykkkkkkkyk...', '.kyk.......kyk..',
    '.kyk.......kyk..', '.kyk.......kyk..', '..kyk.....kyk...', '...kyk...kyk....',
    '....kykkkyk.....', '.....kyyyk......', '....kyrrryk.....', '....kyrwryk.....',
    '....kyrrryk.....', '.....kyyyk......', '......kkk.......', '................',
  ],
  anel: [
    '................', '......kkk.......', '.....kbwbk......', '....kbwbbbk.....',
    '.....kbbbk......', '....kkyyykk.....', '...kyyyyyyyk....', '..kyykkkkkyyk...',
    '..kyk.....kyk...', '..kyk.....kyk...', '..kyk.....kyk...', '..kyyk...kyyk...',
    '...kyykkkyyk....', '....kyyyyyk.....', '.....kkkkk......', '................',
  ],
  coracao: [
    '................', '..kkkk...kkkk...', '.krrrrk.krrrrk..', 'krwwrrrkrrrrrrk.',
    'krwrrrrrrrrrrrk.', 'krrrrrrrrrrrrrk.', 'krrrrrrrrrrrrrk.', 'krrrrrrrrrrrrrk.',
    '.krrrrrrrrrrrk..', '..krrrrrrrrrk...', '...krrrrrrrk....', '....krrrrrk.....',
    '.....krrrk......', '......krk.......', '.......k........', '................',
  ],
  trevo: [
    '................', '...kkkk.kkkk....', '..kgggGkgggGk...', '..kgggggggGGk...',
    '..kgggggggGGk...', '...kkgggggkk....', '..kggggggggGk...', '..kggggGgggGk...',
    '..kgggGkGggGk...', '...kkkkGkkkk....', '......kGk.......', '......kGGk......',
    '.......kGGk.....', '........kkk.....', '................', '................',
  ],
  // Busto do herói, no botão que abre o menu.
  heroi: [
    '......rr........', '....kkrrkkkk....', '...kssssssssk...', '...kswssssSSk...',
    '...kssssssSSk...', '...kkkkkkkkkk...', '...kfkkffkkfk...', '...kfkkffkkfk...',
    '...kSffffffSk...', '....kSSffSSk....', '.....kkkkkk.....', '..kkbbbyybbbkk..',
    '.ksSkbbyybbkSsk.', '.ksSkbbbbbbkSsk.', '.kkkkkkkkkkkkkk.', '................',
  ],
  // Sem o capacete: só a cabeça muda.
  heroiSemCapacete: [
    '................', '....kkkkkkkk....', '...kccllcccck...', '...kcllccccck...',
    '...kcccccccdk...', '...kcffccffdk...', '...kckkffkkdk...', '...kfkkffkkfk...',
    '...kSffffffSk...', '....kSSffSSk....', '.....kkkkkk.....',
    '..kkbbbyybbbkk..', '.ksSkbbyybbkSsk.', '.ksSkbbbbbbkSsk.', '.kkkkkkkkkkkkkk.', '................',
  ],
  fechar: [
    '................', '................', '................', '...ww......ww...',
    '...www....www...', '....www..www....', '.....wwwwww.....', '......wwww......',
    '......wwww......', '.....wwwwww.....', '....www..www....', '...www....www...',
    '...ww......ww...', '................', '................', '................',
  ],
};

// Desenhos pequenos da página ficam na memória comum. Na da placa de vídeo, cada um vira uma camada separada,
// e dezenas delas derrubam o FPS em celulares simples.
export const contextoLeve = (tela) => tela.getContext('2d', { willReadFrequently: true });

// Cada ponto do desenho ocupa `escala` pixels da página.
export function criarIcone(nome, escala = 2, corUnica = null) {
  const tela = document.createElement('canvas');
  tela.width = tela.height = 16;
  tela.style.width = tela.style.height = `${16 * escala}px`;
  tela.setAttribute('aria-hidden', 'true');
  const ctx = contextoLeve(tela);
  ICONES[nome].forEach((linha, y) => [...linha].forEach((letra, x) => {
    if (letra === '.') return;
    ctx.fillStyle = corUnica ?? CORES[letra] ?? CABELO[letra];
    ctx.fillRect(x, y, 1, 1);
  }));
  return tela;
}
