// Goblins que aparecem quando o jogador continua depois da vitória.
import { centroDoTile } from './mapa.js';

export const NASCIMENTO = {
  primeiro: 2000, // ms até o primeiro, depois de continuar
  maximo: 10, // vivos ao mesmo tempo
  distancia: 160, // 10 quadrados: menos que isso é perto demais do herói
  margem: 24, // distância, em pixels, da borda do que a câmera mostra
};

// Valores que a guia Desenvolvimento deixa mudar: chances em %, tempo em segundos entre um goblin e outro.
// Armas, escudo e tempo só valem para os goblins que aparecem depois dos primeiros; as mutações, para todos.
export const AJUSTES = {
  chanceAdaga: { padrao: 25, menor: 0, maior: 100, passo: 5 },
  chanceFaca: { padrao: 25, menor: 0, maior: 100, passo: 5 },
  chanceEscudo: { padrao: 40, menor: 0, maior: 100, passo: 5 },
  tempoGoblins: { padrao: 6, menor: 2, maior: 20, passo: 1 },
  chanceMutacao: { padrao: 40, menor: 0, maior: 100, passo: 5 },
  chanceDuas: { padrao: 25, menor: 0, maior: 100, passo: 5 }, // só entre os que têm mutação
  // Quanto cada mutação pesa no sorteio, em relação às outras.
  pesoAfiada: { padrao: 50, menor: 0, maior: 100, passo: 5 },
  pesoResistente: { padrao: 50, menor: 0, maior: 100, passo: 5 },
  pesoReforcado: { padrao: 50, menor: 0, maior: 100, passo: 5 },
  pesoAgil: { padrao: 50, menor: 0, maior: 100, passo: 5 },
  pesoFirme: { padrao: 50, menor: 0, maior: 100, passo: 5 },
};
// Fora disto a partida pode ficar injusta ou parada. São estimativas do balanceamento.
const SEGURO = { armas: 60, escudo: 50, tempo: { menor: 6, maior: 10 }, mutacao: 70, duas: 50 };
const MENOS_ESCUDO = 0.6; // quem tem arma recebe escudo menos vezes que quem não tem

export const chanceSemArma = ({ chanceAdaga, chanceFaca }) => Math.max(0, 100 - chanceAdaga - chanceFaca);

export function avisosDosAjustes(valores) {
  const { chanceEscudo, tempoGoblins, chanceMutacao, chanceDuas } = valores;
  const avisos = [];
  if (100 - chanceSemArma(valores) > SEGURO.armas) avisos.push(`armas acima de ${SEGURO.armas}%`);
  if (chanceEscudo > SEGURO.escudo) avisos.push(`escudo acima de ${SEGURO.escudo}%`);
  if (tempoGoblins < SEGURO.tempo.menor) avisos.push(`menos de ${SEGURO.tempo.menor} s`);
  if (tempoGoblins > SEGURO.tempo.maior) avisos.push(`mais de ${SEGURO.tempo.maior} s`);
  if (chanceMutacao > SEGURO.mutacao) avisos.push(`mutação acima de ${SEGURO.mutacao}%`);
  if (chanceDuas > SEGURO.duas) avisos.push(`duas mutações acima de ${SEGURO.duas}%`);
  return avisos;
}

// No total, a parte dos goblins com escudo é `chanceEscudo`; o que muda é como ela se divide.
export function sortearTipo(valores, sorteioDaArma = Math.random(), sorteioDoEscudo = Math.random()) {
  const { chanceAdaga, chanceEscudo } = valores;
  const semArma = chanceSemArma(valores) / 100;
  const armados = 1 - semArma;
  const ponto = sorteioDaArma * 100;
  let arma = 'punho';
  if (ponto < chanceAdaga) arma = 'adaga';
  else if (ponto < 100 - semArma * 100) arma = 'faca';

  const escudos = chanceEscudo / 100;
  const semArmaTem = Math.min(1, escudos / (semArma + armados * MENOS_ESCUDO));
  const armadoTem = armados ? (escudos - semArma * semArmaTem) / armados : 0;
  return { arma, escudo: sorteioDoEscudo < (arma === 'punho' ? semArmaTem : armadoTem) };
}

// Um lugar longe do herói, fora da tela e com caminho até ele, ou null se não houver nenhum agora.
// `distancias` vem de calcularDistancias; `vista` é o retângulo do mapa que aparece na tela.
export function escolherNascimento(mapa, distancias, heroi, vista, ocupados = [], sorteio = Math.random()) {
  const { distancia, margem } = NASCIMENTO;
  const lugares = [];
  for (let i = 0; i < distancias.length; i++) {
    const tile = { x: i % mapa.largura, y: Math.floor(i / mapa.largura) };
    if (distancias[i] <= 0 || mapa.solido(tile.x, tile.y)) continue;
    const { x, y } = centroDoTile(tile.x, tile.y);
    const naTela = x > vista.x - margem && x < vista.x + vista.width + margem
      && y > vista.y - margem && y < vista.y + vista.height + margem;
    if (naTela || Math.hypot(x - heroi.x, y - heroi.y) < distancia) continue;
    if (ocupados.some((outro) => Math.hypot(x - outro.x, y - outro.y) < 16)) continue;
    lugares.push({ x, y });
  }
  return lugares[Math.floor(sorteio * lugares.length)] ?? null;
}
