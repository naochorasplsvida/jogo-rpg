// Escolhas da tela de configurações, guardadas no navegador entre uma visita e outra.
const CHAVE = 'jogo-rpg:configuracoes';
export const PADRAO = {
  graficosSimples: false,
  poucaAnimacao: false,
  mostrarFps: true,
  diagnostico: false, // temporário, ver diagnostico.js
  esconderDirecional: false, // só vale com o diagnóstico ligado
};

// Sem permissão para guardar, ou com dados estragados, o jogo abre no padrão.
export function criarConfiguracoes(abrirGuarda = () => window.localStorage) {
  const valores = { ...PADRAO };
  const ouvintes = [];
  try {
    const guardado = JSON.parse(abrirGuarda().getItem(CHAVE)) ?? {};
    for (const nome of Object.keys(PADRAO)) {
      if (typeof guardado[nome] === 'boolean') valores[nome] = guardado[nome];
    }
  } catch { /* segue com o padrão */ }

  return {
    valores,
    aoMudar(ouvinte) { ouvintes.push(ouvinte); },
    mudar(nome, valor) {
      valores[nome] = valor;
      try {
        abrirGuarda().setItem(CHAVE, JSON.stringify(valores));
      } catch { /* vale só até fechar o jogo */ }
      for (const ouvinte of ouvintes) ouvinte(nome, valor);
    },
  };
}
