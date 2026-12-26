/*
 * The constants of the pages of online games: play.html, with its routes, its live socket, its
 * timings, its storage, its structure and its French copy, and code.html, which joins a game by
 * its code. public/constants.js holds those that the local game shares with them, so that the
 * local game loads none of these.
 */
import { GAME_NOT_FOUND_CODE, PLAYER_CARD_CLASS_NAMES } from './constants.js';

/** The route of the online games of the API, which `public/api/v1/openapi.yaml` describes. */
export const ONLINE_ROUTE = '/online';

/** The end of the route of the live socket of an online game, after the route of the game. */
export const LIVE_ROUTE_SUFFIX = '/live';

/** The end of the route that gives the guest the yellow seat, after the route of the game. */
export const JOIN_ROUTE_SUFFIX = '/join';

/** The page that creates an online game, then invites the opponent to it. */
export const NEW_ONLINE_GAME_PATH = '/online/new';

/** The start of the path of the page of an online game, which the code of the game ends. */
export const PLAY_PATH_PREFIX = '/p/';

/** The home page, where « Annuler », and « Quitter » once the round is over, lead. */
export const HOME_PATH = '/';

/**
 * The characters of a code of an online game: the alphabet of `worker/onlineConstants.js`, which
 * leaves out `0`, `O`, `1`, `I` and `L`, since they read alike.
 */
export const ONLINE_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/** The number of characters of a code of an online game. */
export const ONLINE_CODE_LENGTH = 6;

/** A code of an online game once upper-cased. */
export const ONLINE_CODE_PATTERN = new RegExp(`^[${ONLINE_CODE_ALPHABET}]{${ONLINE_CODE_LENGTH}}$`);

/** The code at the end of a link to an online game, such as `https://…/p/K7M2QX`. */
export const LINK_CODE_PATTERN = /\/p\/([A-Za-z0-9]+)/;

/** The seats of an online game: the host plays red, the guest yellow. */
export const SEATS = {
  host: 'red',
  guest: 'yellow',
};

/** The types of the messages of the live socket, which `docs/online-protocol.md` describes. */
export const LIVE_MESSAGE_TYPES = {
  hello: 'hello',
  aim: 'aim',
  play: 'play',
  state: 'state',
  error: 'error',
  rematch: 'rematch',
  quit: 'quit',
};

/** What the page asks of the rematch, in a `rematch` message. */
export const REMATCH_ACTIONS = {
  offer: 'offer',
  accept: 'accept',
  decline: 'decline',
  cancel: 'cancel',
};

/** How the rematch changed, in a `rematch` message of the server. */
export const REMATCH_STATUSES = {
  offered: 'offered',
  declined: 'declined',
  cancelled: 'cancelled',
};

/** The results of a round from the side of the player, which the `data-result` attribute names. */
export const ROUND_RESULTS = {
  win: 'win',
  loss: 'loss',
  draw: 'draw',
};

/** The attribute of the body that names the result of the round, once it is over. */
export const ROUND_RESULT_ATTRIBUTE = 'data-result';

/** Why a round ended, in the `endReason` of the game of a `state` message. */
export const END_REASONS = {
  alignment: 'alignment',
  draw: 'draw',
  forfeit: 'forfeit',
};

/** The attribute of the body that names why the round ended, once it is over. */
export const END_REASON_ATTRIBUTE = 'data-end-reason';

/** The ping of the live socket, written exactly so: the server answers it without waking up. */
export const LIVE_PING = '{"type":"ping"}';

/** How often the page pings the live socket, so that no network box closes it while idle. */
export const LIVE_PING_INTERVAL_MS = 20000;

/** The waits before each new try to open the live socket once it closed: the last one repeats. */
export const LIVE_RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000];

/**
 * The close codes after which the live socket does not open again: the key of the seat is
 * wrong, or the game was deleted.
 */
export const LIVE_FINAL_CLOSE_CODES = {
  seatKeyInvalid: 4001,
  gameNotFound: 4004,
};

/** The close code of the live socket when the page closes it itself. */
export const NORMAL_CLOSE_CODE = 1000;

/** The `readyState` of a WebSocket that can send messages. */
export const SOCKET_OPEN_STATE = 1;

/** The states of the live connection that the page shows. */
export const LIVE_STATUSES = {
  connecting: 'connecting',
  live: 'live',
  reconnecting: 'reconnecting',
  closed: 'closed',
};

/** The shortest time between two aims that the page sends to the opponent. */
export const AIM_SEND_INTERVAL_MS = 100;

/**
 * How long the opponent stays offline before a dialog says so: longer than the first two tries
 * of their page to open its socket again (1 then 2 seconds), so a short drop shows nothing.
 */
export const OPPONENT_LEFT_DIALOG_DELAY_MS = 4000;

/** How long a button that copied the link says so. */
export const COPY_CONFIRMATION_MS = 2000;

/**
 * The keys of `localStorage`: the seat that this device holds in each game, its nickname, and the
 * mark by which `nickname-field.js` tells that the player erased everything.
 */
export const STORAGE_KEYS = {
  seatPrefix: 'connect-four:seat:',
  nickname: 'connect-four:nickname',
  erasingMark: 'connect-four:erasing-mark',
};

/** The longest nickname that the server takes, in characters. */
export const NICKNAME_MAX_LENGTH = 20;

/**
 * The short nickname of the mockups: on a phone held upright, the buttons that it leaves in the
 * first screen stay there with a longer one.
 */
export const SHORT_NICKNAME = 'Karim';

/**
 * The fewest characters that may take more room than the short nickname: `WWW` is wider than it in
 * the fonts of the site, and `WW` is not.
 */
export const LONG_NICKNAME_MIN_LENGTH = 3;

/**
 * The phones held upright, where the buttons of the end of a round are under the board. On a wider
 * screen they are above it or beside it, as on a phone held sideways, and the page scrolls.
 */
export const UPRIGHT_PHONES_QUERY = '(max-width: 599px) and (orientation: portrait)';

/** The custom property of the height that the board gives up to the texts around it. */
export const BOARD_GIVEN_HEIGHT_PROPERTY = '--board-given-height';

/** The class of the hidden copy of the game that the page measures. */
export const BOARD_ROOM_PROBE_CLASS_NAME = 'board-room-probe';

/** The characters that the server takes out of a nickname: tabs, line breaks and the like. */
export const NICKNAME_CONTROL_CHARACTERS = /\p{Cc}/gu;

/** The name of the `DOMException` of a share sheet that the player closed. */
export const ABORT_ERROR_NAME = 'AbortError';

/** The views of the page of an online game, which the `data-view` attribute of the body names. */
export const ONLINE_VIEWS = {
  loading: 'loading',
  join: 'join',
  invite: 'invite',
  game: 'game',
  unavailable: 'unavailable',
};

/** The attribute of the body that names the view of the page of an online game. */
export const ONLINE_VIEW_ATTRIBUTE = 'data-view';

/** The selectors of the elements of the page of an online game, besides those of the board. */
export const ONLINE_SELECTORS = {
  onlineMode: '#online-mode',
  views: '[data-view-name]',
  loadingText: '#loading-text',
  joinForm: '#join-form',
  joinTitle: '#join-title',
  joinDetail: '#join-detail',
  joinHostName: '#join-host-name',
  joinHostPresence: '#join-host-presence',
  nicknameInput: '#nickname',
  joinButton: '#join-button',
  unavailableTitle: '#unavailable-title',
  inviteLink: '#invite-link',
  copyLinkButton: '#copy-link',
  copyLinkLabel: '#copy-link .button-label',
  shareButton: '#share-link',
  inviteCode: '#invite-code',
  inviteHostName: '#invite-host-name',
  inviteHostPresence: '#invite-host-presence',
  cancelLink: '#cancel-invite',
  leaveButton: '#leave-game',
  openQuitButtons: '[data-open-quit]',
  quitDialog: '#quit-dialog',
  quitDialogText: '#quit-dialog-text',
  stayButton: '#stay-in-game',
  confirmQuitLink: '#confirm-quit',
  connectionPill: '#connection-pill',
  connectionChip: '#connection-chip',
  connectionText: '.connection-text',
  connectionStatus: '#connection-status',
  copyStatus: '#copy-status',
  opponentAim: '#opponent-aim',
  opponentMove: '#opponent-move',
  opponentDialog: '#opponent-dialog',
  opponentDialogTitle: '#opponent-dialog-title',
  opponentDialogText: '#opponent-dialog-text',
  resendLinkButton: '#resend-link',
  resendLinkLabel: '#resend-link .button-label',
  game: '#game',
  statusArea: '#game .game-status',
  scorePill: '#score-pill',
  scoreYou: '#score-you',
  scoreYouName: '#score-you .score-name',
  scoreOpponent: '#score-opponent',
  scoreOpponentName: '#score-opponent .score-name',
  scoreValue: '#score-value',
  rematchArea: '#rematch-area',
  endActions: '#end-actions',
  roundEndButtons: '.end-buttons > *, .rematch-offer-actions > *',
  rematchButton: '#rematch-button',
  newOnlineGameLink: '#new-online-game',
  forfeitIcon: '#forfeit-icon',
  rematchButtonLabel: '#rematch-button .button-label',
  cancelRematchButton: '#cancel-rematch',
  rematchNote: '#rematch-note',
  rematchOffer: '#rematch-offer',
  rematchOfferToken: '#rematch-offer-token',
  rematchOfferTitle: '#rematch-offer-title',
  rematchOfferText: '#rematch-offer-text',
  acceptRematchButton: '#accept-rematch',
  declineRematchButton: '#decline-rematch',
  rematchStatus: '#rematch-status',
  focusableColumn: '#control-panel [tabindex="0"]',
};

/**
 * The titles that take the focus when their view replaces another one, by view. Each one has
 * `tabindex="-1"` in the page.
 */
export const ONLINE_VIEW_TITLES = {
  [ONLINE_VIEWS.join]: ONLINE_SELECTORS.joinTitle,
  [ONLINE_VIEWS.unavailable]: ONLINE_SELECTORS.unavailableTitle,
};

/** The message regions of the views of the online page, besides the game, which has its own. */
export const ONLINE_MESSAGE_SLOTS = {
  loading: { status: '#loading-message', alert: '#loading-alert' },
  join: { status: '#join-message', alert: '#join-alert' },
  invite: { status: '#invite-message', alert: '#invite-alert' },
};

/** The error codes of the online API after which the game cannot be joined. */
export const ONLINE_ERROR_CODES = {
  gameNotFound: GAME_NOT_FOUND_CODE,
  gameFull: 'game_full',
};

/** The class names of the online page that the script sets. */
export const ONLINE_CLASS_NAMES = {
  offline: PLAYER_CARD_CLASS_NAMES.offline,
  warning: 'is-warning',
  codeTile: 'code-tile',
};

/** The text of the page while it creates an online game. */
export const CREATING_GAME_TEXT = 'Création de la partie…';

/** The text of the page while it opens the live socket. */
export const CONNECTING_TEXT = 'Connexion à la partie…';

/** The connection pill of the header while the live socket is open. */
export const LIVE_PILL_TEXT = 'En direct';

/** The connection chip under the board while the live socket is open. */
export const LIVE_WITH_TEXT = 'Connecté en direct avec {name}';

/** The connection pill and chip while the page opens the live socket again. */
export const RECONNECTING_TEXT = 'Reconnexion…';

/** The line of the host on their invitation, while the live socket is open. */
export const HOST_LIVE_TEXT = 'Toi · en ligne';

/** The line of the host on their invitation, while the page opens the live socket again. */
export const HOST_RECONNECTING_TEXT = 'Toi · reconnexion…';

/** The connection pill of the header while the opponent is offline. */
export const OPPONENT_OFFLINE_PILL_TEXT = '{name} hors ligne';

/** The connection chip under the board while the opponent is offline. */
export const OPPONENT_OFFLINE_CHIP_TEXT = '{name} est hors ligne';

/** The status of an online game whose next move is the player's. */
export const YOUR_TURN_TEXT = 'À toi de jouer';

/** The status of an online game whose next move is the opponent's. */
export const OPPONENT_THINKING_TEXT = '{name} réfléchit';

/**
 * A move of the player, which screen readers hear before the status: `{column}` and `{row}` are
 * the numbers of the cell, from 1 for the left column and the top row.
 */
export const YOUR_MOVE_TEXT = 'Tu as joué en colonne {column}, ligne {row}.';

/** A move of the opponent, as `YOUR_MOVE_TEXT`: `{name}` is their nickname. */
export const PLAYER_MOVE_TEXT = '{name} a joué en colonne {column}, ligne {row}.';

/** The status of an online game whose next move is the opponent's, while they are offline. */
export const WAITING_FOR_PLAYER_TEXT = 'En attente de {name}…';

/** The status of an online game that the player won. */
export const YOU_WON_TEXT = 'Tu as gagné';

/** The status of an online game that the opponent won. */
export const PLAYER_WON_TEXT = '{name} a gagné';

/** The pill under the status while the opponent aims at a column. */
export const OPPONENT_AIM_TEXT = '{name} vise la colonne {number}';

/**
 * The line under the status, on the turn of the player, that says where the opponent played last:
 * `{name}` is their nickname, `{column}` the number of the column, from 1.
 */
export const OPPONENT_MOVE_LINE_TEXT = '{name} a joué en colonne {column}.';

/** Whether a player has a live socket open, as their card says. */
export const PRESENCE_TEXTS = {
  online: 'En ligne',
  offline: 'Hors ligne',
};

/** The pill of the card of the opponent when they play next. */
export const THEIR_TURN_PILL_TEXT = 'Son tour';

/** The parts of the name of a player card of an online game, which a screen reader reads. */
export const ONLINE_CARD_LABEL_PARTS = {
  you: 'toi',
  yourTurn: 'à ton tour',
  theirTurn: 'à son tour',
  winner: 'victoire',
  online: 'en ligne',
  offline: 'hors ligne',
};

/** What joins the parts of the name of a player card. */
export const LABEL_PART_SEPARATOR = ', ';

/** The name of the tiles of the code, which a screen reader reads at once. */
export const INVITE_CODE_LABEL = 'Code de la partie\u00a0: {code}';

/** The label of « Copier le lien » once it copied the link. */
export const LINK_COPIED_TEXT = 'Lien copié';

/** The message shown when the browser refuses to copy the link. */
export const COPY_FAILED_MESSAGE = 'Copie impossible\u00a0: sélectionne le lien pour le copier.';

/** The title and the text that « Partager » gives the share sheet, with the link. */
export const SHARE_TEXTS = {
  title: 'Puissance 4',
  text: 'Viens jouer à Puissance 4 avec moi.',
};

/** The title of the invitation, by the nickname of the host. */
export const INVITED_BY_TEXT = '{name} t’invite à une partie';

/** The title of the invitation of a host without a nickname. */
export const INVITED_TEXT = 'On t’invite à une partie';

/** The text of the invitation, by the nickname of the host. */
export const JOIN_DETAIL_BY_TEXT = 'Tu joueras les jaunes. {name} commence avec les rouges.';

/** The text of the invitation of a host without a nickname. */
export const JOIN_DETAIL_TEXT = 'Tu joueras les jaunes. Ton adversaire commence avec les rouges.';

/** The title of the dialog shown while the opponent is offline. */
export const OPPONENT_LEFT_TITLE = '{name} a perdu la connexion';

/**
 * The text of the dialog shown while the opponent is offline (screen 13): « vous » speaks to the
 * two players together, as the copy guide allows.
 */
export const OPPONENT_LEFT_TEXT = 'La partie est sauvegardée. {name} peut revenir avec le même lien, et vous reprendrez là où vous en étiez.';

/** The message shown when a move cannot reach the server while the page reconnects. */
export const MOVE_NOT_SENT_MESSAGE = 'Connexion perdue\u00a0: rejoue ce coup une fois reconnecté.';

/** The message shown when a step of the rematch cannot reach the server while it reconnects. */
export const REMATCH_NOT_SENT_MESSAGE = 'Connexion perdue\u00a0: réessaie une fois reconnecté.';

/** The message shown when the quit cannot reach the server while the page reconnects. */
export const QUIT_NOT_SENT_MESSAGE = 'Connexion perdue\u00a0: réessaie de quitter une fois reconnecté.';

/** The text of the confirmation of the quit, by the name of the opponent. */
export const QUIT_DIALOG_TEXT = '{name} gagnera la partie par abandon. Elle ne pourra pas reprendre.';

/** The line above the status of a game that a player quit, without the count of its moves. */
export const FORFEIT_EYEBROW_TEXT = 'Partie terminée';

/** The status of the player whose opponent quit the game. */
export const OPPONENT_QUIT_TEXT = '{name} a quitté la partie';

/** The line under it, for the player who wins by forfeit. */
export const FORFEIT_WIN_DETAIL_TEXT = 'Tu gagnes par abandon. La victoire compte dans ton score.';

/** The status of a game that the player quit, which another tab of their seat may show. */
export const YOU_QUIT_TEXT = 'Tu as quitté la partie';

/** The line under it, by the name of the opponent. */
export const FORFEIT_LOSS_DETAIL_TEXT = '{name} gagne par abandon.';

/** The score pill, which names the player first: their rounds won, then those of the opponent. */
export const SCORE_TEXT = '{yours}\u00a0: {theirs}';

/** The name of the score pill, which a screen reader reads at once. */
export const SCORE_LABEL = 'Score\u00a0: {you} {yours}, {opponent} {theirs}';

/** The button that offers a rematch, once the round is over. */
export const OFFER_REMATCH_TEXT = 'Proposer une revanche';

/** The same button while the offer waits for the opponent. */
export const WAITING_FOR_REMATCH_TEXT = 'En attente de {name}…';

/** The line under the buttons of the end of a round, when the opponent starts the next one. */
export const REMATCH_NOTE_THEY_START = 'Les couleurs s’inverseront\u00a0: {name} commencera avec les rouges.';

/** The same line when the player starts the next round. */
export const REMATCH_NOTE_YOU_START = 'Les couleurs s’inverseront\u00a0: tu commenceras avec les rouges.';

/** The title of the offer of rematch of the opponent. */
export const REMATCH_OFFER_TITLE = '{name} propose une revanche';

/** The text of the offer, when the player starts the next round. */
export const REMATCH_OFFER_YOU_START = 'Les couleurs s’inversent\u00a0: tu commences.';

/** The text of the offer, when the opponent starts the next round. */
export const REMATCH_OFFER_THEY_START = 'Les couleurs s’inversent\u00a0: {name} commence.';

/** The message shown to the player whose offer of rematch the opponent turned down. */
export const REMATCH_DECLINED_MESSAGE = '{name} a décliné la revanche.';

/** The elements of the page that joins an online game by its code (screen 19). */
export const CODE_PAGE_SELECTORS = {
  form: '#code-form',
  input: '#code-input',
  tile: '.code-tile',
  pasteButton: '#paste-code',
  submitButton: '#join-code',
  message: '#code-message',
};

/** The classes of a tile of the code: a typed character, and the tile that the next one fills. */
export const CODE_TILE_CLASS_NAMES = {
  filled: 'is-filled',
  current: 'is-current',
  caret: 'has-caret',
};

/** The message shown when the browser does not let the page read the clipboard. */
export const PASTE_FAILED_MESSAGE = 'Impossible de lire le presse-papiers\u00a0: colle le code dans le champ.';

/** The message shown when the clipboard holds no character of a code. */
export const NO_CODE_IN_CLIPBOARD_MESSAGE = 'Le presse-papiers ne contient aucun code.';
