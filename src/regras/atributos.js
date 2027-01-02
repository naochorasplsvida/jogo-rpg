// Status do personagem. Tudo é sempre calculado do zero, valor base + pontos + itens: nada se soma ao
// valor atual, para não sobrar bônus de um item que já saiu.
import { HEROI } from './combate.js';
import { ITENS, NOMES_ESPACOS, armaEmUso, bonusDe, cabe, criarItens } from './itens.js';
import { criarProgresso } from './progresso.js';

export const PONTOS_POR_NIVEL = 3;

// `porPonto` é quanto cada ponto acrescenta a `base`; `maximo`, quantos pontos valem, contando os itens.
export const STATUS = {
  forca: { nome: 'Força', efeito: 'Dano', base: HEROI.dano, porPonto: 2, unidade: '' },
  constituicao: { nome: 'Constituição', efeito: 'Vida', base: HEROI.vida, porPonto: 3, unidade: '' },
  agilidade: { nome: 'Agilidade', efeito: 'Velocidade', base: 100, porPonto: 1, unidade: '%', maximo: 30 },
  sorte: { nome: 'Sorte', efeito: 'Crítico', base: HEROI.critico * 100, porPonto: 2, unidade: '%', maximo: 22 },
};
export const NOMES_STATUS = Object.keys(STATUS);
const semPontos = () => Object.fromEntries(NOMES_STATUS.map((nome) => [nome, 0]));
const somar = (pontos) => NOMES_STATUS.reduce((soma, nome) => soma + pontos[nome], 0);

export const pontosGanhos = (nivel) => (nivel - 1) * PONTOS_POR_NIVEL;
// `descartados` são os que o jogador escolheu perder ao resetar.
export const pontosUsados = ({ status }) => somar(status);
export const pontosLivres = ({ nivel, status, descartados }) => pontosGanhos(nivel) - somar(status) - descartados;

// Hoje nada é gravado. Para salvar no futuro, basta guardar este objeto e passá-lo aqui em CenaJogo.init.
// O que vier estragado, ou com mais pontos do que o nível dá, volta a zero e os pontos ficam livres.
export function criarPersonagem(guardado) {
  const { nivel, xp } = criarProgresso(guardado);
  const status = semPontos();
  for (const nome of NOMES_STATUS) {
    const valor = guardado?.status?.[nome];
    if (Number.isSafeInteger(valor) && valor > 0) status[nome] = valor;
  }
  const contar = (valor) => (Number.isSafeInteger(valor) && valor > 0 ? Math.min(valor, pontosGanhos(nivel)) : 0);
  const descartados = contar(guardado?.descartados);
  const cabe = somar(status) + descartados <= pontosGanhos(nivel);
  return {
    nivel, xp, status: cabe ? status : semPontos(), descartados, devolvidos: contar(guardado?.devolvidos), ...criarItens(guardado),
  };
}

// Pontos mais o bônus dos itens equipados.
export const totalDe = (personagem, nome, rascunho) => (
  personagem.status[nome] + bonusDe(personagem, nome) + (rascunho?.[nome] ?? 0)
);

export function valorDe(personagem, nome, pontos) {
  const { base, porPonto, maximo = Infinity } = STATUS[nome];
  const inicial = nome === 'forca' && !armaEmUso(personagem) ? HEROI.danoDoSoco : base;
  return inicial + porPonto * Math.min(pontos, maximo);
}

// Quanto os itens equipados mudam o valor final. A arma em uso conta inteira: sem ela, seriam socos.
export function efeitoDosItens(personagem, nome, rascunho) {
  const semItens = { ...personagem, equipados: {} };
  const valor = (dono) => valorDe(dono, nome, totalDe(dono, nome, rascunho));
  return valor(personagem) - valor(semItens);
}
// O que um item muda na partida: [nome do status, quanto]. Os pontos distribuídos contam, porque perto do
// máximo de um status ele soma menos.
export function efeitosDoItem(item, status = semPontos()) {
  const espaco = NOMES_ESPACOS.find((nome) => cabe(item, nome));
  const personagem = { status, equipados: { [espaco]: item }, armaEscolhida: 'arma' };
  return NOMES_STATUS.filter((nome) => ITENS[item].bonus[nome]).map((nome) => [nome, efeitoDosItens(personagem, nome)]);
}

// O que vale na partida, com os pontos já confirmados e os itens equipados.
export function calcularAtributos(personagem) {
  const valor = (nome) => valorDe(personagem, nome, totalDe(personagem, nome));
  return {
    dano: valor('forca'),
    vidaMaxima: valor('constituicao'),
    velocidade: HEROI.velocidade * valor('agilidade') / 100,
    critico: valor('sorte') / 100,
  };
}

// Um item mudou a vida máxima: a vida continua na mesma proporção. A proporção exata fica guardada enquanto
// a vida não muda por outro motivo; sem isso, pôr e tirar o item somaria os arredondamentos.
export function manterProporcao(lutador, vidaMaxima) {
  if (vidaMaxima === lutador.vidaMaxima) return;
  const { vida, vidaMaxima: antes, proporcao } = lutador;
  const parte = proporcao?.vida === vida && proporcao.vidaMaxima === antes ? proporcao.parte : vida / antes;
  lutador.vidaMaxima = vidaMaxima;
  lutador.vida = vida > 0 ? Math.max(1, Math.round(parte * vidaMaxima)) : 0;
  lutador.proporcao = { vida: lutador.vida, vidaMaxima, parte };
}

// Pontos colocados no menu e ainda não confirmados.
export const criarRascunho = semPontos;
export const pontosNoRascunho = somar;

export function podeSomar(personagem, rascunho, nome) {
  const { maximo = Infinity } = STATUS[nome];
  return somar(rascunho) < pontosLivres(personagem) && totalDe(personagem, nome, rascunho) < maximo;
}

// Pontos novos em Constituição também enchem a vida que acrescentam. Os devolvidos por um reset, que são os
// primeiros a ser gastos, não: senão, resetar e gastar de novo curaria sem limite.
export const vidaDoRascunho = ({ devolvidos }, rascunho) => (
  Math.max(0, rascunho.constituicao - devolvidos) * STATUS.constituicao.porPonto
);

// Os quatro status voltam ao início. Nível, XP e itens ficam. Sem `manter`, os pontos usados se perdem.
export function resetarStatus(personagem, manter) {
  const usados = somar(personagem.status);
  if (!usados) return false;
  personagem.status = semPontos();
  personagem[manter ? 'devolvidos' : 'descartados'] += usados;
  return true;
}

export function confirmarRascunho(personagem, rascunho) {
  if (!somar(rascunho) || somar(rascunho) > pontosLivres(personagem)) return false;
  personagem.devolvidos = Math.max(0, personagem.devolvidos - somar(rascunho));
  for (const nome of NOMES_STATUS) {
    personagem.status[nome] += rascunho[nome];
    rascunho[nome] = 0;
  }
  return true;
}

// Um sorteio por goblin atingido. Vale igual para o corpo e para o escudo dele.
export function sortearGolpe({ dano, critico }, sorteio = Math.random()) {
  const foiCritico = sorteio < critico;
  return { dano: foiCritico ? dano * HEROI.danoCritico : dano, critico: foiCritico };
}
