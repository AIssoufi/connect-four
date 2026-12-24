const { PLAYER_IDS } = require('../app/constants');

/**
 * The characters of the code of an online game: digits and capital letters, without `0`, `O`,
 * `1`, `I` and `L`, which read alike.
 */
const ONLINE_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/** Number of characters of the code of an online game: 31^6 codes, about 887 million. */
const ONLINE_CODE_LENGTH = 6;

/** The code of an online game, in capital letters. */
const ONLINE_CODE_PATTERN = new RegExp(`^[${ONLINE_CODE_ALPHABET}]{${ONLINE_CODE_LENGTH}}$`);

/** Codes that the Worker draws for a new online game before it gives up, a taken one aside. */
const ONLINE_CODE_DRAWS = 5;

/** Number of values of a random byte. */
const BYTE_VALUES = 256;

/**
 * The random bytes below this limit pick a character of the code with the same chance each: the
 * others are drawn again, since `BYTE_VALUES` is not a multiple of the size of the alphabet.
 */
const UNBIASED_BYTE_LIMIT = BYTE_VALUES - (BYTE_VALUES % ONLINE_CODE_ALPHABET.length);

/** Number of random bytes of a seat key, given to its player in base64url. */
const SEAT_KEY_BYTES = 32;

/** The hash of the seat keys that an online game keeps, in place of the keys. */
const SEAT_KEY_HASH_ALGORITHM = 'SHA-256';

/** Most characters of a nickname, once trimmed. */
const NICKNAME_MAX_LENGTH = 20;

/** The characters taken out of a nickname: the control characters, such as a line feed. */
const NICKNAME_CONTROL_CHARACTERS = /\p{Cc}/gu;

/** The seat of the player who creates an online game: red, who plays first. */
const HOST_SEAT = PLAYER_IDS.RED;

/** The seat of the player who joins an online game. */
const GUEST_SEAT = PLAYER_IDS.YELLOW;

/** Storage key of an online game: its code, its seats and its moves. */
const ONLINE_GAME_STORAGE_KEY = 'onlineGame';

/** Number of the first round of an online game. Each rematch adds a round on the same code. */
const FIRST_ROUND = 1;

/** The rounds that each seat won, before the first round ends. */
const NO_WINS = Object.freeze({ [PLAYER_IDS.RED]: 0, [PLAYER_IDS.YELLOW]: 0 });

/** What a seat asks of the rematch, in a `rematch` message of the client. */
const REMATCH_ACTIONS = Object.freeze({
  /** The seat offers to play another round, once the round is over. */
  OFFER: 'offer',
  /** The seat takes the offer of the other seat: the next round starts. */
  ACCEPT: 'accept',
  /** The seat turns the offer of the other seat down. */
  DECLINE: 'decline',
  /** The seat takes its own offer back. */
  CANCEL: 'cancel',
});

/**
 * How a rematch message changed the game. The server sends the first three in a `rematch`
 * message; a new round goes out as its `state`.
 */
const REMATCH_STATUSES = Object.freeze({
  /** A seat offered a rematch. */
  OFFERED: 'offered',
  /** A seat turned down the offer of the other seat. */
  DECLINED: 'declined',
  /** A seat took its offer back. */
  CANCELLED: 'cancelled',
  /** Both seats agreed: the next round started, colors swapped. */
  STARTED: 'started',
});

/** Why a round ended, sent as `endReason` in the live state. */
const END_REASONS = Object.freeze({
  /** A player aligned four tokens. */
  ALIGNMENT: 'alignment',
  /** The board is full. */
  DRAW: 'draw',
  /** A player quit the game, which the other one won. */
  FORFEIT: 'forfeit',
});

/** Types of the live messages, in both directions. See `docs/online-protocol.md`. */
const LIVE_MESSAGE_TYPES = Object.freeze({
  /** From the client, first: its seat key. */
  HELLO: 'hello',
  /** From the client, the column that its player aims at; from the server, the opponent's. */
  AIM: 'aim',
  /** From the client: a move. */
  PLAY: 'play',
  /** From the client, a step of the rematch; from the server, how the rematch changed. */
  REMATCH: 'rematch',
  /**
   * From the client: its player quits the game, which the other seat wins by forfeit, or which is
   * deleted when no guest joined yet.
   */
  QUIT: 'quit',
  /** From the server: the game, the players and their presence. */
  STATE: 'state',
  /** From the server: why a message is refused. */
  ERROR: 'error',
});

/**
 * The text that a client sends to keep its socket open, and the text that the runtime answers
 * without waking the object up. Only this exact text gets the answer.
 */
const LIVE_PING = '{"type":"ping"}';

/** The answer to `LIVE_PING`. */
const LIVE_PONG = '{"type":"pong"}';

/** Codes of the live `error` messages that the HTTP API does not have. */
const LIVE_ERROR_CODES = Object.freeze({
  /** The message is not a JSON object with a known `type`, or not one expected now. */
  INVALID_MESSAGE: 'invalid_message',
  /** The guest has not joined yet: the game takes no move before. */
  WAITING_FOR_OPPONENT: 'waiting_for_opponent',
  /** A rematch is offered while the round goes on. */
  ROUND_NOT_OVER: 'round_not_over',
  /** A seat accepts, declines or cancels an offer of rematch that is not there. */
  NO_REMATCH_OFFER: 'no_rematch_offer',
});

/** How the server closes a live socket, with a code of the range that apps may use. */
const LIVE_CLOSES = Object.freeze({
  /** The first message is not a `hello`. */
  HELLO_REQUIRED: Object.freeze({ code: 4001, reason: 'hello_required' }),
  /** The `hello` gives no seat key of this game. */
  SEAT_KEY_INVALID: Object.freeze({ code: 4001, reason: 'seat_key_invalid' }),
  /** The player of the seat quit the game: its key no longer opens it. */
  SEAT_QUIT: Object.freeze({ code: 4001, reason: 'seat_quit' }),
  /** The game was deleted, 7 days after its last change or when its host cancelled it. */
  GAME_DELETED: Object.freeze({ code: 4004, reason: 'game_not_found' }),
});

/** The path of the live socket of an online game, with its code. */
const LIVE_PATH_PATTERN = /^\/online\/([^/]+)\/live$/;

module.exports = {
  ONLINE_CODE_ALPHABET,
  ONLINE_CODE_LENGTH,
  ONLINE_CODE_PATTERN,
  ONLINE_CODE_DRAWS,
  UNBIASED_BYTE_LIMIT,
  SEAT_KEY_BYTES,
  SEAT_KEY_HASH_ALGORITHM,
  NICKNAME_MAX_LENGTH,
  NICKNAME_CONTROL_CHARACTERS,
  HOST_SEAT,
  GUEST_SEAT,
  ONLINE_GAME_STORAGE_KEY,
  FIRST_ROUND,
  NO_WINS,
  REMATCH_ACTIONS,
  REMATCH_STATUSES,
  END_REASONS,
  LIVE_MESSAGE_TYPES,
  LIVE_PING,
  LIVE_PONG,
  LIVE_ERROR_CODES,
  LIVE_CLOSES,
  LIVE_PATH_PATTERN,
};
