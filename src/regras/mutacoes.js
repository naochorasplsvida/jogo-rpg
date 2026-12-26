// Mutações dos goblins: cada uma muda um número só. Um goblin pode ter duas, nunca a mesma duas vezes.
import { GOBLIN } from './combate.js';
import { XP } from './progresso.js';

export const MUTACOES = {
  afiada: { peso: 'pesoAfiada', dano: 1.25 }, // soco, arma e ataque com o escudo; o contra-golpe com o escudo não muda
  resistente: { peso: 'pesoResistente', vida: 1.4 },
};
const NOMES = Object.keys(MUTACOES); // a ordem é a dos nomes dos desenhos
const XP_A_MAIS = 5; // por mutação

const vezes = (mutacoes, atributo) => mutacoes.reduce((total, nome) => total * (MUTACOES[nome][atributo] ?? 1), 1);
export const danoDoGoblin = (arma, mutacoes = []) => Math.round(GOBLIN.dano[arma] * vezes(mutacoes, 'dano'));
export const vidaDoGoblin = (mutacoes = []) => Math.round(GOBLIN.vida * vezes(mutacoes, 'vida'));
export const xpDoGoblin = (mutacoes = []) => XP.porGoblin + XP_A_MAIS * mutacoes.length;

// A porcentagem de cada controle de peso no sorteio da primeira mutação. Com tudo em zero, ninguém tem mutação.
export function parteDoPeso(valores, controle) {
  const total = NOMES.reduce((soma, nome) => soma + valores[MUTACOES[nome].peso], 0);
  return total ? Math.round((valores[controle] / total) * 100) : 0;
}

// `chanceDuas` é a parte dos goblins com mutação que recebe a segunda.
export function sortearMutacoes(valores, sorteio = Math.random) {
  const { chanceMutacao, chanceDuas } = valores;
  if (sorteio() * 100 >= chanceMutacao) return [];
  const quantas = sorteio() * 100 < chanceDuas ? 2 : 1;
  const peso = (nome) => valores[MUTACOES[nome].peso];
  const tem = new Set();
  for (let i = 0; i < quantas; i++) {
    const sobram = NOMES.filter((nome) => !tem.has(nome) && peso(nome) > 0);
    let ponto = sorteio() * sobram.reduce((soma, nome) => soma + peso(nome), 0);
    const sorteada = sobram.find((nome) => (ponto -= peso(nome)) < 0);
    if (sorteada) tem.add(sorteada);
  }
  return NOMES.filter((nome) => tem.has(nome));
}
