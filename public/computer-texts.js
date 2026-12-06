import { COMPUTER_GAME_TEXTS, LEVEL_TEXTS } from './computer-constants.js';
import {
  DRAW_TEXT, GAME_STATES, TURN_PILL_TEXT, WINNER_PILL_TEXT, YOUR_TOKENS_TEXT,
} from './constants.js';
import {
  capitalize, fillText, getChipLine, getTokensLeftText,
} from './texts.js';
import {
  countPlayedTokens, getNextPlayer, getPlayerColorName, getPositionNumber, hasOwnKey,
} from './utils.js';

/**
 * Names a level as the line above the status does, in lower case.
 * @param {string} level - The id of the level, such as `medium`.
 * @returns {string} Its name, such as `moyen`, empty for an unknown level.
 */
const getLevelWord = (level) => (
  hasOwnKey({ table: LEVEL_TEXTS, key: level }) ? LEVEL_TEXTS[level].name.toLowerCase() : ''
);

/**
 * Names a level as its pill does.
 * @param {string} level - The id of the level, such as `medium`.
 * @returns {string} Its name, such as `Moyen`, empty for an unknown level.
 */
export const getLevelName = (level) => (
  hasOwnKey({ table: LEVEL_TEXTS, key: level }) ? LEVEL_TEXTS[level].name : ''
);

/**
 * Writes the state of a game against the computer, as the title of the page.
 * @param {object} params
 * @param {object} [params.game] - The game status that the API returned.
 * @param {string} params.you - The color of the player.
 * @returns {string} « À toi de jouer », « L’ordinateur réfléchit », the winner, or a draw; empty
 *   for a game the page cannot describe.
 * @example getComputerStatusText({ game, you: 'red' }) // on red's turn: 'À toi de jouer'
 */
export const getComputerStatusText = ({ game, you }) => {
  switch (game?.state) {
    case GAME_STATES.playing: {
      const nextPlayer = getNextPlayer(game);
      if (getPlayerColorName(nextPlayer) === null) return '';
      return nextPlayer === you ? COMPUTER_GAME_TEXTS.yourTurn : COMPUTER_GAME_TEXTS.computerTurn;
    }
    case GAME_STATES.won:
      if (getPlayerColorName(game.winner) === null) return '';
      return game.winner === you ? COMPUTER_GAME_TEXTS.youWon : COMPUTER_GAME_TEXTS.computerWon;
    case GAME_STATES.draw:
      return DRAW_TEXT;
    default:
      return '';
  }
};

/**
 * Writes the line above the status: the number of the move to play and the level, or that the
 * game is over at the level.
 * @param {object} params
 * @param {object} [params.game] - The game status that the API returned.
 * @param {string} params.level - The id of the level.
 * @returns {string} The line, empty for a game the page cannot describe.
 * @example getComputerEyebrow({ game, level: 'medium' }) // with 7 tokens on the board
 *   // 'Coup n° 8 · Niveau moyen'
 */
export const getComputerEyebrow = ({ game, level }) => {
  const values = { number: countPlayedTokens(game?.board) + 1, level: getLevelWord(level) };
  switch (game?.state) {
    case GAME_STATES.playing:
      return fillText({ template: COMPUTER_GAME_TEXTS.moveNumber, values });
    case GAME_STATES.won:
    case GAME_STATES.draw:
      return fillText({ template: COMPUTER_GAME_TEXTS.gameOver, values });
    default:
      return '';
  }
};

/**
 * Writes the move that filled a cell, for screen readers, from the side of the player.
 * @param {string} you - The color of the player.
 * @returns {(cell: { board: Array<Array<string|number>>, rowIndex: number,
 *   columnIndex: number }) => string} Writes « Tu as joué… » for a token of the player and
 *   « L’ordinateur a joué… » for one of the computer, empty for an empty cell.
 */
export const describeComputerGameMove = (you) => ({ board, rowIndex, columnIndex }) => {
  const token = board?.[rowIndex]?.[columnIndex];
  if (getPlayerColorName(token) === null) return '';

  const template = token === you
    ? COMPUTER_GAME_TEXTS.yourMoveForReaders
    : COMPUTER_GAME_TEXTS.computerMoveForReaders;
  return fillText({
    template,
    values: { column: getPositionNumber(columnIndex), row: getPositionNumber(rowIndex) },
  });
};

/**
 * Writes the visible line under the status that says where the computer played last.
 * @param {number|null} columnIndex - The column of its last token, from 0, or `null` for none.
 * @returns {string} « L’ordinateur a joué en colonne 5. », empty without a column.
 */
export const getComputerMoveText = (columnIndex) => (Number.isInteger(columnIndex)
  ? fillText({
    template: COMPUTER_GAME_TEXTS.computerMove,
    values: { column: getPositionNumber(columnIndex) },
  })
  : '');

/**
 * Picks the template of the name of a card, which a screen reader reads.
 * @param {object} params
 * @param {boolean} params.isComputer - Whether it is the card of the computer.
 * @param {boolean} params.isTurn - Whether its side plays next.
 * @param {boolean} params.isWinner - Whether its side won.
 * @returns {string} The template, from `COMPUTER_GAME_TEXTS`.
 */
const getCardLabelTemplate = ({ isComputer, isTurn, isWinner }) => {
  if (isComputer) {
    if (isWinner) return COMPUTER_GAME_TEXTS.computerWinCard;
    return isTurn ? COMPUTER_GAME_TEXTS.computerThinkingCard : COMPUTER_GAME_TEXTS.computerCard;
  }
  if (isWinner) return COMPUTER_GAME_TEXTS.yourWinCard;
  return isTurn ? COMPUTER_GAME_TEXTS.yourTurnCard : COMPUTER_GAME_TEXTS.yourCard;
};

/**
 * Picks the pill of a card: the winner's, the turn of the player, or the level of the computer,
 * which its card always shows.
 * @param {object} params
 * @param {boolean} params.isComputer - Whether it is the card of the computer.
 * @param {boolean} params.isTurn - Whether its side plays next.
 * @param {boolean} params.isWinner - Whether its side won.
 * @param {string} params.level - The id of the level.
 * @returns {string} The pill, empty for none.
 */
const getCardPill = ({
  isComputer, isTurn, isWinner, level,
}) => {
  if (isWinner) return WINNER_PILL_TEXT;
  if (isComputer) return getLevelName(level);
  return isTurn ? TURN_PILL_TEXT : '';
};

/**
 * Writes the line of a chip of a narrow screen: « Toi · 17 jetons » on the chip of the player
 * (screen 23), the pill then the tokens on the chip of the computer, « Moyen · 17 jetons », and on
 * the chip of the winner.
 * @param {object} params
 * @param {boolean} params.isComputer - Whether it is the chip of the computer.
 * @param {boolean} params.isWinner - Whether its side won.
 * @param {string} params.pill - The pill of the card.
 * @param {string} params.tokens - The tokens left, such as `17 jetons`.
 * @returns {string} The line.
 */
const getCardChipLine = ({
  isComputer, isWinner, pill, tokens,
}) => {
  if (isComputer || isWinner) return getChipLine({ pill, tokens });
  return fillText({ template: YOUR_TOKENS_TEXT, values: { tokens } });
};

/**
 * Names the card of the player: their nickname, else their color (M3, screen 22).
 * @param {object} params
 * @param {string} params.color - The name of the player's color, such as `rouge`.
 * @param {string} [params.yourName] - The nickname of this device, empty for none.
 * @returns {string} The name, such as `Issoufi` or `Rouge`.
 */
const getYourCardName = ({ color, yourName }) => {
  const hasNickname = typeof yourName === 'string' && yourName.trim() !== '';
  return hasNickname ? yourName.trim() : capitalize(color);
};

/**
 * Writes the texts of the cards of a game against the computer: the player's, named by their
 * nickname or their color with « Toi · 17 jetons » (M3), and « Ordinateur », with its level.
 * @param {object} params
 * @param {string} params.you - The color of the player.
 * @param {string} params.level - The id of the level.
 * @param {string} [params.yourName] - The nickname of this device, empty for none.
 * @returns {(cardState: { player: string, tokensLeft: number, isTurn: boolean,
 *   isWinner: boolean }) => { name: string, label: string, pill: string, tokens: string,
 *   chipLine: string, isComputer: boolean }} Writes the texts of a card, for
 *   `renderCardsFromTexts`; every text is empty for a value that is no known player.
 * @example getComputerCardTexts({ you: 'red', level: 'medium' })({ player: 'red',
 *   tokensLeft: 17, isTurn: true, isWinner: false })
 *   // { name: 'Rouge', tokens: 'Toi · 17 jetons', chipLine: 'Toi · 17 jetons', pill: 'À toi', … }
 */
export const getComputerCardTexts = ({ you, level, yourName = '' }) => ({
  player, tokensLeft, isTurn = false, isWinner = false,
}) => {
  const color = getPlayerColorName(player);
  if (color === null) {
    return {
      name: '', label: '', pill: '', tokens: '', chipLine: '', isComputer: false,
    };
  }

  const isComputer = player !== you;
  const pill = getCardPill({
    isComputer, isTurn, isWinner, level,
  });
  const tokens = getTokensLeftText(tokensLeft);
  return {
    name: isComputer ? COMPUTER_GAME_TEXTS.computerName : getYourCardName({ color, yourName }),
    label: fillText({
      template: getCardLabelTemplate({ isComputer, isTurn, isWinner }),
      values: { color, level: getLevelWord(level) },
    }),
    pill,
    tokens: isComputer ? tokens : fillText({ template: YOUR_TOKENS_TEXT, values: { tokens } }),
    chipLine: getCardChipLine({
      isComputer, isWinner, pill, tokens,
    }),
    isComputer,
  };
};

/**
 * Writes the score pill of the session, the player first.
 * @param {object} params
 * @param {{ you: number, computer: number }} params.score - The games won by each side.
 * @param {{ you: string, computer: string }} params.colors - The color of each side.
 * @returns {{ you: { name: string, seat: string }, computer: { name: string, seat: string },
 *   value: string, label: string }} The names and colors of the sides, the score such as `1 : 2`,
 *   and the name of the pill for a screen reader.
 * @example getComputerScoreTexts({ score: { you: 1, computer: 2 }, colors }).label
 *   // 'Score de la session : toi 1, ordinateur 2'
 */
export const getComputerScoreTexts = ({ score, colors }) => {
  const values = { yours: score.you, computer: score.computer };
  return {
    you: { name: COMPUTER_GAME_TEXTS.yourName, seat: colors.you },
    computer: { name: COMPUTER_GAME_TEXTS.computerName, seat: colors.computer },
    value: fillText({ template: COMPUTER_GAME_TEXTS.score, values }),
    label: fillText({ template: COMPUTER_GAME_TEXTS.scoreLabel, values }),
  };
};

/**
 * Writes the hint of a touch screen once the player aimed at a column with a first tap.
 * @param {number} columnIndex - The column aimed at, from 0.
 * @returns {string} « Touche encore la colonne 3 pour lâcher ton jeton. »
 */
export const getComputerTouchAimHint = (columnIndex) => fillText({
  template: COMPUTER_GAME_TEXTS.touchAimHint,
  values: { number: getPositionNumber(columnIndex) },
});
