import { buildBoardPicture } from './board-picture.js';
import { NOT_FOUND_BOARD, NOT_FOUND_VISUAL_SELECTOR } from './constants.js';
import { startHeader } from './header.js';

/** Fills the header of the page not found, and draws its board, which screen readers skip. */
export const startNotFoundPage = () => {
  startHeader();
  const visualElem = document.querySelector(NOT_FOUND_VISUAL_SELECTOR);
  const isBoardMissing = visualElem?.childElementCount === 0;
  if (isBoardMissing) visualElem.append(buildBoardPicture(NOT_FOUND_BOARD));
};

document.addEventListener('DOMContentLoaded', startNotFoundPage);
