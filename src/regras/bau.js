// Baú da Dungeon: distâncias em pixels, dos pés do herói até a base do baú.
import { TILE } from './mapa.js';

export const BAU = {
  abrir: 2 * TILE,
  mostrarPonto: 4 * TILE,
  esconderPonto: 5 * TILE, // maior que `mostrarPonto`, para o ponto não piscar com o herói parado no limite
};

export const pontoVisivel = (visivel, distancia) => distancia <= (visivel ? BAU.esconderPonto : BAU.mostrarPonto);
