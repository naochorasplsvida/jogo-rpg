// XP e níveis. Valem para a partida: continuam depois da vitória e recomeçam em uma partida nova.
export const XP = {
  porGoblin: 10,
  primeiro: 20, // para ir do nível 1 ao 2
  aumento: 10, // a mais a cada nível seguinte
  cura: 1, // parte da vida máxima recuperada ao subir de nível; 1 é tudo
};

export const xpParaSubir = (nivel) => XP.primeiro + XP.aumento * (nivel - 1);

// Hoje nada é gravado. Para salvar no futuro, basta guardar este objeto (só tem números) e passá-lo
// aqui em CenaJogo.init; o que vier estragado ou não vier recomeça do nível 1.
export function criarProgresso(guardado) {
  const { nivel, xp } = guardado ?? {};
  const vale = Number.isSafeInteger(nivel) && nivel >= 1 && Number.isFinite(xp) && xp >= 0 && xp < xpParaSubir(nivel);
  return vale ? { nivel, xp } : { nivel: 1, xp: 0 };
}

// Soma o XP, guardando o que sobra para o nível seguinte, e devolve quantos níveis subiu.
export function ganharXp(progresso, quanto) {
  const antes = progresso.nivel;
  progresso.xp += quanto;
  while (progresso.xp >= xpParaSubir(progresso.nivel)) {
    progresso.xp -= xpParaSubir(progresso.nivel);
    progresso.nivel++;
  }
  return progresso.nivel - antes;
}

// O coração piora conforme a vida cai: 0 inteiro, 1 rachado, 2 costurado, 3 em duas metades, 4 partido.
export function feridasDoCoracao(vida, maxima) {
  if (vida <= 0) return 4;
  if (vida >= maxima) return 0;
  const parte = vida / maxima;
  if (parte > 0.6) return 1;
  return parte > 0.3 ? 2 : 3;
}
