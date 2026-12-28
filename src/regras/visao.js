import { cienteDoHeroi } from './busca.js';

// Quem faz paredes e árvores ficarem transparentes, e quanto da parede se abre.
export const VISAO = {
  distancia: 48, // 3 blocos, cerca de 3 metros: o herói percebe o goblin
  blocosParado: 2,
  blocosEmAcao: 4, // andando ou lutando
  permanencia: 400, // ms que a área maior dura depois de parar, para não ficar piscando
};

// O herói sempre revela. O goblin só revela enquanto persegue ou se está perto do herói.
export function goblinRevela(estado, distancia) {
  return cienteDoHeroi({ estado }) || distancia <= VISAO.distancia;
}

// Posições, na lista de blocos lado a lado, dos `quantos` mais próximos de x.
export function blocosMaisProximos(centros, x, quantos) {
  return centros
    .map((centro, i) => ({ i, distancia: Math.abs(centro - x) }))
    .sort((a, b) => a.distancia - b.distancia)
    .slice(0, quantos)
    .map(({ i }) => i);
}
