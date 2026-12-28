// Itens, espaços de equipamento e mochila. Um lugar é o nome de um espaço de equipamento ou um número
// de 0 a 19, na mochila; em cada um cabe um item, guardado pelo nome dele em ITENS.
export const ESPACOS = {
  cabeca: { nome: 'Cabeça', tipo: 'cabeca' },
  corpo: { nome: 'Corpo', tipo: 'corpo' },
  pernas: { nome: 'Pernas', tipo: 'pernas' },
  botas: { nome: 'Botas', tipo: 'botas' },
  luvas: { nome: 'Luvas', tipo: 'luvas' },
  arma: { nome: 'Arma', tipo: 'arma' },
  arma2: { nome: '2ª arma', tipo: 'arma' },
  escudo: { nome: 'Escudo', tipo: 'escudo' },
  amuleto: { nome: 'Amuleto', tipo: 'amuleto' },
  anel1: { nome: 'Anel', tipo: 'anel' },
  anel2: { nome: 'Anel', tipo: 'anel' },
};
export const NOMES_ESPACOS = Object.keys(ESPACOS);
export const TAMANHO_MOCHILA = 20;
const ARMAS = ['arma', 'arma2'];

// `bonus` são pontos a mais em cada status enquanto o item está equipado; `icone`, quando não é o do tipo;
// `texto`, o que aparece no lugar do efeito.
export const ITENS = {
  espada: { nome: 'Espada', tipo: 'arma', bonus: { forca: 3 } },
  arco: { nome: 'Arco', tipo: 'arma', icone: 'arco', bonus: {}, texto: 'Atira flechas' },
  escudoDeMadeira: { nome: 'Escudo de madeira', tipo: 'escudo', bonus: { constituicao: 3 } },
  capacete: { nome: 'Capacete', tipo: 'cabeca', bonus: { constituicao: 2 } },
  anel: { nome: 'Anel', tipo: 'anel', bonus: { sorte: 3 } },
};
// Põe um item novo no primeiro lugar livre da mochila. Devolve false se ela está cheia.
export function guardarItem({ mochila }, item) {
  const vazio = mochila.indexOf(null);
  if (vazio < 0) return false;
  mochila[vazio] = item;
  return true;
}
export const iconeDe = (item) => ITENS[item].icone ?? ITENS[item].tipo;
const INICIAIS = { mochila: [], equipados: { arma: 'espada', escudo: 'escudoDeMadeira', cabeca: 'capacete', anel1: 'anel' } };

const naMochila = (lugar) => typeof lugar === 'number';
export const cabe = (item, lugar) => naMochila(lugar) || ITENS[item].tipo === ESPACOS[lugar].tipo;
export const itemEm = ({ mochila, equipados }, lugar) => (naMochila(lugar) ? mochila[lugar] : equipados[lugar]);

// O que não for um item conhecido, no lugar certo, some; sem nada guardado, vêm os itens iniciais, já equipados.
export function criarItens(guardado) {
  const serve = (item, lugar) => (typeof item === 'string' && Object.hasOwn(ITENS, item) && cabe(item, lugar) ? item : null);
  const { mochila, equipados } = Array.isArray(guardado?.mochila) ? guardado : INICIAIS;
  return {
    mochila: Array.from({ length: TAMANHO_MOCHILA }, (_, i) => serve(mochila[i], i)),
    equipados: Object.fromEntries(NOMES_ESPACOS.map((nome) => [nome, serve(equipados?.[nome], nome)])),
    armaEscolhida: guardado?.armaEscolhida === 'arma2' ? 'arma2' : 'arma',
  };
}

// O espaço da arma em uso. Com uma arma só, é o dela, seja qual for a escolhida.
export function espacoEmUso({ equipados, armaEscolhida }) {
  const outro = ARMAS.find((nome) => nome !== armaEscolhida);
  return !equipados[armaEscolhida] && equipados[outro] ? outro : armaEscolhida;
}
// Sem nenhuma equipada, é null, e o herói luta com socos.
export const armaEmUso = (personagem) => personagem.equipados[espacoEmUso(personagem)];
// A arma que entra ao trocar, ou null se não há duas equipadas.
export const armaReserva = (personagem) => {
  const [primeira, segunda] = ARMAS.map((nome) => personagem.equipados[nome]);
  if (!primeira || !segunda) return null;
  return espacoEmUso(personagem) === 'arma' ? segunda : primeira;
};
export function trocarArma(personagem) {
  if (!armaReserva(personagem)) return false;
  personagem.armaEscolhida = espacoEmUso(personagem) === 'arma' ? 'arma2' : 'arma';
  return true;
}

// O bônus de uma arma só vale enquanto ela está em uso.
export function bonusDe(personagem, status) {
  const emUso = espacoEmUso(personagem);
  return Object.entries(personagem.equipados)
    .filter(([espaco]) => !ARMAS.includes(espaco) || espaco === emUso)
    .reduce((soma, [, item]) => soma + (ITENS[item]?.bonus[status] ?? 0), 0);
}

// Por que o item não pode ir de um lugar para o outro, ou null se pode.
export function impedimento(personagem, de, para) {
  const item = itemEm(personagem, de);
  if (!item || de === para) return 'nada';
  if (!cabe(item, para)) return 'tipo';
  const outro = itemEm(personagem, para);
  if (outro && !cabe(outro, de)) return personagem.mochila.includes(null) ? 'ocupado' : 'cheio';
  return null;
}

// Leva o item; se já houver outro no destino, os dois trocam de lugar. Devolve o impedimento, se houver.
export function moverItem(personagem, de, para) {
  const motivo = impedimento(personagem, de, para);
  if (motivo) return motivo;
  const item = itemEm(personagem, de);
  const outro = itemEm(personagem, para);
  const por = (lugar, valor) => { (naMochila(lugar) ? personagem.mochila : personagem.equipados)[lugar] = valor; };
  por(de, outro);
  por(para, item);
  return null;
}

// Para onde o item iria ao ser usado: um espaço livre do tipo dele ou, sem nenhum, o primeiro.
export function destinoNatural(personagem, de) {
  const item = itemEm(personagem, de);
  if (!item) return null;
  if (!naMochila(de)) {
    const vazio = personagem.mochila.indexOf(null);
    return vazio < 0 ? null : vazio;
  }
  const espacos = NOMES_ESPACOS.filter((nome) => cabe(item, nome));
  return espacos.find((nome) => !personagem.equipados[nome]) ?? espacos[0];
}
