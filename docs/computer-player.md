# Playing against the computer: technical proposal

A proposal for the game against the computer, from [screens 21 to
24](ai-workflow/design.md#the-number-of-a-screen).
[#188](https://github.com/AIssoufi/connect-four/issues/188) built it: [decision
0019](decisions/0019-search-the-computer-moves-in-a-web-worker.md) records the options it
turned down and the figures, and this page says what was built where it found a better way.

## Where the computer thinks

In the browser of the player, never in the Worker:

- The Workers Free plan gives a request about 10 ms of CPU time: too little for the medium and
  hard levels, which search for up to a second.
- In the browser, the search costs the site nothing and can take its time.

The game itself stays a local game of the current API. The page plays the computer's moves with
`POST /game/{gameId}/play` and the computer's color, as it plays the second player of a local game
today. The server keeps checking every move, and the API does not change.

## The search

`app/engine.js` is CommonJS and written for clarity, not speed, so the computer gets its own
modules in `public/`, beside the others and with no dependency:

- **`public/computer-search.js`**: a pure ES module. The board as two bitboards, one per player,
  in 49 bits (7 columns of 6 cells and a sentinel bit), each in two 32-bit halves, 11 times faster
  than `BigInt`. Negamax with alpha-beta pruning, the center columns tried first, a transposition
  table, and iterative deepening under a time budget.
- **`public/computer-worker.js`**: a module Web Worker that receives the board, the color to play
  and the level, and answers with a column. The page never freezes while the computer thinks.
- **`public/computer-player.js`**: drives the worker from the page, one search at a time. Where
  the browser refuses the worker, it loads the search in the page with `import()`.
- The search converts the board of the API (`GET /game/{gameId}/status`) to the bitboards, so it
  never trusts its own copy of the game, and refuses a board that no game reaches.

The Content-Security-Policy needs `worker-src 'self'` for the Web Worker, written out in
`public/_headers`.

## Levels

| Level | Search | Margin | Character |
| --- | --- | --- | --- |
| Facile | 2 plies, then a random move among those that do not lose at once, 1 time in 3 | 16 | Wins when you leave a threat open, and lets you win often |
| Moyen | 6 plies | 8 | Blocks every threat it can see and builds its own |
| Difficile | iterative deepening for 900 ms, at least 10 plies | 6 | Strong; never called « imbattable » on screen |

- The tokens keep the contrast of `public/tokens.css`: where the screens 21 to 24 draw lighter
  markers or board lines than the tokens decided since (`--token-marker`, `--color-board-line`),
  the tokens win.
- The evaluation counts the windows of four cells that a player can still fill, weighted by how
  many of them the player already holds, and favors the center column.
- The computer picks at random among the columns that score at most the margin of its level below
  the best one, so that two games rarely repeat. A random pick among the columns of the best
  score alone, as first proposed here, was not enough: the evaluation seldom gives two columns the
  same score, so every level opened in the center column and answered each move the same way. A
  win, or a forced loss, ignores the margin.
- The levels are constants of `public/computer-constants.js`, so a later tuning changes one place.

## The game

- **Page**: `public/computer.html` at `/computer?level=moyen&first=me`, with `first` one of
  `me`, `computer` or `random`. The setup of screen 21 opens this address; a reload keeps the
  settings and starts a new game. The page adds `#game=<id>&you=red` to it, the game and the color
  of the player, which the Back and Forward buttons find again
  ([decision 0029](decisions/0029-keep-the-game-of-a-page-in-its-address.md)).
- **Who starts**: « Moi », « L'ordinateur » or « Au hasard ». The one who starts plays red, as in
  every game. « Rejouer » keeps the same choice; « Au hasard » draws again.
- **Timing**: the computer's token drops no sooner than 500 ms after the player's token has
  landed. Without that pause, the computer seems to play before the player saw their own move.
- **Last move**: the page outlines the computer's last token and says its column in a line under
  the status, as the board of the design system describes, until the player plays. The line for
  screen readers says the column and the row of each move.
- **Touch**: a first tap anywhere in a column aims at it, and a second one drops the token, as in
  every mode (R2); the line under the board says so.
- **New game or leaving**: the page stops the worker of a game it leaves (`worker.terminate()`),
  so a late answer never plays in a new game.
- **Score**: per level, in `sessionStorage`. Its pill shows from the first game that ends in the
  session at that level, then stays through the next games.
- **Changer de niveau**: opens the setup of screen 21 from the page, as a link under the board
  while a game is played, and as a button beside « Rejouer » once it ends.

## Tests

- `computer-search.js` in Vitest, with no browser, at each level and for 10 random seeds: it wins in
  one move when it can, blocks a win in one, never plays a full column, varies its first move, and
  answers within its time budget on an empty board and on a busy one. It sees a win in three at
  the medium level.
- A match of 20 games between the hard and the easy level that the hard level wins at least
  18 times, so a regression of the search fails the CI. A fixed random seed keeps it repeatable.
- The page in jsdom with a fake worker: the thinking state, the 500 ms pause, the computer's move
  sent to the API with its color, a new game during a search, the end of a game and its score.

## What this adds to the other documents

The ticket that builds these screens applies these changes, in its own words where the documents
moved on since 2026-12-05.

**The design system**

- **Board**: a **last move** outline. The token played last by the other side, the computer or
  the online opponent, gets a 2 px dashed outline of `--color-text` at 75 %, offset by 8 % of the
  cell, until the next move (screen 23). The visible status line says where it went:
  « L'ordinateur a joué en colonne 5. »; the line for screen readers stays as it is.
- **Player card**, a state **Computer**: named « Ordinateur », a 24 px chip badge at the bottom
  right of its token (16 px on mobile), its level in the pill or in the small text (22, 23).
- **Other pieces**:
  - **Mode list** (07): one link per mode, a 44 px icon, a title in display 18 px, a line of
    14 px and a chevron. The online mode is raised (`--color-surface-raised`, a 28 %
    `--color-text` border, the card shadow). It replaces the two mode cards of the home page.
  - **Level cards** (21): three radio buttons drawn as cards, with a strength icon of three bars
    (1, 2 or 3 lit). The checked card gets a 2 px `--color-text` border, a 4 px ring at 8 % and a
    check. Real `<input type="radio">` in a `<fieldset>` with its `<legend>`.
  - **Segmented control** (21): the same radio buttons in a row inside a `--color-bg` track; the
    checked one takes the primary look.
- **Screens**: 07 becomes « Three modes, nickname, code, rules »; add 21 to 24 (computer setup,
  computer game on desktop while it thinks, computer game on mobile on your turn, computer win on
  mobile).
- **Steps that the screens do not draw**: the setup remembers the last level and who started in
  `localStorage` (« Moyen » and « Moi » the first time), as a dialog on desktop and a bottom sheet
  on mobile; the line under « Qui commence ? » follows the choice (« Tu joueras les rouges. »,
  « Tu joueras les jaunes. », « Les couleurs seront tirées au sort. »); the 500 ms pause; the end
  texts « Tu as gagné », « L’ordinateur a gagné », « Match nul », then « Rejouer », after a loss
  too (T6); the score of the session per level in `sessionStorage`.

**Home page (07)**: the pill becomes « Nouveau : à distance et contre l'ordinateur », which T14
removed on 2026-12-06, the lead text « Envoie un lien à un ami, joue contre l’ordinateur, ou à
deux sur le même écran. » (T1, T13), and the mode list takes the place of the two cards, in this
order: « À distance », « Contre l’ordinateur », « Sur cet écran ».

**`docs/online-play.md`**: a row in the table of pages, `/computer`, `public/computer.html`,
screens 22 to 24.

**The tickets**: « Play against the computer »
([#188](https://github.com/AIssoufi/connect-four/issues/188)), priority P1, screens 21 to 24 and
the computer row of 07, with the content of this page.

**`README.md`**, in its sections as they are:

- The tagline: « Connect Four in the browser: against the computer, on one screen, or with a
  friend online in real time. »
- **What it does**, first bullet: « **Play against the computer**, at three levels. It searches in
  a Web Worker, so the page never freezes while it thinks. »
- **How it is built**, a bullet: « **The computer thinks in the browser.** A negamax search with
  alpha-beta pruning on bitboards, in a Web Worker, plays its moves through the same API as a
  second player, so the server still checks each one and the free plan's CPU limit never
  applies. »
- Its pictures, taken again where the home page shows.
