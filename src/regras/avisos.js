// Onde ficam a barra de vida e o "!" sobre cada goblin, em pixels do mapa.
export const AVISO = {
  altura: 11, // do meio do goblin até o alto da barra
  comChifres: 14, // deixa um vão até a ponta deles
  barra: 3,
  duvida: { largura: 6 }, // sem a borda; o "?" tem a altura do "!"
  exclamacao: { largura: 4, altura: 9, vao: 1 }, // o vão até a barra
  maximo: 20, // quanto pode subir para sair de cima dos avisos de outro goblin
};

// Recebe { x, y, largura, exclama, chifres } de cada goblin e devolve o alto da barra de cada um, na mesma ordem.
// Com goblins encostados, os avisos de quem está atrás sobem até não ficarem por cima dos de quem está na frente.
export function alturaDosAvisos(goblins) {
  const { altura, comChifres, barra, exclamacao, maximo } = AVISO;
  const postos = [];
  const alturas = [];
  const naFrente = goblins.map((_, i) => i).sort((a, b) => goblins[b].y - goblins[a].y || a - b);
  for (const i of naFrente) {
    const { x, y, largura, exclama, chifres } = goblins[i];
    const acima = exclama ? exclamacao.altura + exclamacao.vao : 0;
    const inicio = y - (chifres ? comChifres : altura);
    let topo = inicio;
    for (let bate = true; bate && inicio - topo < maximo;) {
      const outro = postos.find((p) => (
        Math.abs(p.x - x) < (p.largura + largura) / 2 && topo - acima <= p.fim && topo + barra >= p.comeco
      ));
      bate = Boolean(outro);
      if (outro) topo = Math.max(inicio - maximo, outro.comeco - barra - 1);
    }
    postos.push({ x, largura, comeco: topo - acima, fim: topo + barra });
    alturas[i] = topo;
  }
  return alturas;
}
