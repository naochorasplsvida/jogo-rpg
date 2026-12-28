import { AJUSTES } from './regras/nascimento.js';

// Escolhas da tela de configurações, guardadas no navegador entre uma visita e outra.
const CHAVE = 'jogo-rpg:configuracoes';
export const PADRAO = {
  graficosSimples: false,
  poucaAnimacao: false,
  mostrarFps: true,
  orientacao: 'sistema', // ver orientacao.js
  diagnostico: false, // temporário, ver diagnostico.js
  esconderDirecional: false, // só vale com o diagnóstico ligado
  heroiInvisivel: false, // os goblins não o percebem; só para testes
  mostrarVisao: false, // o alcance da visão e o que cada goblin está fazendo
  tamanhoDirecional: 100, // em %, assim como o do botão Atacar
  tamanhoAtacar: 100,
  ...Object.fromEntries(Object.entries(AJUSTES).map(([nome, { padrao }]) => [nome, padrao])),
};
// Ao abrir o jogo de novo, estas voltam ao padrão: esquecer o herói invisível pareceria um defeito.
const SEM_GUARDAR = ['heroiInvisivel'];
export const TAMANHO = { menor: 80, maior: 140 };

export const ORIENTACOES = ['sistema', 'vertical', 'horizontal'];

const serve = (nome, valor) => {
  if (typeof valor !== typeof PADRAO[nome]) return false;
  if (nome === 'orientacao') return ORIENTACOES.includes(valor);
  const { menor, maior } = AJUSTES[nome] ?? TAMANHO;
  return typeof valor !== 'number' || (valor >= menor && valor <= maior);
};

// Sem permissão para guardar, ou com dados estragados, o jogo abre no padrão.
export function criarConfiguracoes(abrirGuarda = () => window.localStorage) {
  const valores = { ...PADRAO };
  const ouvintes = [];
  try {
    const guardado = JSON.parse(abrirGuarda().getItem(CHAVE)) ?? {};
    for (const nome of Object.keys(PADRAO)) {
      if (!SEM_GUARDAR.includes(nome) && serve(nome, guardado[nome])) valores[nome] = guardado[nome];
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
