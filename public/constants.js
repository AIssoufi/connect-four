/** The name of each player's color, as the page writes it. */
export const PLAYER_COLOR_NAMES = {
  red: 'rouge',
  yellow: 'jaune',
};

/** The states of a game, as the API reports them: the `GAME_STATES` of `app/constants.js`. */
export const GAME_STATES = {
  playing: 'playing',
  won: 'won',
  draw: 'draw',
};

/** The value of a board cell that holds no token: the `EMPTY_CELL` of `app/constants.js`. */
export const EMPTY_CELL = 0;

/** What stands for a row or column number that is missing or invalid. */
export const UNKNOWN_POSITION_NUMBER = '?';

/** The `tabindex` of a column button: the Tab key reaches only the focused column. */
export const TAB_INDEX = {
  reachable: 0,
  skipped: -1,
};

/** The keys that move the focus between the column buttons, as `KeyboardEvent.key` names them. */
export const COLUMN_NAVIGATION_KEYS = {
  previous: 'ArrowLeft',
  next: 'ArrowRight',
  first: 'Home',
  last: 'End',
};

/**
 * The controls that keep the arrow keys, Home and End for themselves, to move a caret, a
 * selection or a value: a key pressed in one of them never moves the focus to the columns.
 */
export const ARROW_KEY_CONTROLS_SELECTOR = [
  'input',
  'textarea',
  'select',
  '[contenteditable]:not([contenteditable="false"])',
  ...['combobox', 'grid', 'listbox', 'menu', 'menubar', 'radiogroup', 'slider', 'spinbutton',
    'tablist', 'textbox', 'tree', 'treegrid'].map((role) => `[role="${role}"]`),
].join(', ');

/** The selector of a dialog that is open, which takes the keys of the page while it shows. */
export const OPEN_DIALOG_SELECTOR = 'dialog[open]';

/** The selectors of the elements of the page that the script updates or listens to. */
export const SELECTORS = {
  playArea: '#play-area',
  board: '#board',
  controlPanel: '#control-panel',
  moveNumber: '#move-number',
  lastMove: '#last-move',
  lastMoveLine: '#last-move-line',
  statusTokens: '#status-tokens',
  status: '#game-status',
  detail: '#game-detail',
  message: '#game-message',
  alert: '#game-alert',
  newGameButton: '#new-game',
  replayButton: '#replay',
  touchHint: '#touch-hint',
  columnPicker: '[data-column]',
  columnButton: '#control-panel [data-column]',
  playerCard: '[data-player]',
  playerName: '.player-name',
  playerTokens: '.player-tokens',
  playerChipLine: '.player-chip-line',
  playerPill: '.player-pill-text',
  playerPresence: '.player-presence',
  tokensBarFill: '.tokens-bar-fill',
  cellToken: '.token',
  cellLabel: '.visually-hidden',
  bannerText: '.banner-text',
  bannerAction: '[data-action]',
};

/** The attribute of the main element that gives the state of the game to the stylesheet. */
export const GAME_STATE_ATTRIBUTE = 'data-state';

/** The route of the API that starts a game, and the prefix of the routes of each game. */
export const GAME_ROUTE = '/game';

/**
 * What the address of a page says after its `#` about the game to show again: its id, and the
 * color of the player against the computer.
 */
export const GAME_ADDRESS_PARAMS = { gameId: 'game', you: 'you' };

/** The ids that the page accepts from its address, which anybody can write by hand. */
export const GAME_ID_PATTERN = /^[\w-]+$/;

/**
 * The buttons of the mouse that open a link, as `MouseEvent.button` names them: the main one, and
 * the middle one, in a new tab.
 */
export const LINK_OPENING_BUTTONS = [0, 1];

/**
 * How the browser says that it opened a page: `new` by a link or its address, `return` by the
 * Back or the Forward button.
 */
export const VISIT_TYPES = { new: 'navigate', return: 'back_forward' };

/**
 * How long the page waits for the answer of a request, in milliseconds, before it takes the
 * server as unreachable. The API answers in well under a second; a phone that lost its signal
 * may never answer at all.
 */
export const REQUEST_TIMEOUT_MS = 8000;

/**
 * The codes of a refused move that show the page behind the server: the page offered the move,
 * so the game changed on the server, as when the answer of the move before was lost, up to its
 * end. The page then reads the game again.
 */
export const STALE_REFUSAL_CODES = ['not_your_turn', 'column_full', 'game_over', 'no_token_left'];

/**
 * The first HTTP status of a server error. The server may have saved a move before it failed,
 * so the page reads the game again after such an answer to a move.
 */
export const FIRST_SERVER_ERROR_STATUS = 500;

/** The class name of a row of the board. */
export const ROW_CLASS_NAME = 'row';

/** The class names of a cell of the board, before the class of its token. */
export const CELL_CLASS_NAME = 'cell';

/** The class name of the token drawn in a cell of the board, hidden while the cell is empty. */
export const TOKEN_CLASS_NAME = 'token';

/** The class name of the button of a column of the control panel, which drops a token. */
export const COLUMN_PICKER_CLASS_NAME = 'column-button';

/** The class name of the placeholder token drawn in the button of a column. */
export const PICKER_TOKEN_CLASS_NAME = 'token';

/** The class name of a cell of the board whose token belongs to the line that won. */
export const WINNING_CELL_CLASS_NAME = 'winning-cell';

/** The class name of a text that screen readers read and that the page does not show. */
export const VISUALLY_HIDDEN_CLASS_NAME = 'visually-hidden';

/** The prefix of the class of the play area that gives the color of the player to play. */
export const CURRENT_PLAYER_CLASS_PREFIX = 'current-player-is-';

/**
 * The class names that show where the next token goes: the button of the column aimed at, the
 * board while a column is aimed at, the board while the mouse or the pen aims at a column that the
 * page can play, whose cursor is then a pointer (P1), and the cell where the token would land.
 */
export const AIM_CLASS_NAMES = {
  picker: 'is-aimed',
  board: 'has-aim',
  pointerBoard: 'is-pointer-aim',
  landingCell: 'is-landing',
};

/** The class name of the cell whose token falls from the column strip. */
export const DROPPING_CELL_CLASS_NAME = 'is-dropping';

/**
 * The class name of the cell of the token played last, which a dashed outline marks until the
 * next move: by either player in a local game (J3), by the computer or by the online opponent.
 */
export const LAST_MOVE_CELL_CLASS_NAME = 'is-last-move';

/**
 * The class names of a player card: the player to play, the winner, an online player away, the
 * computer, whose token wears a chip badge, and the online opponent, whose chip shows their
 * presence.
 */
export const PLAYER_CARD_CLASS_NAMES = {
  turn: 'is-turn',
  winner: 'is-winner',
  offline: 'is-offline',
  computer: 'is-computer',
  opponent: 'is-opponent',
};

/**
 * The custom properties that the script sets for the stylesheet: the column aimed at, the rows
 * that a dropped token falls, the place of a winning token in its line, and the share of tokens
 * that a player has left.
 */
export const STYLE_PROPERTIES = {
  aimColumn: '--aim-column',
  dropRows: '--drop-rows',
  winIndex: '--win-index',
  tokensLeftRatio: '--tokens-left-ratio',
};

/** The text that says whose turn it is: `{color}` is the name of the player's color. */
export const TURN_TEXT = 'Au tour de {color}';

/**
 * The move that put the last token on the board, which screen readers hear before the status:
 * `{color}` is the name of the player's color, capitalized, `{column}` and `{row}` the numbers of
 * the cell, from 1 for the left column and the top row.
 */
export const MOVE_TEXT = '{color} a joué en colonne {column}, ligne {row}.';

/**
 * The line under the status of a local game that says where the last token went (J3, screen 01):
 * `{color}` is the capitalized name of the player's color, `{column}` the number of the column.
 * Screen readers skip it: they hear `MOVE_TEXT`.
 */
export const LOCAL_MOVE_LINE_TEXT = '{color} a joué en colonne {column}.';

/** The text that says who won: `{color}` is the capitalized name of the winner's color. */
export const WIN_TEXT = '{color} a gagné';

/**
 * The text under `WIN_TEXT` that describes the line that won: `{count}` is the number of tokens
 * of `ALIGNED_COUNT_NAMES`, `{direction}` a name of `LINE_DIRECTION_NAMES`, and `{start}` and
 * `{end}` the cells of `WINNING_CELL_NAME` at its two ends.
 */
export const WIN_LINE_TEXT = '{count} jetons alignés {direction}, de la {start} à la {end}.';

/**
 * The text under `WIN_TEXT` when the winning tokens make more than one line: `{cells}` lists the
 * cells of `WINNING_CELL_NAME`.
 */
export const WIN_CELLS_TEXT = 'Jetons alignés\u00a0: {cells}.';

/** The name of a winning cell in `WIN_LINE_TEXT`: `{row}` and `{column}` count from 1. */
export const WINNING_CELL_NAME = 'ligne {row} colonne {column}';

/** The name of each direction of a winning line, in `WIN_LINE_TEXT`. */
export const LINE_DIRECTION_NAMES = {
  horizontal: 'à l’horizontale',
  vertical: 'à la verticale',
  diagonal: 'en diagonale',
};

/**
 * The number of tokens of a winning line, written out to start `WIN_LINE_TEXT`: a move can line
 * up four tokens, or up to seven across a row. Other counts are written in digits.
 */
export const ALIGNED_COUNT_NAMES = {
  4: 'Quatre',
  5: 'Cinq',
  6: 'Six',
  7: 'Sept',
};

/** The text above the status while a game is played: `{number}` counts the moves from 1. */
export const MOVE_NUMBER_TEXT = 'Coup n°\u00a0{number}';

/**
 * The text above the status once a game is over, by the plural category of `{count}`, the number
 * of moves played.
 */
export const GAME_OVER_TEXTS = {
  one: 'Partie terminée · {count} coup',
  other: 'Partie terminée · {count} coups',
};

/**
 * The tokens that a player has left, on a player card and on a chip of a narrow screen, by the
 * plural category of `{count}` (M3).
 */
export const TOKENS_LEFT_TEXTS = {
  one: '{count} jeton',
  other: '{count} jetons',
};

/** The tokens left on the card of the player, against the computer and online (M3). */
export const YOUR_TOKENS_TEXT = 'Toi · {tokens}';

/** The pill of the card of the player to play. */
export const TURN_PILL_TEXT = 'À toi';

/** The pill of the card of the winner. */
export const WINNER_PILL_TEXT = 'Victoire';

/** The line of a player chip that has a pill: `{pill}`, then `{tokens}` from the short texts. */
export const CHIP_LINE_TEXT = '{pill} · {tokens}';

/** The name of a player card, read by screen readers: `{color}` names the player's color. */
export const PLAYER_CARD_LABEL = 'Joueur {color}';

/** The name of the card of the player to play. */
export const PLAYER_CARD_TURN_LABEL = 'Joueur {color}, à son tour';

/** The name of the card of the winner. */
export const PLAYER_CARD_WINNER_LABEL = 'Joueur {color}, victoire';

/** The language of the page, which joins the lists of its texts, such as `a, b et c`. */
export const PAGE_LOCALE = 'fr';

/** The name of a column of the control panel: `{number}` counts the columns from 1. */
export const COLUMN_LABEL = 'Colonne {number}';

/** The name of a column of the control panel that has no free cell left. */
export const FULL_COLUMN_LABEL = 'Colonne {number} pleine';

/**
 * The text that a screen reader reads for a cell of the board: `{row}` and `{column}` count from
 * 1, from the top and from the left, and `{content}` names the color of the token or `vide`.
 */
export const CELL_LABEL = 'Ligne {row}, colonne {column}\u00a0: {content}';

/** The text that a screen reader reads for a token of the line that won, as in `CELL_LABEL`. */
export const WINNING_CELL_LABEL = 'Ligne {row}, colonne {column}\u00a0: {content}, jeton aligné';

/** The name of what an empty cell holds, in `CELL_LABEL`. */
export const EMPTY_CELL_NAME = 'vide';

/** The message shown when a player picks a column that has no free cell left. */
export const FULL_COLUMN_MESSAGE = 'La colonne {number} est pleine.';

/** The text shown when a game is a draw. */
export const DRAW_TEXT = 'Match nul';

/** The text under `DRAW_TEXT`. */
export const DRAW_DETAIL_TEXT = 'Le plateau est plein, personne n’a aligné quatre jetons.';

/** The message shown when a player picks a column once the game is over. */
export const GAME_OVER_MESSAGE = 'La partie est terminée\u00a0: lance une nouvelle partie.';

/** The message shown when the server refuses a move without a code that the page knows. */
export const MOVE_REFUSED_MESSAGE = 'Coup refusé par le serveur\u00a0: recharge la page.';

/** The message shown when the game no longer exists on the server. */
export const GAME_NOT_FOUND_MESSAGE = 'Cette partie n’existe plus\u00a0: lance une nouvelle partie.';

/** The message shown when this address started too many games. */
export const TOO_MANY_STARTS_MESSAGE = 'Trop de parties lancées depuis cette adresse\u00a0: réessaie dans une minute.';

/** The message shown when the server fails, or answers what the page cannot read. */
export const SERVER_ERROR_MESSAGE = 'Erreur du serveur\u00a0: réessaie.';

/** The message shown when the server cannot be reached. */
export const CONNECTION_ERROR_MESSAGE = 'Connexion au serveur impossible\u00a0: réessaie.';

/** The message shown when the server finds a column full that the page still shows free. */
export const SERVER_FULL_COLUMN_MESSAGE = 'Cette colonne est pleine.';

/** The message shown when the server says that the other player plays next. */
export const NOT_YOUR_TURN_MESSAGE = 'Ce n’est pas le tour de ce joueur.';

/** The message shown when the player of the move has no token left. */
export const NO_TOKEN_LEFT_MESSAGE = 'Ce joueur n’a plus de jeton\u00a0: lance une nouvelle partie.';

/** The message shown when the server cannot read the move that the page sent. */
export const INVALID_MOVE_MESSAGE = 'Coup illisible pour le serveur\u00a0: recharge la page.';

/** The message shown when the server knows neither of the two colors of the move. */
export const INVALID_PLAYER_MESSAGE = 'Joueur inconnu du serveur\u00a0: recharge la page.';

/** The message shown when the column of the move is not on the board. */
export const INVALID_COLUMN_MESSAGE = 'Cette colonne n’existe pas\u00a0: recharge la page.';

/** The message shown when the server cannot read the request for a reason other than its move. */
export const INVALID_REQUEST_MESSAGE = 'Requête illisible pour le serveur\u00a0: recharge la page.';

/** The message shown when the request is too large for the server. */
export const BODY_TOO_LARGE_MESSAGE = 'Requête trop volumineuse pour le serveur\u00a0: recharge la page.';

/** The message shown when the server does not accept the format of the request. */
export const UNSUPPORTED_FORMAT_MESSAGE = 'Format de requête refusé par le serveur\u00a0: recharge la page.';

/** The message shown when the page calls an address or a method that the API does not serve. */
export const UNKNOWN_ROUTE_MESSAGE = 'Adresse inconnue du serveur\u00a0: recharge la page.';

/** The message shown when both seats of the online game are taken. */
export const GAME_FULL_MESSAGE = 'Cette partie a déjà deux joueurs\u00a0: demande un nouveau code.';

/** The message shown when the server refuses the nickname. */
export const INVALID_NICKNAME_MESSAGE = 'Pseudo refusé\u00a0: choisis-en un de 1 à 20 caractères.';

/** The message shown when the live connection of an online game cannot open. */
export const UPGRADE_REQUIRED_MESSAGE = 'Connexion en direct impossible\u00a0: recharge la page.';

/** The message shown when a move of the host reaches the server before the guest joins. */
export const WAITING_FOR_OPPONENT_MESSAGE = 'Ton adversaire n’est pas encore arrivé.';

/** The message shown when the server cannot read a message of the live connection. */
export const INVALID_LIVE_MESSAGE_MESSAGE = 'Message refusé par le serveur\u00a0: recharge la page.';

/** The message shown when a rematch reaches the server before the end of the round. */
export const ROUND_NOT_OVER_MESSAGE = 'La manche n’est pas finie\u00a0: la revanche attendra.';

/** The message shown when the offer of rematch that the player answers is gone. */
export const NO_REMATCH_OFFER_MESSAGE = 'Cette revanche n’est plus proposée.';

/** The code of the API for a game that does not exist, or that the server deleted. */
export const GAME_NOT_FOUND_CODE = 'game_not_found';

/**
 * The message of each error code that the API sends in a `4xx` body, or the live socket in an
 * `error` message: the `ERROR_CODES` of `app/constants.js`, which `public/api/v1/openapi.yaml`
 * describes, and the `LIVE_ERROR_CODES` of `worker/onlineConstants.js`.
 */
export const ERROR_MESSAGES_BY_CODE = {
  invalid_player: INVALID_PLAYER_MESSAGE,
  invalid_column: INVALID_COLUMN_MESSAGE,
  game_over: GAME_OVER_MESSAGE,
  not_your_turn: NOT_YOUR_TURN_MESSAGE,
  no_token_left: NO_TOKEN_LEFT_MESSAGE,
  column_full: SERVER_FULL_COLUMN_MESSAGE,
  invalid_move: INVALID_MOVE_MESSAGE,
  invalid_json: INVALID_MOVE_MESSAGE,
  body_too_large: BODY_TOO_LARGE_MESSAGE,
  unsupported_encoding: UNSUPPORTED_FORMAT_MESSAGE,
  unsupported_charset: UNSUPPORTED_FORMAT_MESSAGE,
  unsupported_media_type: UNSUPPORTED_FORMAT_MESSAGE,
  invalid_request: INVALID_REQUEST_MESSAGE,
  [GAME_NOT_FOUND_CODE]: GAME_NOT_FOUND_MESSAGE,
  route_not_found: UNKNOWN_ROUTE_MESSAGE,
  method_not_allowed: UNKNOWN_ROUTE_MESSAGE,
  too_many_starts: TOO_MANY_STARTS_MESSAGE,
  game_full: GAME_FULL_MESSAGE,
  invalid_nickname: INVALID_NICKNAME_MESSAGE,
  upgrade_required: UPGRADE_REQUIRED_MESSAGE,
  waiting_for_opponent: WAITING_FOR_OPPONENT_MESSAGE,
  invalid_message: INVALID_LIVE_MESSAGE_MESSAGE,
  round_not_over: ROUND_NOT_OVER_MESSAGE,
  no_rematch_offer: NO_REMATCH_OFFER_MESSAGE,
};

/** The HTTP statuses of the API that the page explains, from `routes/constants/http.js`. */
export const HTTP_STATUSES = {
  badRequest: 400,
  notFound: 404,
  tooManyRequests: 429,
};

/**
 * The message of each HTTP status that the API answers with an error, for a body without a code
 * of `ERROR_MESSAGES_BY_CODE`.
 */
export const ERROR_MESSAGES_BY_STATUS = {
  [HTTP_STATUSES.badRequest]: MOVE_REFUSED_MESSAGE,
  [HTTP_STATUSES.notFound]: GAME_NOT_FOUND_MESSAGE,
  [HTTP_STATUSES.tooManyRequests]: TOO_MANY_STARTS_MESSAGE,
};

/** The tones of a message banner: a refused move, a failure, or a fact to know. */
export const MESSAGE_TONES = {
  warning: 'warning',
  danger: 'danger',
  info: 'info',
};

/** The actions that the button of a message banner runs. */
export const MESSAGE_ACTIONS = {
  retry: 'retry',
  newGame: 'new-game',
};

/** The label of the button of each action of a message banner. */
export const MESSAGE_ACTION_LABELS = {
  [MESSAGE_ACTIONS.retry]: 'Réessayer',
  [MESSAGE_ACTIONS.newGame]: 'Nouvelle partie',
};

/**
 * The tone and the action of the messages that are not a failure without a button: any other
 * message of the server is a `danger` banner without a button.
 */
export const MESSAGE_BANNERS = {
  [GAME_OVER_MESSAGE]: { tone: MESSAGE_TONES.info, action: MESSAGE_ACTIONS.newGame },
  [GAME_NOT_FOUND_MESSAGE]: { tone: MESSAGE_TONES.danger, action: MESSAGE_ACTIONS.newGame },
  [NO_TOKEN_LEFT_MESSAGE]: { tone: MESSAGE_TONES.danger, action: MESSAGE_ACTIONS.newGame },
  [CONNECTION_ERROR_MESSAGE]: { tone: MESSAGE_TONES.danger, action: MESSAGE_ACTIONS.retry },
  [SERVER_ERROR_MESSAGE]: { tone: MESSAGE_TONES.danger, action: MESSAGE_ACTIONS.retry },
  [TOO_MANY_STARTS_MESSAGE]: { tone: MESSAGE_TONES.warning, action: null },
};

/** The id of the icon of each tone of a message banner, in the icons of `local.html`. */
export const MESSAGE_ICON_IDS = {
  [MESSAGE_TONES.warning]: '#icon-warning',
  [MESSAGE_TONES.danger]: '#icon-danger',
  [MESSAGE_TONES.info]: '#icon-info',
};

/** The two storages of the browser where the site keeps something, by their names in the page. */
export const STORAGE_NAMES = { local: 'localStorage', session: 'sessionStorage' };

/**
 * How long after the browser shows a page from its cache a `storage` event counts as held back
 * while the page was away. Chromium hands them over within a few milliseconds.
 */
export const HELD_EVENTS_DELAY_MS = 1000;

/** The namespace of the SVG elements that a message banner draws its icon with. */
export const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

/** The directions of a winning line, as `getWinningLine` names them. */
export const LINE_DIRECTIONS = {
  horizontal: 'horizontal',
  vertical: 'vertical',
  diagonal: 'diagonal',
};

/**
 * The `pointerType` of a finger on a touch screen, whose first tap on a column aims at it and whose
 * second tap plays it (R2).
 */
export const TOUCH_POINTER_TYPE = 'touch';

/** The line under the board of a touch screen, the same in every mode (T3). */
export const TOUCH_HINT_TEXT = 'Touche une colonne pour viser, puis touche-la encore pour jouer.';

/**
 * The line under the board of a touch screen once a tap aimed at a column, which a second tap
 * plays. `{number}` is the number of the column, from 1.
 */
export const TOUCH_AIM_HINT_TEXT = 'Touche encore la colonne {number} pour lâcher ton jeton.';

/** The class names of the token drawn before the status, one per player it names. */
export const STATUS_TOKEN_CLASS_NAME = 'token status-token';

/** The suffix of the class of a token of a player, such as `red-token`. */
export const PLAYER_TOKEN_CLASS_SUFFIX = '-token';

/** The suffix of the class that gives an element the colors of a player, such as `red-player`. */
export const PLAYER_CLASS_SUFFIX = '-player';

/** The class names of a message banner and of its parts. */
export const BANNER_CLASS_NAMES = {
  banner: 'banner',
  tonePrefix: 'banner-',
  icon: 'icon',
  text: 'banner-text',
};

/** The class names of the button of a banner, by action: a light one starts a new game. */
export const BANNER_BUTTON_CLASS_NAMES = {
  [MESSAGE_ACTIONS.retry]: 'button button-secondary banner-button',
  [MESSAGE_ACTIONS.newGame]: 'button button-primary banner-button',
};

/** The regions of the messages of the game: the status of the page, and its alerts. */
export const GAME_MESSAGE_SLOTS = {
  status: SELECTORS.message,
  alert: SELECTORS.alert,
};

/*
 * The rules dialog (screens 14 and 15), which « Règles » in the header of every page opens.
 * `public/rules-dialog.js` builds it from these constants, the same on every page.
 */

/** The attribute of the controls that open the rules dialog. */
export const RULES_OPENER_SELECTOR = '[data-open-rules]';

/** The French copy of the rules dialog. `{step}` and `{count}` number the step shown. */
export const RULES_TEXTS = {
  title: 'Règles du jeu',
  goal: 'Le but\u00a0: aligner quatre jetons de ta couleur avant ton adversaire.',
  close: 'Fermer',
  previousKey: '←',
  nextKey: '→',
  chooseKeys: 'choisir une colonne ·',
  playKey: 'Entrée',
  play: 'jouer',
  skip: 'Passer',
  next: 'Suivant',
  start: 'C’est parti',
  stepCounter: 'Étape {step} sur {count}',
  stepStatus: 'Étape {step} sur {count}\u00a0: {title}',
};

/** The tokens of the boards of the rules, written as text: `R` red, `Y` yellow, `.` empty. */
export const BOARD_PICTURE_TOKENS = {
  R: 'red',
  Y: 'yellow',
};

/**
 * The class names of a board drawn as a picture: the picture, then the column strip and the
 * board of the game, whose classes draw it.
 */
export const BOARD_PICTURE_CLASS_NAMES = {
  picture: 'board-picture',
  strip: 'column-strip',
  board: 'board',
};

/**
 * The three steps of the rules, each with its board, top row first. The first step shows red
 * aiming at the fourth column, where its token would land; its text says to click the column, and
 * on a touch screen to touch it twice (T4). The second shows the four red tokens of a won line,
 * the third a full board with no line, a draw.
 */
export const RULES_STEPS = [
  {
    title: 'Choisis une colonne',
    text: 'Clique sur une colonne\u00a0: ton jeton tombe dans la première case libre.',
    touchText: 'Touche une colonne pour viser, puis touche-la encore\u00a0: ton jeton tombe dans la première case libre.',
    picture: {
      rows: ['.......', '.......', '.......', '.......', '...Y...', '..RY...'],
      player: 'red',
      aimColumn: 3,
      landingCell: { row: 3, column: 3 },
    },
  },
  {
    title: 'Aligne-en quatre',
    text: 'À l’horizontale, à la verticale ou en diagonale. La partie revient à qui en aligne quatre en premier.',
    picture: {
      rows: ['.......', '.......', '.......', '.......', '..YY...', '.RRRRY.'],
      winningCells: [
        { row: 5, column: 1 },
        { row: 5, column: 2 },
        { row: 5, column: 3 },
        { row: 5, column: 4 },
      ],
    },
  },
  {
    title: 'Chacun son tour',
    text: 'Rouge commence. Si le plateau se remplit sans alignement, c’est match nul.',
    picture: {
      rows: ['RRYYRRY', 'YYRRYYR', 'RRYYRRY', 'YYRRYYR', 'RRYYRRY', 'YYRRYYR'],
    },
  },
];

/** The class names of the parts of the rules dialog, which `public/rules.css` styles. */
export const RULES_CLASS_NAMES = {
  dialog: 'rules-dialog',
  panel: 'rules-panel',
  handle: 'rules-handle',
  header: 'rules-header',
  heading: 'rules-heading',
  title: 'rules-title',
  goal: 'rules-goal',
  close: 'button button-secondary rules-close',
  closeIcon: 'icon icon-small',
  steps: 'rules-steps',
  step: 'rules-step',
  picture: 'rules-picture',
  stepBody: 'rules-step-body',
  counter: 'rules-counter',
  stepHeading: 'rules-step-heading',
  number: 'rules-number',
  stepTitle: 'rules-step-title',
  stepText: 'rules-step-text',
  wideText: 'rules-text-wide',
  touchText: 'rules-text-touch',
  status: 'visually-hidden',
  footer: 'rules-footer',
  keys: 'rules-keys',
  dots: 'rules-dots',
  dot: 'rules-dot',
  actions: 'rules-actions',
  skip: 'button rules-skip',
  next: 'button button-primary rules-next',
  start: 'button button-primary rules-start',
  current: 'is-current',
};

/** The ids of the rules dialog, which name it and describe it to screen readers. */
export const RULES_IDS = {
  title: 'rules-title',
  goal: 'rules-goal',
};

/** The actions of the buttons of the rules dialog, in their `data-rules-action` attribute. */
export const RULES_ACTIONS = {
  close: 'close',
  next: 'next',
};

/** The paths of the cross of « Fermer », drawn in a 24 px box. */
export const CLOSE_ICON_PATHS = ['M6 6l12 12', 'M18 6 6 18'];

/**
 * The pages of the site, as the attribute `data-header-page` of their header names them: each
 * page gets the same header, and only its items after « GitHub » change (M1, M2).
 */
export const HEADER_PAGES = {
  home: 'home',
  local: 'local',
  computer: 'computer',
  online: 'online',
  code: 'code',
  notFound: 'not-found',
  api: 'api',
  design: 'design',
  privacy: 'privacy',
  legalNotice: 'legal-notice',
};

/** The items of the header that can follow the brand. */
export const HEADER_ITEMS = {
  presence: 'presence',
  rules: 'rules',
  github: 'github',
  newGame: 'new-game',
  cancel: 'cancel',
  quit: 'quit',
};

/**
 * The items of the header of each page, after the brand, in their order (M1): the presence pill
 * of online games, « Règles », « GitHub », then the action of the page (M2). The online page shows
 * « Annuler » on the invitation of the host and « Quitter » in the game, one at a time.
 */
export const HEADER_ITEMS_BY_PAGE = {
  [HEADER_PAGES.home]: [HEADER_ITEMS.rules, HEADER_ITEMS.github],
  [HEADER_PAGES.local]: [HEADER_ITEMS.rules, HEADER_ITEMS.github, HEADER_ITEMS.newGame],
  [HEADER_PAGES.computer]: [HEADER_ITEMS.rules, HEADER_ITEMS.github, HEADER_ITEMS.newGame],
  [HEADER_PAGES.online]: [
    HEADER_ITEMS.presence, HEADER_ITEMS.rules, HEADER_ITEMS.github, HEADER_ITEMS.cancel,
    HEADER_ITEMS.quit,
  ],
  [HEADER_PAGES.code]: [HEADER_ITEMS.rules, HEADER_ITEMS.github],
  [HEADER_PAGES.notFound]: [HEADER_ITEMS.rules, HEADER_ITEMS.github],
  [HEADER_PAGES.api]: [HEADER_ITEMS.rules, HEADER_ITEMS.github],
  [HEADER_PAGES.design]: [HEADER_ITEMS.rules, HEADER_ITEMS.github],
  [HEADER_PAGES.privacy]: [HEADER_ITEMS.rules, HEADER_ITEMS.github],
  [HEADER_PAGES.legalNotice]: [HEADER_ITEMS.rules, HEADER_ITEMS.github],
};

/** The selector of the header of a page, which `public/header.js` fills. */
export const HEADER_SELECTOR = '[data-header-page]';

/** The home page, which the brand of the header links to. */
export const HOME_PAGE_PATH = '/';

/** The name of the game, next to its logo in the header. */
export const BRAND_NAME = 'Puissance 4';

/** The name of the brand link for screen readers: the name of the game, then where it leads. */
export const BRAND_LINK_LABEL = `${BRAND_NAME}, accueil`;

/** The repository of the game, which « GitHub » links to. */
export const GITHUB_URL = 'https://github.com/AIssoufi/connect-four';

/**
 * The tokens of the logo: four disks in a square of 36 units, red and yellow in turns, without
 * the markers of the tokens of the game (J2).
 */
export const LOGO_DISKS = [
  { player: 'red', x: 10, y: 10 },
  { player: 'yellow', x: 26, y: 10 },
  { player: 'yellow', x: 10, y: 26 },
  { player: 'red', x: 26, y: 26 },
];

/** The box of the logo, and the radius of each of its disks. */
export const LOGO_VIEW_BOX = '0 0 36 36';
export const LOGO_DISK_RADIUS = 7;

/** The class names of the header. */
export const HEADER_CLASS_NAMES = {
  brand: 'brand',
  logo: 'brand-logo',
  logoDiskPrefix: 'logo-',
  name: 'brand-name',
  actions: 'header-actions',
  ghostButton: 'button button-ghost header-button',
  secondaryButton: 'button button-secondary header-button',
  icon: 'icon',
  smallIcon: 'icon icon-small',
  label: 'button-label',
  hiddenLabel: 'visually-hidden',
  pill: 'connection-pill',
  pillDot: 'connection-dot',
  pillText: 'connection-text',
};

/**
 * The icons of the header, drawn in a 24 px box: the paths of each and the width of their lines.
 * The GitHub mark is the official one, filled rather than drawn with lines.
 */
export const HEADER_ICONS = {
  help: {
    paths: [
      'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0',
      'M9.5 9a2.5 2.5 0 0 1 4.9.7c0 1.7-2.4 2.3-2.4 3.8',
      'M12 17h.01',
    ],
    strokeWidth: 2,
  },
  github: {
    paths: [
      'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
    ],
    isFilled: true,
  },
  refresh: {
    paths: [
      'M3 12a9 9 0 0 1 15.5-6.2L21 8',
      'M21 3v5h-5',
      'M21 12a9 9 0 0 1-15.5 6.2L3 16',
      'M3 21v-5h5',
    ],
    strokeWidth: 2.2,
  },
  close: { paths: CLOSE_ICON_PATHS, strokeWidth: 2.2 },
  exit: {
    paths: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'm16 17 5-5-5-5', 'M21 12H9'],
    strokeWidth: 2,
  },
};

/**
 * The buttons and links of the header, by item: their element, look, icon and text, a text for
 * screen readers alone after it, and their attributes. « Annuler » and « Quitter » start hidden:
 * the online page shows the one of its view.
 */
export const HEADER_CONTROLS = {
  [HEADER_ITEMS.rules]: {
    tagName: 'button',
    className: HEADER_CLASS_NAMES.ghostButton,
    icon: HEADER_ICONS.help,
    label: 'Règles',
    hiddenLabel: ' du jeu',
    attributes: { 'aria-haspopup': 'dialog', 'data-open-rules': '' },
  },
  [HEADER_ITEMS.github]: {
    tagName: 'a',
    className: HEADER_CLASS_NAMES.ghostButton,
    icon: HEADER_ICONS.github,
    label: 'GitHub',
    hiddenLabel: ', code source du jeu',
    attributes: { href: GITHUB_URL },
  },
  [HEADER_ITEMS.newGame]: {
    tagName: 'button',
    className: HEADER_CLASS_NAMES.secondaryButton,
    icon: HEADER_ICONS.refresh,
    isIconSmall: true,
    label: 'Nouvelle partie',
    attributes: { id: 'new-game' },
  },
  [HEADER_ITEMS.cancel]: {
    tagName: 'a',
    className: HEADER_CLASS_NAMES.secondaryButton,
    icon: HEADER_ICONS.close,
    isIconSmall: true,
    label: 'Annuler',
    attributes: { id: 'cancel-invite', href: HOME_PAGE_PATH, hidden: '' },
  },
  [HEADER_ITEMS.quit]: {
    tagName: 'button',
    className: HEADER_CLASS_NAMES.secondaryButton,
    icon: HEADER_ICONS.exit,
    isIconSmall: true,
    label: 'Quitter',
    attributes: {
      id: 'leave-game', 'aria-haspopup': 'dialog', 'data-open-quit': '', hidden: '',
    },
  },
};

/** The presence pill of an online game, in the header, which `public/play.js` fills. */
export const PRESENCE_PILL_ID = 'connection-pill';

/**
 * The board of the page not found (screen 26): empty, with yellow aiming at the fourth column,
 * whose token would land at the bottom.
 */
export const NOT_FOUND_BOARD = {
  rows: ['.......', '.......', '.......', '.......', '.......', '.......'],
  player: 'yellow',
  aimColumn: 3,
  landingCell: { row: 5, column: 3 },
};

/** The box of the page not found that holds its board. */
export const NOT_FOUND_VISUAL_SELECTOR = '.not-found-visual';
