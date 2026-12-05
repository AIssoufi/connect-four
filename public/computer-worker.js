/*
 * The Web Worker of the game against the computer: it searches the column of the computer away
 * from the page, which never freezes while the computer thinks. It answers each message
 * `{ id, board, player, level }`, with the level from `COMPUTER_LEVELS`, by `{ id, column }`, with
 * the column from 0, or `null` for a board that the search cannot play.
 */
import { chooseColumn } from './computer-search.js';

globalThis.addEventListener('message', ({ data }) => {
  const column = chooseColumn({ board: data?.board, player: data?.player, level: data?.level });
  globalThis.postMessage({ id: data?.id, column });
});
