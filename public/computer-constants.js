/*
 * The constants of the game against the computer: computer.html, its setup dialog, which the
 * home page opens too, and the Web Worker of its search. public/constants.js holds those that
 * the local game shares with them, so that the local game loads none of these.
 */

/** The page of the game against the computer. */
export const COMPUTER_PATH = '/computer';

/** The module of the Web Worker that searches the moves of the computer, beside this one. */
export const COMPUTER_WORKER_URL = new URL('./computer-worker.js', import.meta.url);

/**
 * The search of each level, by id, in the order of the setup, which `chooseColumn` of
 * `public/computer-search.js` reads:
 * - « Facile » looks 2 plies ahead, and plays a random move that does not lose at once, 1 time
 *   in 3: it wins when the player leaves a threat open, and lets them win often.
 * - « Moyen » looks 6 plies ahead: it blocks every threat that it sees and builds its own.
 * - « Difficile » searches deeper and deeper for 900 ms, at least 10 plies.
 *
 * Each level plays at random one of the columns that score at most `scoreMargin` below the best
 * one, in the units of the evaluation (a token of the center column is worth 3), so that two
 * games rarely repeat; a win or a forced loss ignores the margin. Decision 0019 gives the
 * openings and the matches that set the margins.
 */
export const COMPUTER_LEVELS = {
  easy: { depth: 2, scoreMargin: 16, randomMoveChance: 1 / 3 },
  medium: { depth: 6, scoreMargin: 8 },
  hard: { minDepth: 10, timeBudgetMs: 900, scoreMargin: 6 },
};

/** Who starts, by id, in the order of the setup: the player, the computer, or a draw. */
export const FIRST_PLAYERS = {
  me: 'me',
  computer: 'computer',
  random: 'random',
};

/** The parameters of the address of the page, such as `/computer?level=moyen&first=me`. */
export const COMPUTER_PARAMS = {
  level: 'level',
  first: 'first',
};

/** The value of each level in the address of the page, by id. */
export const LEVEL_PARAM_VALUES = {
  easy: 'facile',
  medium: 'moyen',
  hard: 'difficile',
};

/** The setup of a first visit, and of an address without a known level or first player. */
export const DEFAULT_COMPUTER_SETTINGS = {
  level: 'medium',
  first: FIRST_PLAYERS.me,
};

/**
 * The keys of the storage of the game against the computer: the last setup in `localStorage`, and
 * the score of the session, per level, in `sessionStorage`.
 */
export const COMPUTER_STORAGE_KEYS = {
  settings: 'connect-four:computer-settings',
  score: 'connect-four:computer-score',
};

/** The two sides of a game against the computer, which the score counts. */
export const COMPUTER_SIDES = {
  you: 'you',
  computer: 'computer',
};

/** The chance that « Au hasard » lets the computer start: one game in two. */
export const COMPUTER_START_CHANCE = 0.5;

/** The color of the player who starts: red starts every game. */
export const FIRST_COLOR = 'red';

/** The shortest pause between the landing of the player's token and the drop of the computer's. */
export const COMPUTER_MOVE_DELAY_MS = 500;

/**
 * The custom properties of `public/tokens.css` that time the drop of a token: it falls in the base
 * time and a time per row, then settles. The page reads them to know when the token has landed.
 */
export const DROP_MOTION_PROPERTIES = {
  base: '--motion-drop-base',
  perRow: '--motion-drop-per-row',
  settle: '--motion-settle',
};

/** The media query of the visitors who ask for no motion, for whom a token lands at once. */
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** The number of bars of the strength icon of a level card, and how many of them each lights. */
export const LEVEL_BARS = {
  count: 3,
  lit: { easy: 1, medium: 2, hard: 3 },
};

/** The selectors of the game against the computer, on top of the `SELECTORS` of the local game. */
export const COMPUTER_SELECTORS = {
  lastMoveLine: '#computer-move',
  thinkingDots: '#thinking-dots',
  touchHint: '#touch-hint',
  replayLabel: '#replay .button-label',
  scorePill: '#score-pill',
  scoreYou: '#score-you',
  scoreYouName: '#score-you .score-name',
  scoreComputer: '#score-computer',
  scoreComputerName: '#score-computer .score-name',
  scoreValue: '#score-value',
  setupOpener: '[data-open-computer-setup]',
};

/** The attribute of the body that says whether the computer is thinking, for the stylesheet. */
export const THINKING_ATTRIBUTE = 'data-thinking';

/** The class names of the setup dialog, which `public/computer.css` styles. */
export const SETUP_CLASS_NAMES = {
  dialog: 'setup-dialog',
  form: 'setup-panel',
  handle: 'sheet-handle setup-handle',
  header: 'setup-header',
  icon: 'setup-icon',
  heading: 'setup-heading',
  title: 'setup-title',
  lead: 'setup-lead',
  close: 'button button-secondary setup-close',
  fieldset: 'setup-fieldset',
  legend: 'setup-legend',
  levels: 'level-cards',
  levelCard: 'level-card',
  levelInput: 'level-input',
  levelBars: 'level-bars',
  levelBar: 'level-bar',
  litBar: 'is-lit',
  levelCheck: 'level-check',
  levelName: 'level-name',
  levelText: 'level-text',
  segments: 'segmented-control',
  segment: 'segment',
  segmentInput: 'segment-input',
  segmentLabel: 'segment-label',
  segmentToken: 'token red-token segment-token',
  firstNote: 'setup-note',
  actions: 'setup-actions',
  cancel: 'button button-secondary setup-button',
  start: 'button button-primary setup-button setup-start',
  icons: 'icon icon-small',
};

/** The ids of the setup dialog, which name it and describe it to screen readers. */
export const SETUP_IDS = {
  title: 'setup-title',
  lead: 'setup-lead',
  firstNote: 'setup-note',
};

/** The names of the two radio groups of the setup, which are also the fields of a setup. */
export const SETUP_FIELDS = {
  level: 'level',
  first: 'first',
};

/** The actions of the buttons of the setup dialog, in their `data-setup-action` attribute. */
export const SETUP_ACTIONS = {
  close: 'close',
};

/** The paths of the icons of the setup, drawn in a 24 px box. */
export const SETUP_ICON_PATHS = {
  chip: [
    'M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z',
    'M10.5 9.5h3a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z',
    'M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4',
  ],
  check: ['M5 12.5 10 17 19 7'],
  arrow: ['M5 12h14', 'M13 6l6 6-6 6'],
};

/** The French copy of the setup dialog (screen 21). */
export const SETUP_TEXTS = {
  title: 'Contre l’ordinateur',
  lead: 'Choisis un niveau, puis qui commence.',
  close: 'Fermer',
  levelLegend: 'Niveau',
  firstLegend: 'Qui commence\u00a0?',
  cancel: 'Annuler',
  start: 'Lancer la partie',
};

/** The name and the line of each level card, by id. */
export const LEVEL_TEXTS = {
  easy: { name: 'Facile', text: 'Il voit un coup à l’avance. Idéal pour découvrir.' },
  medium: { name: 'Moyen', text: 'Il bloque tes menaces et prépare les siennes.' },
  hard: { name: 'Difficile', text: 'Il calcule loin devant. Bonne chance.' },
};

/** The name of each choice of who starts, by id. */
export const FIRST_PLAYER_TEXTS = {
  me: 'Moi',
  computer: 'L’ordinateur',
  random: 'Au hasard',
};

/** The line under « Qui commence ? », which follows the choice: its rule, then its colors. */
export const FIRST_NOTE_TEXTS = {
  rule: 'Celui qui commence joue les rouges.',
  me: 'Tu joueras les rouges.',
  computer: 'Tu joueras les jaunes.',
  random: 'Les couleurs seront tirées au sort.',
};

/** The French copy of the game (screens 22 to 24). `{level}` is the name of the level. */
export const COMPUTER_GAME_TEXTS = {
  yourName: 'Toi',
  computerName: 'Ordinateur',
  yourTurn: 'À toi de jouer',
  computerTurn: 'L’ordinateur réfléchit',
  youWon: 'Tu as gagné',
  computerWon: 'L’ordinateur a gagné',
  moveNumber: 'Coup n°\u00a0{number} · Niveau {level}',
  gameOver: 'Partie terminée · Niveau {level}',
  computerMove: 'L’ordinateur a joué en colonne {column}.',
  yourMoveForReaders: 'Tu as joué colonne {column}, ligne {row}.',
  computerMoveForReaders: 'L’ordinateur a joué colonne {column}, ligne {row}.',
  touchHint: 'Touche une colonne, puis touche-la encore pour lâcher ton jeton.',
  touchAimHint: 'Touche encore la colonne {number} pour lâcher ton jeton.',
  yourCard: 'Toi, {color}',
  yourTurnCard: 'Toi, {color}, à ton tour',
  yourWinCard: 'Toi, {color}, gagnant',
  computerCard: 'Ordinateur, {color}, niveau {level}',
  computerThinkingCard: 'Ordinateur, {color}, niveau {level}, réfléchit',
  computerWinCard: 'Ordinateur, {color}, niveau {level}, gagnant',
  replay: 'Rejouer',
  revenge: 'Prendre ma revanche',
  score: '{yours}\u00a0: {computer}',
  scoreLabel: 'Score de la session\u00a0: toi {yours}, ordinateur {computer}',
};
