// A animação de andar é medida em distância, não em tempo: o pé só troca quando o corpo avança.
export const PASSADA = 20; // pixels por volta completa (dois passos), igual à abertura das pernas
export const QUADROS_PASSADA = 8;
const INICIO = 2; // as pernas partem juntas, na mesma pose de quem está parado
const LIMITE_PARADO = 100; // ms sem sair do lugar, como ao empurrar uma parede

export function criarPassos() {
  return { caminho: 0, imovel: 0 };
}

// Soma o que o personagem andou de verdade e devolve o quadro, ou null se ele está parado.
export function avancarPassos(passos, distancia, andando, ms) {
  passos.imovel = distancia > 0.01 ? 0 : passos.imovel + ms;
  if (!andando || passos.imovel > LIMITE_PARADO) {
    passos.caminho = 0;
    return null;
  }
  passos.caminho = (passos.caminho + Math.min(distancia, PASSADA / 2)) % PASSADA;
  return (INICIO + Math.floor((passos.caminho / PASSADA) * QUADROS_PASSADA)) % QUADROS_PASSADA;
}
