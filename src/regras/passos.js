// A animação de andar é medida em distância, não em tempo: o pé só troca quando o corpo avança.
export const PASSADA = 20; // pixels por volta completa (dois passos), igual à abertura das pernas
// O herói é quase duas vezes mais rápido que o goblin. Com a mesma passada, as pernas trocavam de pose
// 33 vezes por segundo, mais do que o olho e a tela acompanham; com esta, são 18, como nos goblins.
export const PASSADA_HEROI = 36;
// De lado se vê a perna abrir e fechar inteira, e o mesmo ritmo parece mais rápido: 12 trocas por segundo.
export const PASSADA_HEROI_LADO = 56;
export const QUADROS_PASSADA = 8;
const INICIO = 2; // as pernas partem juntas, na mesma pose de quem está parado
const LIMITE_PARADO = 100; // ms sem sair do lugar, como ao empurrar uma parede

export function criarPassos() {
  return { caminho: 0, imovel: 0 };
}

// Soma o que o personagem andou de verdade e devolve o quadro, ou null se ele está parado.
export function avancarPassos(passos, distancia, andando, ms, passada = PASSADA) {
  passos.imovel = distancia > 0.01 ? 0 : passos.imovel + ms;
  if (!andando || passos.imovel > LIMITE_PARADO) {
    passos.caminho = 0;
    return null;
  }
  // Guarda a parte da volta, e não os pixels, para a pose não pular ao mudar de direção.
  passos.caminho = (passos.caminho + Math.min(distancia / passada, 0.5)) % 1;
  return (INICIO + Math.floor(passos.caminho * QUADROS_PASSADA)) % QUADROS_PASSADA;
}
