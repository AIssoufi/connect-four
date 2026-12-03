import {
  DRAW_TEXT, GAME_STATES, SHORT_TOKENS_LEFT_TEXTS, TURN_PILL_TEXT, WINNER_PILL_TEXT,
} from './constants.js';
import {
  CONNECTING_TEXT, INVITE_CODE_LABEL, INVITED_BY_TEXT, INVITED_TEXT, JOIN_DETAIL_BY_TEXT,
  JOIN_DETAIL_TEXT, LABEL_PART_SEPARATOR, LIVE_PILL_TEXT, LIVE_STATUSES, LIVE_WITH_TEXT,
  ONLINE_CARD_LABEL_PARTS, OPPONENT_AIM_TEXT, OPPONENT_LEFT_TITLE, OPPONENT_OFFLINE_CHIP_TEXT,
  OPPONENT_OFFLINE_PILL_TEXT, OPPONENT_THINKING_TEXT, PLAY_PATH_PREFIX, PLAYER_WON_TEXT,
  PRESENCE_TEXTS, RECONNECTING_TEXT, SEATS, THEIR_TURN_PILL_TEXT, TOUCH_AIM_HINT,
  WAITING_FOR_PLAYER_TEXT, YOU_WON_TEXT, YOUR_TOKENS_TEXT, YOUR_TURN_TEXT,
} from './online-constants.js';
import { capitalize, fillText } from './texts.js';
import {
  getNextPlayer, getPlayerColorName, getPluralText, getPositionNumber,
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
 * Picks the pill of a player card of an online game.
 * @param {object} params
 * @param {boolean} params.isYou - Whether the card is the one of the player.
 * @param {boolean} params.isTurn - Whether its player plays next.
 * @param {boolean} params.isWinner - Whether its player won.
 * @returns {string} « Gagnant », « À toi », « Son tour », or an empty text.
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
 * Writes the texts of the card of a player of an online game, named by their nickname.
 * @param {object} params
 * @param {string} params.seat - The seat of the card.
 * @param {string} params.you - The seat of the player of the page.
 * @param {object} [params.players] - The players of the game.
 * @param {number} params.tokensLeft - The tokens that the player of the card has left.
 * @param {boolean} [params.isTurn] - Whether the player of the card plays next.
 * @param {boolean} [params.isWinner] - Whether the player of the card won.
 * @returns {{ name: string, label: string, pill: string, tokens: string, chipLine: string,
 *   presence: string, isYou: boolean, isOnline: boolean }} The texts of the card: the chip of a
 *   narrow screen shows the pill, else the presence. Every text is empty for a value that is no
 *   seat.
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
  const shortTokens = fillText({
    template: getPluralText({ texts: SHORT_TOKENS_LEFT_TEXTS, count: tokensLeft }),
    values: { count: tokensLeft },
  });
  const presencePart = isOnline ? ONLINE_CARD_LABEL_PARTS.online : ONLINE_CARD_LABEL_PARTS.offline;
  const tokens = isYou
    ? fillText({ template: YOUR_TOKENS_TEXT, values: { tokens: shortTokens } })
    : shortTokens;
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
    chipLine: pill || presence,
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
      pill: OPPONENT_OFFLINE_PILL_TEXT,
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
 * Writes the hint shown once a tap aimed at a column, which a second tap plays.
 * @param {number} columnIndex - The index of the column, from 0.
 * @returns {string} The hint, with the column numbered from 1.
 * @example getTouchAimHint(2) // 'Touche encore la colonne 3 pour lâcher ton jeton.'
 */
export const getTouchAimHint = (columnIndex) => fillText({
  template: TOUCH_AIM_HINT,
  values: { number: getPositionNumber(columnIndex) },
});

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
 * Writes the title of the dialog shown while the opponent is offline.
 * @param {object} params
 * @param {object} [params.players] - The players of the game.
 * @param {string} params.seat - The seat of the opponent.
 * @returns {string} The title, such as `Karim s’est déconnecté`.
 */
export const getOpponentLeftTitle = ({ players, seat }) => fillText({
  template: OPPONENT_LEFT_TITLE,
  values: { name: getSeatName({ players, seat }) },
});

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
