// Molduras da barra de vida e da de XP, desenhadas em pixels, uma vez só. Quem se mexe são as peças
// da página por baixo delas (interface.js). Cada pixel do desenho ocupa 2 na tela (estilo.css).
import { contextoLeve } from './icones.js';

const PRETO = '#1a1423';
const OURO = { luz: '#f7dc85', meio: '#dba53c', sombra: '#a8692a' };
const CORES_CORACAO = {
  o: PRETO, r: '#e0354b', d: '#9c1c34', w: '#ffd9d0', e: '#b3263a', c: '#3a0d18', s: '#cfd6e4', g: '#6d5560', G: '#4a3843',
};

const CORACAO = [
  '..oooo...oooo..', '.orrrro.orrrro.', 'orwwrrrorrrrrdo', 'orwrrrrrrrrrrdo', 'orrrrrrrrrrrrdo',
  'orrrrrrrrrrrrdo', 'orrrrrrrrrrrddo', '.orrrrrrrrrddo.', '..orrrrrrrddo..', '...orrrrrddo...',
  '....orrrddo....', '.....orddo.....', '......odo......', '.......o.......',
];
const FERIDO = [
  CORACAO,
  [ // rachado
    '..oooo...oooo..', '.orrrro.orrrro.', 'orwwrrrorrrrrdo', 'orwrrrrcrrrrrdo', 'orrrrrccrrrrrdo',
    'orrrrrcrrrrrrdo', 'orrrrrccrrrrddo', '.orrrrrcrrrddo.', '..orrrrrrrddo..', '...orrrrrddo...',
    '....orrrddo....', '.....orddo.....', '......odo......', '.......o.......',
  ],
  [ // costurado
    '..oooo...oooo..', '.oeeeeo.orrrro.', 'oewweeeorrrrrdo', 'oeweeeecrrrrrdo', 'oeeeessssrrrrdo',
    'oeeeeecrrrrrrdo', 'oeeeessssrrrddo', '.oeeeeecrrrddo.', '..oeeessssddo..', '...oeeecrddo...',
    '....oeecddo....', '.....oeddo.....', '......odo......', '.......o.......',
  ],
  [ // em duas metades
    '.oooo.....oooo.',
    'orrrro...orrrro',
    'orwwrro.orrrrdo',
    'orwrro..orrrrdo',
    'orrrrro..orrrdo',
    'orrrrro..orrrdo',
    'orrrro..orrrddo',
    '.orrrro.orrddo.',
    '..orrro..oddo..',
    '...orro.oddo...',
    '....orro.oo....',
    '.....oro.......',
    '......oo.......',
    '...............',
  ],
  [ // partido, sem vida
    '.oooo.....oooo.', 'oggggo...oggggo', 'ogggggo.oggggGo', 'oggggo..oggggGo', 'ogggggo..ogggGo',
    'oggggggo.ogggGo', 'oggggo..oggGGo.', '.oggggo..ogGo..', '..ogggo.ogGo...', '...oggo.oGo....',
    '....ogo.oo.....', '.....oo........', '......o........', '...............',
  ],
];

const caneta = (tela) => {
  const ctx = contextoLeve(tela);
  return (cor, x, y, w = 1, h = 1) => { ctx.fillStyle = cor; ctx.fillRect(x, y, w, h); };
};

function disco(ponto, cor, cx, cy, raio) {
  for (let dy = -raio; dy <= raio; dy++) {
    const meia = Math.floor(Math.sqrt(raio * raio - dy * dy + raio * 0.7));
    ponto(cor, cx - meia, cy + dy, meia * 2 + 1);
  }
}

export function pintarCoracao(tela, feridas) {
  contextoLeve(tela).clearRect(0, 0, tela.width, tela.height);
  const ponto = caneta(tela);
  FERIDO[feridas].forEach((linha, y) => [...linha].forEach((letra, x) => {
    if (letra !== '.') ponto(CORES_CORACAO[letra], x, y);
  }));
}

// Medalhão à esquerda e barra com ponta à direita. O miolo da barra fica vazado.
export function pintarMolduraDaVida(tela) {
  const ponto = caneta(tela);
  // Enfeites no meio da barra, em cima e embaixo.
  for (const [y, passo, cor] of [[5, 1, OURO.luz], [25, -1, OURO.sombra]]) {
    [6, 8, 10].forEach((largura, i) => {
      ponto(PRETO, 61 - largura / 2, y + i * passo, largura);
      if (i) ponto(i === 1 ? cor : OURO.meio, 62 - largura / 2, y + i * passo, largura - 2);
    });
  }
  ponto(PRETO, 20, 8, 76); ponto(PRETO, 20, 22, 76);
  ponto(OURO.luz, 20, 9, 76); ponto(OURO.sombra, 20, 21, 76);
  ponto(PRETO, 20, 10, 76); ponto(PRETO, 20, 20, 76);
  // Fim da barra: a cor da vida encosta no dourado, sem linha escura no meio, que parecia vida faltando.
  ponto(PRETO, 96, 9, 1, 13); ponto(OURO.meio, 96, 10, 1, 11); ponto(PRETO, 97, 10, 1, 11);
  ponto(OURO.meio, 57, 8, 8); ponto(OURO.meio, 57, 22, 8);
  ponto(PRETO, 98, 13, 4, 5); ponto(PRETO, 102, 14, 1, 3); ponto(PRETO, 103, 15);
  ponto(OURO.luz, 98, 14, 3); ponto(OURO.meio, 98, 15, 5); ponto(OURO.sombra, 98, 16, 3);
  // Pontas do medalhão.
  for (let i = 0; i < 4; i++) {
    for (const [x, y, w, h] of [[15 - i, i, i * 2 + 1, 1], [15 - i, 30 - i, i * 2 + 1, 1], [i, 15 - i, 1, i * 2 + 1]]) {
      ponto(PRETO, x, y, w, h);
      if (i) ponto(OURO.meio, w > 1 ? x + 1 : x, h > 1 ? y + 1 : y, w > 1 ? w - 2 : 1, h > 1 ? h - 2 : 1);
    }
  }
  disco(ponto, PRETO, 15, 15, 12);
  disco(ponto, OURO.sombra, 15, 15, 11);
  disco(ponto, OURO.meio, 15, 14, 10);
  ponto(OURO.luz, 11, 4, 9);
  disco(ponto, PRETO, 15, 15, 9);
  disco(ponto, '#6b4536', 15, 15, 8);
  disco(ponto, '#8d6350', 15, 14, 7);
}

// Placa "XP" à esquerda, barra dividida em partes e moeda do nível à direita.
export function pintarMolduraDoXp(tela) {
  const ponto = caneta(tela);
  ponto(PRETO, 13, 3, 52); ponto(PRETO, 13, 11, 52);
  ponto(OURO.luz, 13, 4, 52); ponto(OURO.sombra, 13, 10, 52);
  for (let x = 20; x < 63; x += 6) ponto('rgba(26, 20, 35, 0.45)', x, 5, 1, 5);
  ponto(PRETO, 1, 2, 13, 11); ponto(PRETO, 0, 3, 15, 9);
  ponto(OURO.meio, 1, 3, 13, 9);
  ponto(OURO.luz, 2, 3, 11); ponto(OURO.sombra, 2, 11, 11);
  ['w.w.ww.', 'w.w.w.w', '.w..ww.', 'w.w.w..', 'w.w.w..'].forEach((linha, y) => [...linha].forEach((letra, x) => {
    if (letra === 'w') ponto(PRETO, 4 + x, 5 + y);
  }));
  disco(ponto, PRETO, 70, 7, 7);
  disco(ponto, OURO.meio, 70, 7, 6);
  disco(ponto, '#b8501f', 70, 7, 5);
  disco(ponto, '#d9702b', 70, 6, 4);
}

// Números em pixels, uma linha de cada desenho por palavra.
const ALGARISMOS = { // 4 x 7
  '0': '.ww. w..w w..w w..w w..w w..w .ww.',
  '1': '..w. .ww. ..w. ..w. ..w. ..w. .www',
  '2': '.ww. w..w ...w ..w. .w.. w... wwww',
  '3': 'www. ...w ...w .ww. ...w ...w www.',
  '4': 'w..w w..w w..w wwww ...w ...w ...w',
  '5': 'wwww w... www. ...w ...w w..w .ww.',
  '6': '.ww. w... w... www. w..w w..w .ww.',
  '7': 'wwww ...w ...w ..w. ..w. .w.. .w..',
  '8': '.ww. w..w w..w .ww. w..w w..w .ww.',
  '9': '.ww. w..w w..w .www ...w ...w .ww.',
  '/': '...w ...w ..w. ..w. .w.. .w.. w...',
  '%': 'ww..w ww..w ...w. ..w.. .w... w..ww w..ww',
  ' ': '. . . . . . .',
};
const ALGARISMOS_PEQUENOS = { // 3 x 5
  '0': 'www w.w w.w w.w www',
  '1': '.w. ww. .w. .w. www',
  '2': 'www ..w www w.. www',
  '3': 'www ..w .ww ..w www',
  '4': 'w.w w.w www ..w ..w',
  '5': 'www w.. www ..w www',
  '6': 'www w.. www w.w www',
  '7': 'www ..w ..w .w. .w.',
  '8': 'www w.w www w.w www',
  '9': 'www w.w www ..w www',
};
const ROSTO_GOBLIN = ['....gggg....', '...gggggg...', 'gggyyggyyggg', '.ggyoggoygg.', '..ggGGGGgg..', '...gwGGwg...'];
const CORES_ROSTO = { g: '#7cb342', G: '#4b7d2b', y: '#ffd84d', o: PRETO, w: '#fff' };

const emLetras = (texto, fonte) => [...texto].map((letra) => fonte[letra].split(' '));
const largura = (letras) => letras.reduce((soma, [linha]) => soma + linha.length + 1, -1);

function escrever(ponto, letras, esquerda, topo) {
  for (const borda of [1, 0]) {
    let x = esquerda;
    for (const linhas of letras) {
      linhas.forEach((linha, dy) => [...linha].forEach((cheio, dx) => {
        if (cheio === 'w') ponto(borda ? PRETO : '#fff', x + dx - borda, topo + dy - borda, 1 + borda * 2, 1 + borda * 2);
      }));
      x += linhas[0].length + 1;
    }
  }
}

// Escreve no centro da tela, e só quando o valor muda. O texto também fica no elemento, para quem não vê o desenho.
export function pintarNumero(tela, valor) {
  const texto = String(valor);
  if (tela.textContent === texto) return;
  tela.textContent = texto;
  contextoLeve(tela).clearRect(0, 0, tela.width, tela.height);
  const letras = emLetras(texto, ALGARISMOS);
  escrever(caneta(tela), letras, Math.ceil((tela.width - largura(letras)) / 2), (tela.height - letras[0].length) / 2);
}

// O número do nível, no centro da moeda. A tela tem o dobro de pontos, para andar meio pixel do desenho:
// quando a parte branca pesa para a direita, como no "12", o número vai um pouco para a esquerda.
export function pintarNivel(tela, nivel) {
  tela.textContent = nivel;
  contextoLeve(tela).clearRect(0, 0, tela.width, tela.height);
  const letras = emLetras(String(nivel), ALGARISMOS_PEQUENOS);
  const ponto = caneta(tela);
  const lado = tela.width / 2;
  const centro = (lado - 1) / 2;
  const meio = Math.round((centro - centroDoBranco(letras)) * 2) / 2;
  const reto = Math.ceil((lado - largura(letras)) / 2);
  const inicio = nivel < 100 ? Math.min(reto, meio) : reto; // três algarismos já enchem a moeda
  escrever((cor, x, y, w = 1, h = 1) => ponto(cor, x * 2, y * 2, w * 2, h * 2), letras, inicio, (lado - 5) / 2);
}

// Onde fica, na horizontal, o meio dos pontos brancos.
function centroDoBranco(letras) {
  let soma = 0;
  let quantos = 0;
  let x = 0;
  for (const linhas of letras) {
    for (const linha of linhas) [...linha].forEach((cheio, dx) => { if (cheio === 'w') { soma += x + dx; quantos++; } });
    x += linhas[0].length + 1;
  }
  return soma / quantos;
}

export function pintarContador(tela, quantos) {
  const letras = emLetras(String(quantos), ALGARISMOS);
  tela.width = 17 + largura(letras) + 1; // mudar a largura também limpa a tela
  const ponto = caneta(tela);
  ROSTO_GOBLIN.forEach((linha, y) => [...linha].forEach((letra, x) => {
    if (letra !== '.') ponto(CORES_ROSTO[letra], x, y + 2);
  }));
  escrever(ponto, letras, 17, 1);
}
