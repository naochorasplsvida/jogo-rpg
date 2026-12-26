// Mutações dos goblins: cada uma muda um número só. Um goblin pode ter duas, nunca a mesma duas vezes.
import { GOBLIN } from './combate.js';
import { XP } from './progresso.js';

export const MUTACOES = {
  afiada: { dano: 1.25 }, // soco, arma e ataque com o escudo; o contra-golpe com o escudo não muda
  resistente: { vida: 1.4 },
};
const NOMES = Object.keys(MUTACOES); // a ordem é a dos nomes dos desenhos
const XP_A_MAIS = 5; // por mutação

const vezes = (mutacoes, atributo) => mutacoes.reduce((total, nome) => total * (MUTACOES[nome][atributo] ?? 1), 1);
export const danoDoGoblin = (arma, mutacoes = []) => Math.round(GOBLIN.dano[arma] * vezes(mutacoes, 'dano'));
export const vidaDoGoblin = (mutacoes = []) => Math.round(GOBLIN.vida * vezes(mutacoes, 'vida'));
export const xpDoGoblin = (mutacoes = []) => XP.porGoblin + XP_A_MAIS * mutacoes.length;

// `chanceDuas` é a parte dos goblins com mutação que recebe a segunda.
export function sortearMutacoes({ chanceMutacao, chanceDuas }, sorteio = Math.random) {
  if (sorteio() * 100 >= chanceMutacao) return [];
  const quantas = sorteio() * 100 < chanceDuas ? 2 : 1;
  const sobram = [...NOMES];
  const tem = new Set();
  for (let i = 0; i < quantas; i++) tem.add(sobram.splice(Math.floor(sorteio() * sobram.length), 1)[0]);
  return NOMES.filter((nome) => tem.has(nome));
}
