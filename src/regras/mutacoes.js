// Mutações dos goblins: o que cada uma muda. Um goblin pode ter duas, nunca a mesma duas vezes.
import { GOBLIN } from './combate.js';
import { XP } from './progresso.js';

export const MUTACOES = {
  afiada: { peso: 'pesoAfiada', dano: 1.25 }, // soco, arma e ataque com o escudo; o contra-golpe com o escudo não muda
  resistente: { peso: 'pesoResistente', vida: 1.4 },
  reforcado: { peso: 'pesoReforcado', escudo: 1.5 }, // só para quem tem escudo
  agil: { peso: 'pesoAgil', velocidade: 1.25, descanso: 0.7 }, // o "!" e o contra-golpe não mudam
  firme: { peso: 'pesoFirme', firmeza: 0.5 },
};
const NOMES = Object.keys(MUTACOES); // a ordem é a dos nomes dos desenhos
const XP_A_MAIS = 5; // por mutação

const vezes = (mutacoes, atributo) => mutacoes.reduce((total, nome) => total * (MUTACOES[nome][atributo] ?? 1), 1);
export const danoDoGoblin = (arma, mutacoes = []) => Math.round(GOBLIN.dano[arma] * vezes(mutacoes, 'dano'));
export const velocidadeDoGoblin = (mutacoes = []) => GOBLIN.velocidade * vezes(mutacoes, 'velocidade');
export const xpDoGoblin = (mutacoes = []) => XP.porGoblin + XP_A_MAIS * mutacoes.length;

// Só para quem acabou de nascer: também enche a vida e o escudo.
export function mutar(lutador, mutacoes) {
  lutador.vida = lutador.vidaMaxima = Math.round(lutador.vidaMaxima * vezes(mutacoes, 'vida'));
  lutador.escudo = lutador.escudoMaximo = Math.round(lutador.escudoMaximo * vezes(mutacoes, 'escudo'));
  lutador.descanso *= vezes(mutacoes, 'descanso');
  if (mutacoes.includes('firme')) lutador.firmeza = MUTACOES.firme.firmeza;
}

// A porcentagem de cada controle de peso no sorteio da primeira mutação. Com tudo em zero, ninguém tem mutação.
export function parteDoPeso(valores, controle) {
  const total = NOMES.reduce((soma, nome) => soma + valores[MUTACOES[nome].peso], 0);
  return total ? Math.round((valores[controle] / total) * 100) : 0;
}

// `chanceDuas` é a parte dos goblins com mutação que recebe a segunda.
export function sortearMutacoes(valores, temEscudo, sorteio = Math.random) {
  const { chanceMutacao, chanceDuas } = valores;
  if (sorteio() * 100 >= chanceMutacao) return [];
  const quantas = sorteio() * 100 < chanceDuas ? 2 : 1;
  const peso = (nome) => (MUTACOES[nome].escudo && !temEscudo ? 0 : valores[MUTACOES[nome].peso]);
  const tem = new Set();
  for (let i = 0; i < quantas; i++) {
    const sobram = NOMES.filter((nome) => !tem.has(nome) && peso(nome) > 0);
    let ponto = sorteio() * sobram.reduce((soma, nome) => soma + peso(nome), 0);
    const sorteada = sobram.find((nome) => (ponto -= peso(nome)) < 0);
    if (sorteada) tem.add(sorteada);
  }
  return NOMES.filter((nome) => tem.has(nome));
}
