// Itens, espaços de equipamento e mochila. Um lugar é o nome de um espaço de equipamento ou um número
// de 0 a 19, na mochila; em cada um cabe um item, guardado pelo nome dele em ITENS.
export const ESPACOS = {
  cabeca: { nome: 'Cabeça', tipo: 'cabeca' },
  corpo: { nome: 'Corpo', tipo: 'corpo' },
  pernas: { nome: 'Pernas', tipo: 'pernas' },
  botas: { nome: 'Botas', tipo: 'botas' },
  arma: { nome: 'Arma', tipo: 'arma' },
  escudo: { nome: 'Escudo', tipo: 'escudo' },
  luvas: { nome: 'Luvas', tipo: 'luvas' },
  amuleto: { nome: 'Amuleto', tipo: 'amuleto' },
  anel1: { nome: 'Anel', tipo: 'anel' },
  anel2: { nome: 'Anel', tipo: 'anel' },
};
export const NOMES_ESPACOS = Object.keys(ESPACOS);
export const TAMANHO_MOCHILA = 20;

// `bonus` são pontos a mais em cada status enquanto o item está equipado.
export const ITENS = {
  espada: { nome: 'Espada', tipo: 'arma', bonus: { forca: 3 } },
  escudoDeMadeira: { nome: 'Escudo de madeira', tipo: 'escudo', bonus: { constituicao: 3 } },
  capacete: { nome: 'Capacete', tipo: 'cabeca', bonus: { constituicao: 2 } },
  anel: { nome: 'Anel', tipo: 'anel', bonus: { sorte: 3 } },
};
const INICIAIS = ['espada', 'escudoDeMadeira', 'capacete', 'anel'];

const naMochila = (lugar) => typeof lugar === 'number';
export const cabe = (item, lugar) => naMochila(lugar) || ITENS[item].tipo === ESPACOS[lugar].tipo;
export const itemEm = ({ mochila, equipados }, lugar) => (naMochila(lugar) ? mochila[lugar] : equipados[lugar]);

// O que não for um item conhecido, no lugar certo, some; sem nada guardado, vêm os itens iniciais.
export function criarItens(guardado) {
  const serve = (item, lugar) => (typeof item === 'string' && Object.hasOwn(ITENS, item) && cabe(item, lugar) ? item : null);
  const mochila = Array.isArray(guardado?.mochila) ? guardado.mochila : INICIAIS;
  return {
    mochila: Array.from({ length: TAMANHO_MOCHILA }, (_, i) => serve(mochila[i], i)),
    equipados: Object.fromEntries(NOMES_ESPACOS.map((nome) => [nome, serve(guardado?.equipados?.[nome], nome)])),
  };
}

export const bonusDe = ({ equipados }, status) => Object.values(equipados)
  .reduce((soma, item) => soma + (ITENS[item]?.bonus[status] ?? 0), 0);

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
