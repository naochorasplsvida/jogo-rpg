// Baú da Dungeon: distâncias em pixels, dos pés do herói até a base do baú, e o que há dentro dele.
import { TILE } from './mapa.js';

export const BAU = {
  abrir: 2 * TILE, // passando disto, o menu do baú também some
  mostrarPonto: 4 * TILE,
  esconderPonto: 5 * TILE, // maior que `mostrarPonto`, para o ponto não piscar com o herói parado no limite
  espacos: 3,
  itens: ['arco'], // o resto dos espaços fica vazio
  desvendar: 700, // segurando um espaço, em milissegundos
};

export const pontoVisivel = (visivel, distancia) => distancia <= (visivel ? BAU.esconderPonto : BAU.mostrarPonto);

// Cada item cai em um espaço sorteado. Com a lista vazia, o baú não tem nada.
export function criarConteudo(itens = BAU.itens, sortear = Math.random) {
  const espacos = Array.from({ length: BAU.espacos }, () => ({ item: null, visto: false }));
  for (const item of itens) {
    const livres = espacos.filter((espaco) => !espaco.item);
    if (livres.length) livres[Math.floor(sortear() * livres.length)].item = item;
  }
  return espacos;
}

// Amarelo: nunca foi aberto. Branco: já foi, e ainda há item. null: não sobrou nada para pegar.
export function corDoPonto(espacos, jaAberto) {
  if (!jaAberto) return 'amarelo';
  return espacos.some(({ item }) => item) ? 'branco' : null;
}

export function fraseDoMenu(espacos) {
  if (espacos.some(({ item, visto }) => item && visto)) return 'pegar';
  return espacos.some(({ visto }) => !visto) ? 'desvendar' : 'vazio';
}
