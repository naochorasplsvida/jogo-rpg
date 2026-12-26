// Qual desenho usar para cada direção. Só existem os do lado direito: o esquerdo é o mesmo, espelhado.
const OITO = ['lado', 'frente-lado', 'frente', 'frente-lado', 'lado', 'costas-lado', 'costas', 'costas-lado'];
const OITAVO = Math.PI / 4;
const FOLGA = Math.PI / 36; // 5 graus a mais para trocar, para o dedo tremendo não ficar alternando desenhos

// Devolve o setor de 0 (direita) a 7, em sentido horário na tela. `atual` é o setor de agora, se houver.
export function setorDe(x, y, atual) {
  const angulo = Math.atan2(y, x);
  if (atual !== undefined) {
    const diferenca = angulo - atual * OITAVO;
    const desvio = Math.abs(Math.atan2(Math.sin(diferenca), Math.cos(diferenca)));
    if (desvio <= OITAVO / 2 + FOLGA) return atual;
  }
  return (Math.round(angulo / OITAVO) + 8) % 8;
}

export const desenhoDoSetor = (setor) => ({ lado: OITO[setor], espelhado: setor >= 3 && setor <= 5 });
