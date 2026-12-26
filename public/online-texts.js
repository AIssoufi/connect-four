import {
  DRAW_TEXT, GAME_STATES, TURN_PILL_TEXT, WINNER_PILL_TEXT, YOUR_TOKENS_TEXT,
} from './constants.js';
import {
  CONNECTING_TEXT, END_REASONS, FORFEIT_EYEBROW_TEXT, FORFEIT_LOSS_DETAIL_TEXT,
  FORFEIT_WIN_DETAIL_TEXT, HOST_LIVE_TEXT, HOST_RECONNECTING_TEXT, INVITE_CODE_LABEL,
  INVITED_BY_TEXT, INVITED_TEXT, JOIN_DETAIL_BY_TEXT, JOIN_DETAIL_TEXT, LABEL_PART_SEPARATOR,
  LIVE_PILL_TEXT, LIVE_STATUSES, LIVE_WITH_TEXT,
  ONLINE_CARD_LABEL_PARTS, OPPONENT_AIM_TEXT, OPPONENT_LEFT_TEXT, OPPONENT_LEFT_TITLE,
  OPPONENT_MOVE_LINE_TEXT, OPPONENT_OFFLINE_CHIP_TEXT, OFFER_REMATCH_TEXT,
  OPPONENT_OFFLINE_PILL_TEXT, OPPONENT_QUIT_TEXT, OPPONENT_THINKING_TEXT, PLAY_PATH_PREFIX,
  PLAYER_MOVE_TEXT, PLAYER_WON_TEXT, PRESENCE_TEXTS, QUIT_DIALOG_TEXT, RECONNECTING_TEXT,
  REMATCH_DECLINED_MESSAGE,
  REMATCH_NOTE_THEY_START, REMATCH_NOTE_YOU_START, REMATCH_OFFER_THEY_START, REMATCH_OFFER_TITLE,
  REMATCH_OFFER_YOU_START, ROUND_RESULTS, SCORE_LABEL, SCORE_TEXT, SEATS, THEIR_TURN_PILL_TEXT,
  WAITING_FOR_PLAYER_TEXT, WAITING_FOR_REMATCH_TEXT, YOU_QUIT_TEXT, YOU_WON_TEXT,
  YOUR_MOVE_TEXT, YOUR_TURN_TEXT,
} from './online-constants.js';
import {
  capitalize, fillText, getChipLine, getTokensLeftText,
} from './texts.js';
import {
  getNextPlayer, getPlayerColorName, getPositionNumber, isGameOver,
} from './utils.js';

/** The protocol at the start of a link, which the invitation leaves out. */
const LINK_PROTOCOL_PATTERN = /^https?:\/\//;

/**
 * Gives the seat of the other player.
 * @param {string} seat - A seat, such as `red`.
 * @returns {string|null} The other seat, or `null` for a value that is no seat.
 * @example getOpponentSeat('red') // 'yellow'
 */
export const getOpponentSeat = (seat) => {
  if (seat === SEATS.host) return SEATS.guest;
  if (seat === SEATS.guest) return SEATS.host;
  return null;
};

/**
 * Tells whether a player of an online game has a live socket open.
 * @param {object} params
 * @param {object} [params.players] - The players of the game, as the `state` message gives them.
 * @param {string} params.seat - The seat of the player.
 * @returns {boolean} `true` only when the server says so.
 */
export const isSeatOnline = ({ players, seat }) => players?.[seat]?.online === true;

/**
 * Names a player of an online game: by their nickname, else by their color.
 * @param {object} params
 * @param {object} [params.players] - The players of the game, as the server gives them.
 * @param {string} params.seat - The seat of the player.
 * @returns {string} The nickname, the color with a capital letter without one, or an empty text
 *   for a value that is no seat.
 * @example getSeatName({ players: { red: { nickname: null } }, seat: 'red' }) // 'Rouge'
 */
export const getSeatName = ({ players, seat }) => {
  const nickname = players?.[seat]?.nickname;
  const hasNickname = typeof nickname === 'string' && nickname !== '';
  if (hasNickname) return nickname;

  const colorName = getPlayerColorName(seat);
  return colorName ? capitalize(colorName) : '';
};

/**
 * Writes the status of an online game, from the side of the player: their turn, the opponent who
 * thinks or who is away, or the result.
 * @param {object} params
 * @param {object} [params.game] - The game of the `state` message.
 * @param {string} params.you - The seat of the player.
 * @param {object} [params.players] - The players of the game.
 * @returns {string} The status, empty for a game the page cannot describe.
 * @example getOnlineStatusText({ game, you: 'red', players }) // 'Karim réfléchit'
 */
export const getOnlineStatusText = ({ game, you, players }) => {
  switch (game?.state) {
    case GAME_STATES.won: {
      if (game.winner === you) return YOU_WON_TEXT;
      const winnerName = getSeatName({ players, seat: game.winner });
      return winnerName ? fillText({ template: PLAYER_WON_TEXT, values: { name: winnerName } }) : '';
    }
    case GAME_STATES.draw:
      return DRAW_TEXT;
    case GAME_STATES.playing: {
      const nextPlayer = getNextPlayer(game);
      if (nextPlayer === you) return YOUR_TURN_TEXT;
      const name = getSeatName({ players, seat: nextPlayer });
      if (!name) return '';
      const isAway = !isSeatOnline({ players, seat: nextPlayer });
      const template = isAway ? WAITING_FOR_PLAYER_TEXT : OPPONENT_THINKING_TEXT;
      return fillText({ template, values: { name } });
    }
    default:
      return '';
  }
};

/**
 * Writes a move of an online game for screen readers, from the side of the player: their own
 * move, or the move of the opponent by name, then the column and the row of the cell.
 * @param {object} params
 * @param {Array<Array<string|number>>} [params.board] - The board after the move, top row first.
 * @param {number} params.rowIndex - The index of the row of the cell, from 0 for the top one.
 * @param {number} params.columnIndex - The index of the column of the cell, from 0 for the left
 *   one.
 * @param {string} params.you - The seat of the player.
 * @param {object} [params.players] - The players of the game.
 * @returns {string} The move, empty when the cell holds no token of a seat.
 * @example getOnlineMoveText({ board, rowIndex: 5, columnIndex: 2, you: 'yellow', players })
 *   // 'Karim a joué colonne 3, ligne 6.', with a red token there
 */
export const getOnlineMoveText = ({
  board, rowIndex, columnIndex, you, players,
}) => {
  const seat = board?.[rowIndex]?.[columnIndex];
  if (getPlayerColorName(seat) === null) return '';

  const values = { column: getPositionNumber(columnIndex), row: getPositionNumber(rowIndex) };
  if (seat === you) return fillText({ template: YOUR_MOVE_TEXT, values });

  const name = getSeatName({ players, seat });
  return fillText({ template: PLAYER_MOVE_TEXT, values: { ...values, name } });
};

/**
 * Picks the pill of a player card of an online game.
 * @param {object} params
 * @param {boolean} params.isYou - Whether the card is the one of the player.
 * @param {boolean} params.isTurn - Whether its player plays next.
 * @param {boolean} params.isWinner - Whether its player won.
 * @returns {string} « Victoire », « À toi », « Son tour », or an empty text.
 */
const getOnlinePillText = ({ isYou, isTurn, isWinner }) => {
  if (isWinner) return WINNER_PILL_TEXT;
  if (!isTurn) return '';
  return isYou ? TURN_PILL_TEXT : THEIR_TURN_PILL_TEXT;
};

/**
 * Picks the part of the name of a card that tells the role of its player in the game.
 * @param {object} params
 * @param {boolean} params.isYou - Whether the card is the one of the player.
 * @param {boolean} params.isTurn - Whether its player plays next.
 * @param {boolean} params.isWinner - Whether its player won.
 * @returns {string} The part, empty for a player who neither plays nor won.
 */
const getRoleLabelPart = ({ isYou, isTurn, isWinner }) => {
  if (isWinner) return ONLINE_CARD_LABEL_PARTS.winner;
  if (!isTurn) return '';
  return isYou ? ONLINE_CARD_LABEL_PARTS.yourTurn : ONLINE_CARD_LABEL_PARTS.theirTurn;
};

/**
 * Writes the line of a chip of a narrow screen. The player's says « Toi · 18 jetons » (screen 10),
 * « Victoire · 15 jetons » once they won; the opponent's says their tokens alone, after the dot of
 * their presence that the stylesheet draws, « ● 17 jetons », whose color tells whether they are
 * online (M14): the border of the chip and the status already tell their turn.
 * @param {object} params
 * @param {boolean} params.isYou - Whether it is the chip of the player.
 * @param {boolean} params.isWinner - Whether its player won.
 * @param {string} params.pill - The pill of the card, empty for none.
 * @param {string} params.tokens - The tokens left, such as `17 jetons`.
 * @returns {string} The line.
 */
const getOnlineChipLine = ({
  isYou, isWinner, pill, tokens,
}) => {
  if (!isYou) return tokens;
  if (isWinner) return getChipLine({ pill, tokens });
  return fillText({ template: YOUR_TOKENS_TEXT, values: { tokens } });
};

/**
 * Writes the texts of the card of a player of an online game, named by their nickname.
 * @param {object} params
 * @param {string} params.seat - The seat of the card.
 * @param {string} params.you - The seat of the player of the page.
 * @param {object} [params.players] - The players of the game.
 * @param {number} params.tokensLeft - The tokens that the player of the card has left.
 * @param {boolean} [params.isTurn] - Whether the player of the card plays next.
 * @param {boolean} [params.isWinner] - Whether the player of the card won.
 * @returns {{ name: string, label: string, pill: string, tokens: string, chipLine: string,
 *   presence: string, isYou: boolean, isOnline: boolean }} The texts of the card, with the line
 *   of the chip of a narrow screen from `getOnlineChipLine`. Every text is empty for a value that
 *   is no seat.
 * @example getOnlinePlayerCardTexts({ seat: 'red', you: 'red', players, tokensLeft: 17 })
 *   // { name: 'Issoufi', label: 'Issoufi, toi, rouge', tokens: 'Toi · 17 jetons', ... }
 */
export const getOnlinePlayerCardTexts = ({
  seat, you, players, tokensLeft, isTurn = false, isWinner = false,
}) => {
  const colorName = getPlayerColorName(seat);
  if (!colorName) {
    return {
      name: '',
      label: '',
      pill: '',
      tokens: '',
      chipLine: '',
      presence: '',
      isYou: false,
      isOnline: false,
    };
  }

  const isYou = seat === you;
  const isOnline = isSeatOnline({ players, seat });
  const name = getSeatName({ players, seat });
  const pill = getOnlinePillText({ isYou, isTurn, isWinner });
  const presence = isOnline ? PRESENCE_TEXTS.online : PRESENCE_TEXTS.offline;
  const tokensLeftText = getTokensLeftText(tokensLeft);
  const presencePart = isOnline ? ONLINE_CARD_LABEL_PARTS.online : ONLINE_CARD_LABEL_PARTS.offline;
  const tokens = isYou
    ? fillText({ template: YOUR_TOKENS_TEXT, values: { tokens: tokensLeftText } })
    : tokensLeftText;
  const labelParts = [
    name,
    isYou ? ONLINE_CARD_LABEL_PARTS.you : '',
    colorName,
    getRoleLabelPart({ isYou, isTurn, isWinner }),
    isYou ? '' : presencePart,
  ];

  return {
    name,
    label: labelParts.filter(Boolean).join(LABEL_PART_SEPARATOR),
    pill,
    tokens,
    chipLine: getOnlineChipLine({
      isYou, isWinner, pill, tokens: tokensLeftText,
    }),
    presence,
    isYou,
    isOnline,
  };
};

/**
 * Writes the state of the live connection, for the pill of the header and the chip under the
 * board.
 * @param {object} params
 * @param {string} params.status - The state of `LIVE_STATUSES`.
 * @param {string} params.you - The seat of the player.
 * @param {object} [params.players] - The players of the game, from the last `state`.
 * @returns {{ pill: string, chip: string, isWarning: boolean }} The texts, and whether they warn
 *   of a broken link between the players.
 * @example getConnectionTexts({ status: 'live', you: 'yellow', players })
 *   // { pill: 'En direct', chip: 'Connecté en direct avec Issoufi', isWarning: false }
 */
export const getConnectionTexts = ({ status, you, players }) => {
  if (status === LIVE_STATUSES.connecting) {
    return { pill: CONNECTING_TEXT, chip: CONNECTING_TEXT, isWarning: false };
  }
  if (status !== LIVE_STATUSES.live) {
    return { pill: RECONNECTING_TEXT, chip: RECONNECTING_TEXT, isWarning: true };
  }

  const opponentSeat = getOpponentSeat(you);
  const hasOpponent = Boolean(players?.[opponentSeat]);
  if (!hasOpponent) {
    return { pill: LIVE_PILL_TEXT, chip: LIVE_PILL_TEXT, isWarning: false };
  }

  const values = { name: getSeatName({ players, seat: opponentSeat }) };
  if (!isSeatOnline({ players, seat: opponentSeat })) {
    return {
      pill: fillText({ template: OPPONENT_OFFLINE_PILL_TEXT, values }),
      chip: fillText({ template: OPPONENT_OFFLINE_CHIP_TEXT, values }),
      isWarning: true,
    };
  }
  return {
    pill: LIVE_PILL_TEXT,
    chip: fillText({ template: LIVE_WITH_TEXT, values }),
    isWarning: false,
  };
};

/**
 * Writes the line of the host on their invitation, which says whether their own connection holds.
 * It never says that the host is online unless the server answered: the invitation shows only
 * after a first answer, so any other state is a lost connection.
 * @param {string} status - The state of `LIVE_STATUSES`.
 * @returns {{ text: string, isWarning: boolean }} The line, and whether it warns that the
 *   connection is lost.
 * @example getHostPresence('reconnecting') // { text: 'Toi · reconnexion…', isWarning: true }
 */
export const getHostPresence = (status) => {
  const isLive = status === LIVE_STATUSES.live;
  return {
    text: isLive ? HOST_LIVE_TEXT : HOST_RECONNECTING_TEXT,
    isWarning: !isLive,
  };
};

/**
 * Writes the pill that shows where the opponent aims.
 * @param {object} params
 * @param {object} [params.players] - The players of the game.
 * @param {string} params.seat - The seat of the opponent.
 * @param {number|null} params.columnIndex - The index of the column aimed at, from 0, or `null`.
 * @returns {string} The text, such as `Karim vise la colonne 3`, empty without a column.
 */
export const getOpponentAimText = ({ players, seat, columnIndex }) => {
  if (!Number.isInteger(columnIndex)) return '';

  return fillText({
    template: OPPONENT_AIM_TEXT,
    values: { name: getSeatName({ players, seat }), number: getPositionNumber(columnIndex) },
  });
};

/**
 * Writes the line under the status that says where the opponent played last, beside the outline
 * of their token. Screen readers hear the move from the hidden line before the status instead.
 * @param {object} params
 * @param {object} [params.players] - The players of the game.
 * @param {string} params.seat - The seat of the opponent.
 * @param {number|null} params.columnIndex - The column of their last token, from 0, or `null`.
 * @returns {string} The line, with their nickname or else their color, such as
 *   `Karim a joué en colonne 5.`, empty without a column or for a negative one.
 * @example getOpponentMoveLine({ players: { yellow: null }, seat: 'yellow', columnIndex: 4 })
 *   // 'Jaune a joué en colonne 5.'
 */
export const getOpponentMoveLine = ({ players, seat, columnIndex }) => {
  const isColumn = Number.isInteger(columnIndex) && columnIndex >= 0;
  if (!isColumn) return '';

  return fillText({
    template: OPPONENT_MOVE_LINE_TEXT,
    values: { name: getSeatName({ players, seat }), column: getPositionNumber(columnIndex) },
  });
};

/**
 * Writes the title and the text of the invitation that a guest sees.
 * @param {object} [players] - The players of the game, as `GET /online/{code}` gives them.
 * @returns {{ title: string, detail: string, hostName: string }} The texts, which name the host
 *   when they gave a nickname.
 * @example getJoinTexts({ red: { nickname: 'Issoufi' } }).title
 *   // 'Issoufi t’invite à une partie'
 */
export const getJoinTexts = (players) => {
  const nickname = players?.[SEATS.host]?.nickname;
  const hostName = getSeatName({ players, seat: SEATS.host });
  const hasNickname = typeof nickname === 'string' && nickname !== '';
  if (!hasNickname) {
    return { title: INVITED_TEXT, detail: JOIN_DETAIL_TEXT, hostName };
  }

  const values = { name: nickname };
  return {
    title: fillText({ template: INVITED_BY_TEXT, values }),
    detail: fillText({ template: JOIN_DETAIL_BY_TEXT, values }),
    hostName,
  };
};

/**
 * Writes the title and the text of the dialog shown while the opponent is offline (screen 13).
 * @param {object} params
 * @param {object} [params.players] - The players of the game.
 * @param {string} params.seat - The seat of the opponent.
 * @returns {{ title: string, text: string }} The texts, such as the title `Karim a perdu la
 *   connexion`.
 */
export const getOpponentLeftTexts = ({ players, seat }) => {
  const values = { name: getSeatName({ players, seat }) };
  return {
    title: fillText({ template: OPPONENT_LEFT_TITLE, values }),
    text: fillText({ template: OPPONENT_LEFT_TEXT, values }),
  };
};

/**
 * Builds the link of an online game, which the host sends to the guest.
 * @param {object} params
 * @param {string} params.origin - The origin of the page, such as `https://x.fr`.
 * @param {string} params.code - The code of the game.
 * @returns {string} The link, such as `https://x.fr/p/K7M2QX`.
 */
export const getInviteLink = ({ origin, code }) => `${origin}${PLAY_PATH_PREFIX}${code}`;

/**
 * Writes a link for reading, without its protocol, as the invitation shows it.
 * @param {string} link - The link.
 * @returns {string} The link without `https://` or `http://`.
 * @example getShownLink('https://x.fr/p/K7M2QX') // 'x.fr/p/K7M2QX'
 */
export const getShownLink = (link) => link.replace(LINK_PROTOCOL_PATTERN, '');

/**
 * Writes the name of the tiles of the code, which a screen reader reads at once.
 * @param {string} code - The code of the game.
 * @returns {string} The name, such as `Code de la partie : K7M2QX`.
 */
export const getCodeLabel = (code) => fillText({ template: INVITE_CODE_LABEL, values: { code } });

/**
 * Tells how the round ended for the player of the page.
 * @param {object} params
 * @param {object} [params.game] - The game of the `state` message.
 * @param {string} params.you - The seat of the player.
 * @returns {string|null} `win`, `loss` or `draw` of `ROUND_RESULTS`, or `null` while the
 *   round goes on or for a game the page cannot read.
 * @example getRoundResult({ game: { state: 'won', winner: 'yellow' }, you: 'red' }) // 'loss'
 */
export const getRoundResult = ({ game, you }) => {
  switch (game?.state) {
    case GAME_STATES.won:
      return game.winner === you ? ROUND_RESULTS.win : ROUND_RESULTS.loss;
    case GAME_STATES.draw:
      return ROUND_RESULTS.draw;
    default:
      return null;
  }
};

/**
 * Reads the rounds that a seat won.
 * @param {object} params
 * @param {object} [params.score] - The score of the `state` message, such as
 *   `{ red: 1, yellow: 0 }`.
 * @param {string} params.seat - The seat.
 * @returns {number} Its rounds won, 0 for a score that does not give a count from 0.
 */
const getWins = ({ score, seat }) => {
  const wins = score?.[seat];
  return Number.isInteger(wins) && wins >= 0 ? wins : 0;
};

/**
 * Writes the score pill, the player first, then the opponent, each with their seat for the color
 * of their dot.
 * @param {object} params
 * @param {object} [params.score] - The score of the `state` message.
 * @param {string} params.you - The seat of the player.
 * @param {object} [params.players] - The players of the game.
 * @returns {{ you: { name: string, seat: string }, opponent: { name: string, seat: string },
 *   value: string, label: string }} The names, the score such as `0 : 1`, and the name of the
 *   pill for a screen reader.
 * @example getScoreTexts({ score: { red: 0, yellow: 1 }, you: 'red', players }).label
 *   // 'Score : Issoufi 0, Karim 1'
 */
export const getScoreTexts = ({ score, you, players }) => {
  const opponentSeat = getOpponentSeat(you);
  const yourName = getSeatName({ players, seat: you });
  const opponentName = getSeatName({ players, seat: opponentSeat });
  const values = {
    you: yourName,
    opponent: opponentName,
    yours: getWins({ score, seat: you }),
    theirs: getWins({ score, seat: opponentSeat }),
  };

  return {
    you: { name: yourName, seat: you },
    opponent: { name: opponentName, seat: opponentSeat },
    value: fillText({ template: SCORE_TEXT, values }),
    label: fillText({ template: SCORE_LABEL, values }),
  };
};

/**
 * Tells whether a player quit the game, which the other one won by forfeit.
 * @param {object} [game] - The game of the `state` message.
 * @returns {boolean} `true` for a game won by forfeit.
 */
export const isForfeit = (game) => game?.state === GAME_STATES.won
  && game.endReason === END_REASONS.forfeit;

/**
 * Writes the end of a game that a player quit (screen 17): the line above the status, the status
 * that names who quit, and the line under it. The player whose opponent quit reads that they win
 * by forfeit; the one who quit, from another tab, reads that they quit.
 * @param {object} params
 * @param {object} [params.game] - The game of the `state` message.
 * @param {string} params.you - The seat of the player.
 * @param {object} [params.players] - The players of the game.
 * @returns {{ eyebrow: string, status: string, detail: string } | null} The texts, or `null`
 *   for a game that nobody quit.
 * @example getForfeitTexts({ game, you: 'yellow', players }).status
 *   // 'Issoufi a quitté la partie'
 */
export const getForfeitTexts = ({ game, you, players }) => {
  if (!isForfeit(game)) return null;

  const isWinner = game.winner === you;
  if (isWinner) {
    const quitterName = getSeatName({ players, seat: getOpponentSeat(game.winner) });
    return {
      eyebrow: FORFEIT_EYEBROW_TEXT,
      status: fillText({ template: OPPONENT_QUIT_TEXT, values: { name: quitterName } }),
      detail: FORFEIT_WIN_DETAIL_TEXT,
    };
  }

  const winnerName = getSeatName({ players, seat: game.winner });
  return {
    eyebrow: FORFEIT_EYEBROW_TEXT,
    status: YOU_QUIT_TEXT,
    detail: fillText({ template: FORFEIT_LOSS_DETAIL_TEXT, values: { name: winnerName } }),
  };
};

/**
 * Writes the text of the confirmation of the quit (screen 18), which names the opponent.
 * @param {object} params
 * @param {string} params.you - The seat of the player.
 * @param {object} [params.players] - The players of the game.
 * @returns {string} The text, such as `Karim sera prévenu et gagnera par abandon. …`
 */
export const getQuitDialogText = ({ you, players }) => fillText({
  template: QUIT_DIALOG_TEXT,
  values: { name: getSeatName({ players, seat: getOpponentSeat(you) }) },
});

/**
 * Tells whether the page shows the score: at the end of each round, and through the rounds after
 * the first one, but not once a player quit the game.
 * @param {object} params
 * @param {object} [params.game] - The game of the `state` message.
 * @param {unknown} params.round - The number of the round.
 * @returns {boolean} `true` once the round is over, or from the second round.
 */
export const isScoreShown = ({ game, round }) => {
  if (isForfeit(game)) return false;

  const isLaterRound = Number.isInteger(round) && round > 1;
  return isLaterRound || isGameOver(game);
};

/**
 * Tells whether the player of a seat starts the next round: the colors swap, so the player who
 * plays yellow now plays red then, and red starts.
 * @param {string} seat - The seat in this round.
 * @returns {boolean} `true` for the yellow seat.
 */
const startsNextRound = (seat) => seat === SEATS.guest;

/**
 * Writes the end of a round from the side of the player: the button that offers a rematch, or
 * says that the offer waits for the opponent, and the line that tells who starts the next round.
 * @param {object} params
 * @param {string} params.you - The seat of the player.
 * @param {object} [params.players] - The players of the game.
 * @param {string|null} [params.offeredBy] - The seat that offered a rematch, `null` for none.
 * @returns {{ buttonText: string, isWaiting: boolean, note: string }} The texts, and whether the
 *   player waits for the answer to their offer.
 * @example getRematchTexts({ you: 'red', players, offeredBy: 'red' }).buttonText
 *   // 'En attente de Karim…'
 */
export const getRematchTexts = ({ you, players, offeredBy = null }) => {
  const opponentName = getSeatName({ players, seat: getOpponentSeat(you) });
  const isWaiting = offeredBy !== null && offeredBy === you;
  const note = startsNextRound(you)
    ? REMATCH_NOTE_YOU_START
    : fillText({ template: REMATCH_NOTE_THEY_START, values: { name: opponentName } });

  return {
    buttonText: isWaiting
      ? fillText({ template: WAITING_FOR_REMATCH_TEXT, values: { name: opponentName } })
      : OFFER_REMATCH_TEXT,
    isWaiting,
    note,
  };
};

/**
 * Writes the offer of rematch that the opponent made.
 * @param {object} params
 * @param {string} params.you - The seat of the player.
 * @param {object} [params.players] - The players of the game.
 * @param {string|null} [params.offeredBy] - The seat that offered a rematch, `null` for none.
 * @returns {{ title: string, text: string, seat: string } | null} The title, the text that says
 *   who starts the next round, and the seat of the opponent for the color of their token, or
 *   `null` when the opponent offered nothing.
 * @example getRematchOffer({ you: 'yellow', players, offeredBy: 'red' })
 *   // { title: 'Issoufi propose une revanche', seat: 'red',
 *   //   text: 'Les couleurs s’inversent : tu commences.' }
 */
export const getRematchOffer = ({ you, players, offeredBy = null }) => {
  const opponentSeat = getOpponentSeat(you);
  const isOpponentOffer = opponentSeat !== null && offeredBy === opponentSeat;
  if (!isOpponentOffer) return null;

  const values = { name: getSeatName({ players, seat: opponentSeat }) };
  return {
    title: fillText({ template: REMATCH_OFFER_TITLE, values }),
    text: startsNextRound(you)
      ? REMATCH_OFFER_YOU_START
      : fillText({ template: REMATCH_OFFER_THEY_START, values }),
    seat: opponentSeat,
  };
};

/**
 * Writes the message shown to the player whose offer the opponent turned down.
 * @param {object} params
 * @param {object} [params.players] - The players of the game.
 * @param {string} params.seat - The seat of the opponent.
 * @returns {string} The message, such as `Karim a décliné la revanche.`
 */
export const getRematchDeclinedMessage = ({ players, seat }) => fillText({
  template: REMATCH_DECLINED_MESSAGE,
  values: { name: getSeatName({ players, seat }) },
});
