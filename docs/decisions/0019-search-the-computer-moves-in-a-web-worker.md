# 0019. Search the computer's moves in a Web Worker

- Date: 2026-12-05
- Status: Accepted

## Context

A player can now play against the computer, at three levels
([#188](https://github.com/AIssoufi/connect-four/issues/188), screens 21 to 24 of
[docs/computer-player.md](../computer-player.md)). The medium and hard levels search for up to a
second, and the Workers Free plan gives a request about 10 ms of CPU time. The site has no build
step (decision 0010), and the server already checks every move of a local game through the API.

## Decision

- The browser searches, and the server does not change. `public/computer.html`, at `/computer`,
  plays a local game of the current API: the page sends the computer's moves with
  `POST /game/{gameId}/play` and the computer's color, so the server checks each one.
- `public/computer-search.js` is a pure ES module, with no dependency:
  - each player's tokens are a bitboard of 49 bits, a column of 6 cells and a sentinel bit, held
    in two 32-bit halves;
  - it runs negamax with alpha-beta pruning, the center columns first, and a transposition table,
    a `Map` of packed numbers;
  - « Difficile » deepens the search until its time budget, read every 1024 positions;
  - it reads the board of the API, top row first, and refuses one that no game reaches.
- The evaluation counts the 69 windows of four cells that a player can still fill. A window
  scores 1, 4 or 16 for 1, 2 or 3 tokens of the player, and each token of the center column
  scores 3.
- `public/computer-worker.js` runs the search in a module Web Worker, and
  `public/computer-player.js` drives it:
  - it posts the board, the color and the level;
  - it keeps one search at a time;
  - it ends the worker for a new game or when the page goes away;
  - it searches in the page with `import()` when the browser refuses the worker.

  The Content-Security-Policy of `public/_headers` allows `worker-src 'self'`.
- The levels live in `public/computer-constants.js`:

  | Level | Search | Margin | Random move |
  | --- | --- | --- | --- |
  | Facile | 2 plies | 16 | 1 time in 3, one that does not lose at once |
  | Moyen | 6 plies | 8 | never |
  | Difficile | deeper and deeper for 900 ms, at least 10 plies | 6 | never |

- The computer plays at random one of the columns that score at most the margin of its level
  below the best one. A win, or a forced loss, ignores the margin: the computer takes the
  fastest win, or the longest defense, and never gives up a win to vary.
- The page drops the computer's token no sooner than 500 ms after the last token landed, however
  long the search took.
- ESLint's `no-bitwise` is off for `public/computer-search.js` alone.

## Alternatives considered

- **The search in the Worker of the site**: one place for the code, but the 10 ms of CPU of the
  free plan would hold the hard level to a few plies, and each move would cost a request.
- **Bitboards in `BigInt`**: one number per player and plainer code, but 11 times slower. Playing
  and taking back 3 million moves took 285 ms in `BigInt` and 25 ms in two halves, on Node.js
  26.14.0.
- **The board as 42 cells, as `app/engine.js` keeps it**: the readable way, but a check for four
  in a row costs a loop over the cells where a bitboard takes a few shifts.
- **The search in the page, without a worker**: no worker file and no change of the policy, but
  the page would freeze for up to 900 ms at the hard level: no animation, no click.
- **A random pick among the columns of the best score only**: the first version, with no margin.
  The evaluation seldom gives two columns the same score, so every level opened in the center
  column and answered a move the same way each game. A player saw the computer play the same
  moves again, and the hard and medium levels drew most of their games by playing the same game
  again.
- **An opening book**: varied openings at the hard level, but a table to write and keep, and the
  medium level would still repeat its middle game.

## Consequences

| Figure | Before (`a488b3c`) | After |
| --- | --- | --- |
| Pages | 4 | 5 |
| Weight of the computer page | none | 431,820 bytes, 245,853 gzipped, 36 files |
| Weight of the local page | 330,084 bytes, 215,557 gzipped, 27 files | 335,142 bytes, 217,117 gzipped, 27 files |
| Weight of the home page | 317,417 bytes, 210,521 gzipped, 22 files | 321,996 bytes, 212,148 gzipped, 23 files |
| Weight of the page of a code | 254,965 bytes, 193,748 gzipped, 18 files | 260,006 bytes, 195,248 gzipped, 18 files |
| Weight of the online page | 461,057 bytes, 249,641 gzipped, 35 files | 464,128 bytes, 250,798 gzipped, 35 files |
| Tests | 1777, in 49 files | 2031, in 57 files |
| Uploaded bundle | 1252.65 KiB, 315.96 KiB gzipped | 1252.65 KiB, 315.96 KiB gzipped |

| Search | Empty board | Busy board (`33243251150606`) |
| --- | --- | --- |
| Facile | 0.2 ms | 0.1 ms |
| Moyen | 3.1 ms | 0.1 ms |
| Difficile | 900 ms, its budget; 80 ms for its first 10 plies | 0.3 ms, a win found |

| The margins, in 20 games | Without margins | With the margins |
| --- | --- | --- |
| First move of « Moyen » on an empty board | column 4, 20 times | columns 2 to 6, column 4 7 times |
| Reply of « Difficile » to column 4 | column 4, 20 times | columns 3 to 5, column 4 10 times |
| « Difficile » against « Facile » | 20 wins | 20 wins |
| « Moyen » against « Facile » | 15 wins, 2 draws | 19 wins |
| « Difficile » against « Moyen » | 8 wins, 12 draws | 15 wins, 1 draw |

How it was measured, on Node.js 26.14.0:

- The tests come from `pnpm test`, and the bundle from `wrangler deploy --dry-run`. No file of
  the Worker changed, so the bundle did not either.
- The weight of a page sums the sizes of the files it loads, raw and gzipped at level 9: its
  HTML, its stylesheets and the fonts they name, and its modules with every module they import.
  For the computer page, that includes the worker and the search, which it loads on the
  computer's first turn.
- A search time is the median of 10 searches, 3 at « Difficile ».
- The openings and the matches use the seeded generator of the tests. The levels swap colors
  each game, and « Difficile » searches its 10 plies without a clock.

What follows:

- « Difficile » thinks for at most 900 ms, then waits out the 500 ms pause. A browser without
  module workers searches in the page, which freezes while « Difficile » thinks.
- The test of the search plays a match of 20 games between « Difficile » and « Facile », in about
  5 seconds on a laptop and 10 to 15 seconds in the CI, and fails below 18 wins: a regression of
  the search fails the CI.
- The local page and the page of a code load about 1.5 KB more, gzipped:
  - `public/style.css` takes the waiting dots and the score pill from `public/online.css`, since
    the computer page shows them too;
  - `public/dom.js` takes the helpers that the rules dialog and the online views each had;
  - `public/board.js` draws the outline of the last move, which the online game takes up next
    ([#190](https://github.com/AIssoufi/connect-four/issues/190)).
- For the API, a game against the computer is a local game: the server cannot tell them apart,
  and it deletes both 7 days after their last move.
