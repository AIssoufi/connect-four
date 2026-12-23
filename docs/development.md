# Development

How the game behaves, how it is built, and how to run, test and change it, in detail.
[features.md](features.md) shows the game screen by screen, [architecture.md](architecture.md)
how its pieces fit, [api.md](api.md) describes the API, and [deployment.md](deployment.md) how the
site goes live.

## How to play

The home page offers the three ways to play: « À distance », from two devices (see
[Play online](#play-online)), « Contre l’ordinateur », which opens the setup of a game against
the computer (see [Play against the computer](#play-against-the-computer)), and « Sur cet
écran », the game at `/local`. It also keeps on the device the nickname typed there, for the
next online game.

At `/local`, two players share the same screen and take turns, red first. Click one of the
seven dashed circles above the board to drop a token of the current player in that column: it
falls to the lowest free cell. The first player who aligns four tokens, in a row, a column or a
diagonal, wins. When the 42 cells are full with no alignment, the game is a draw.

Above the board, the page numbers the move and says whose turn it is, then who won, with the
line of four tokens, or that the game is a draw. Until the next move, the token played last gets
a dashed outline, and a line under the status says its column, such as « Rouge a joué en colonne
5. ». A card for each player shows the tokens left and whose turn it is. A banner shows why a
move cannot be played, such as a full column, whose circle is grayed out, or a game that is
over, and offers the next step: a new game, or sending the request again when the server could
not be reached. Each visitor plays their own game: the Nouvelle partie button, the Rejouer
button once the game is over, or reloading the page, starts a new one, even while a move waits
for its answer.

The page waits 8 seconds at most for an answer. When the answer of a move does not come back, as
when a phone loses its signal, when the server fails, which may happen after it saved the move,
or when the server refuses a move that the page offered, because it is not that player's turn,
the column is full, or the game is over there, the page reads the game from the server and shows
its board, its turn and its result, so that the game goes on. When the server still has the
board of the page, the move was not played: the banner keeps the error and offers to send the
move again, as it does when that read fails too.

The whole column plays: its button above the board, any of its cells and the gaps between them.
With a mouse or the keyboard, the token of the player to play shows over the column aimed at,
and a dashed ring marks the cell where it would land; a click anywhere in the column plays, and
the cursor is a pointer over a column that can be played. On a touch screen, a first tap anywhere
in a column aims at it, and a second one drops the token. The cells take no focus: the buttons
stay the stops of the keyboard. The tokens fall into their cell, and the four winning tokens
light up one after the other, unless the system asks for reduced motion.

« Règles », in the header of every page, opens the rules: three steps, each drawn on a small
board, with the keys of the game. A phone shows them one at a time in a sheet at the bottom of
the screen, with « Passer » and « Suivant ». « Fermer », Escape, « C’est parti » or a click beside
the dialog closes it, and the focus goes back to the control that opened it.

The page can also be played on a phone, with the keyboard alone and with a screen reader:

- It fits a phone screen of 320 px wide, and a laptop screen keeps the whole board in view.
- Keyboard: Tab reaches the columns, the left and right arrows, Home and End move between them,
  and Enter or Space drops a token. Pressed elsewhere on the page, such as once it opens, the
  arrows bring the focus to the column that Tab reaches, and Home and End to the first and the
  last column, unless the focus is in a field, a dialog is open or the columns cannot be played.
- Screen readers announce each column and each cell of the board, such as "Ligne 3, colonne 2 :
  rouge", and read whose turn it is and the messages as they change.
- A dot marks the red tokens and a ring the yellow ones, so they are told apart without color.
- After a win, a white ring around the tokens shows the line that won, and the status names its
  cells, such as "Rouge a gagné : ligne 3 colonne 1, ligne 4 colonne 1, ligne 5 colonne 1 et
  ligne 6 colonne 1."
- Screen readers then add "jeton gagnant" to the label of each of those tokens.

## Play online

Two players can also play from two devices. « À distance » on the home page opens
`/online/new`, which creates a game and shows its link and its 6 character code, to send to the
other player. Whoever opens the link sees who invites them, can give a nickname, and takes the
yellow seat; the host plays red and starts. A third visitor finds the game unavailable, with a way
to create a game or to type another code.

« J’ai un code » on the home page opens `/code`, which takes the code in six tiles: in either
case, without the characters that no code holds (`0`, `O`, `1`, `I`, `L`), typed or pasted from
the clipboard, or as a whole link. « Rejoindre » turns on at the sixth character and opens the
game.

- Each move shows up on both screens at once, and the player who waits sees the column that the
  other one aims at, such as "Karim vise la colonne 3".
- On the turn of the player, the token that the opponent played last gets a dashed outline, and a
  line under the status says its column, such as « Karim a joué en colonne 5. », with the color of
  an opponent who gave no nickname. The outline goes with the next move and at the end of the
  round; after a reload, it comes back with the opponent's next move.
- On a touch screen, a first tap anywhere in a column aims at it, and a second one drops the
  token.
- Each browser keeps the key of its seat: a reload, or a lost connection that the page opens
  again by itself after 1, 2, 4 and then 8 seconds, gets the seat back.
- When the opponent stays away for 4 seconds, a dialog says so and offers to send the link
  again. It closes once they come back.
- The page shows the connection, "En direct" in the header or under the board on a phone, and
  keeps the board locked while it is lost.
- At the end of a round, the page names the winner and shows the score, the player first.
  « Proposer une revanche » sends the offer, which « Annuler » takes back; the other player
  reads it with « Accepter » and « Non merci ». The next round plays on the same code, colors
  swapped, so the player who played yellow plays red and starts, and the score stays.
- « Quitter » in the header asks first, in a dialog or a bottom sheet on a phone. « Quitter »
  in it leads home, and the other player wins the round by forfeit, which the score counts:
  their page says so, and offers « Nouvelle partie à distance ». The game then takes no more
  moves, and the key of the player who quit no longer opens it. Once the round is over,
  « Quitter » in the header leads home without asking.
- « Règles » in the header opens the rules, as in the local game.
- The keyboard and screen readers play as in the local game, and screen readers announce each
  step of the rematch.

## Play against the computer

`/computer` plays a game against the computer. Its setup, which « Contre l’ordinateur » opens
from the home page and « Changer de niveau » from the game, chooses the level, « Facile »,
« Moyen » or « Difficile », and who starts, « Moi », « L’ordinateur » or « Au hasard », and
keeps the choice on the device for the next time. The one who starts plays red. The address
holds the setup, such as `/computer?level=moyen&first=me`, so a reload starts a new game with
it.

- The computer thinks in the browser, in a Web Worker, so the page never freezes: « L’ordinateur
  réfléchit », then its token drops no sooner than half a second after the last one landed.
- Its last token gets a dashed outline, and a line under the status says its column, until the
  player plays.
- « Facile » looks two moves ahead and often plays at random, « Moyen » six moves, and
  « Difficile » as deep as it can in 900 ms. Each level draws among the moves close to its best
  one, so two games rarely repeat.
- The server checks each move of the computer as the move of a second player: for the API, a
  game against the computer is a local game.
- The end shows the winner, « Rejouer », and the score of the session at that level, which the
  browser forgets when the tab closes.
- On a touch screen, a first tap anywhere in a column aims at it and a second one drops the
  token.

## Stack

- [Express 5](https://expressjs.com/) serves the API, on a
  [Cloudflare Worker](https://developers.cloudflare.com/workers/) with the `nodejs_compat` flag.
- Each game lives in its own [Durable Object](https://developers.cloudflare.com/durable-objects/),
  which deletes it 7 days after its start or its last move.
- An online game, played from two devices, lives in a Durable Object of its own too, named by
  its code, and its moves and its rematches go through a WebSocket.
- A rate limit lets each client network (an IPv4 address or an IPv6 /64 prefix) start, create or
  join 20 games a minute.
- The page is plain HTML, CSS and JavaScript, with no build step.
- [Vitest](https://vitest.dev/) runs the tests, ESLint 10, stylelint and Redocly CLI lint the
  code, the style sheets and the OpenAPI document, and GitHub Actions runs them on every pull
  request.
- [pnpm 12](https://pnpm.io/) installs the dependencies.

[docs/decisions/](decisions/) records why, one decision per file.

## Architecture

The site is a [Cloudflare Worker](https://developers.cloudflare.com/workers/), described by
`wrangler.jsonc`:

- Cloudflare serves the files of `public/` (the page, its scripts, its stylesheets and fonts, its
  favicon and the API docs) before the Worker runs. `public/.assetsignore` keeps the tests of the
  page helpers and their helpers of `public/test-utils/` out of it.
- `public/_headers` adds security headers to these files. Its Content-Security-Policy only allows
  the site itself, its WebSocket (`connect-src 'self'`) and the Web Worker of the computer
  (`worker-src 'self'`) included, and forbids other sites to frame the pages, and `/api/v1/`
  has its own to load Swagger UI from jsDelivr. Its Strict-Transport-Security keeps browsers on
  HTTPS for a year, for this host alone. Its Permissions-Policy turns off the camera, the
  microphone, the geolocation, payments and USB, and its Cross-Origin-Opener-Policy
  `same-origin` keeps the pages apart from the windows of other sites. The answers of the Worker
  do not get these headers: the Express app sends them only `X-Content-Type-Options`,
  `Strict-Transport-Security`, `Permissions-Policy` and `Cross-Origin-Opener-Policy`, and its
  HTML `404` page
  (`routes/notFoundPage.js`, styled by `public/not-found.css`) the same Content-Security-Policy
  and Referrer-Policy as the files.
- The files of `public/` serve the pages by their names: `/` is `public/index.html`, the home
  page, whose `public/home.js` keeps the nickname with `public/seat-store.js` and opens the
  setup of a game against the computer, and whose `public/home.css` styles it; `/local` is
  `public/local.html`, the game on one screen; `/code` is `public/code.html`, whose
  `public/code.js` reads the code with `public/code-entry.js`, opens the game with
  `public/navigation.js`, and whose `public/code.css` draws its field as six tiles
  ([decision 0014](decisions/0014-type-the-code-in-one-field-drawn-as-six-tiles.md)); `/computer`
  is `public/computer.html`, the game against the computer.
- The local game loads `public/main.js` as an ES module, which runs the game. It draws the
  board, the column buttons and the token aimed at with `public/board.js`, the status with
  `public/status.js`, the player cards with `public/players.js` and the messages with
  `public/banner.js`. It follows the column under the mouse, on its button, its cells or
  between them, or the keyboard focus with `public/aim.js`, moves the focus between the
  columns, or to them from the rest of the page, with `public/keyboard.js`, and calls the API
  through `public/api.js`. These modules import their rules from `public/utils.js` and the
  winning cells from `public/winning-cells.js`, write their texts with `public/texts.js` from the
  copy of `public/constants.js`, and change a text, or build an element or an icon, with
  `public/dom.js`.
- Every page, the page not found and the API docs included, names its header with
  `data-header-page`, and its script fills it with `public/header.js`: the logo and the name, a
  link to the home page, then the items of the page from `HEADER_ITEMS_BY_PAGE` of
  `public/constants.js`, the presence pill of an online game, « Règles », « GitHub » and the
  action of the page
  ([decision 0022](decisions/0022-build-the-header-of-every-page-from-one-module.md)).
  The page not found loads `public/not-found.js`, which also draws its board, and the API docs
  `public/api-docs.js`; `public/api-docs.css` gives Swagger UI the colors of the game.
- `/design`, outside the navigation and with `noindex`, shows each component in its states, for
  the owner and the visual test ([#209](https://github.com/AIssoufi/connect-four/issues/209)).
  `public/design.js` reads the pages of the site and draws each state of the table of
  `public/design-specimens.js` in a shadow root, with the stylesheets and the icons of its page,
  so that the stylesheets of the other pages never reach it. A state is built by the module that
  builds it on its page, or taken from the page when no module builds it, such as the mode list:
  `renderCardsFromTexts`, `renderConnection` and `renderCodeEntry` take a `root` for it.
  `public/design-tokens.js` reads, in those stylesheets, the tokens of the rules that style each
  component, and `public/design.css` lays the page out.
- `public/header.js` lets « Règles » build the rules dialog with `public/rules-dialog.js`, from
  the copy and the steps of `public/constants.js`, the first time that it opens it.
  `public/board-picture.js` draws the board of each step with the classes of the board of the
  game, and `public/rules.css` styles the dialog
  ([decision 0015](decisions/0015-build-the-rules-dialog-from-one-module.md)).
- The Worker answers `/online/new` and `/p/{code}` with `public/play.html`, which it fetches from
  the files through the `ASSETS` binding (`worker/playPage.js`), so the page keeps their headers.
  The page loads `public/play.js`, which creates or joins the game with `public/online-api.js`,
  keeps the seat and the nickname in `localStorage` with `public/seat-store.js`, talks to the
  WebSocket with `public/live-client.js`, and draws its views with `public/online-views.js`, its
  player cards with `public/online-players.js` and its texts with `public/online-texts.js`. It
  reuses the board, the status, the cards, the messages and the rules dialog of the local game,
  and the outline of the last move of the computer game, which `findLastMoveCell` of
  `public/utils.js` finds by comparing the boards, and `public/online.css` styles its views, the
  end of a round, the rematch and the quit included. Its constants and its copy live in
  `public/online-constants.js`, apart from `public/constants.js`, so the local game loads none of
  its modules.
- The game against the computer loads `public/computer.js`, which plays a local game of the API
  and sends the computer's moves with its color. It reuses the board, the status, the cards and
  the rules dialog of the local game. `public/computer-player.js` runs the search of
  `public/computer-search.js` in the Web Worker of `public/computer-worker.js`, or in the page
  where the browser refuses the worker. `public/computer-settings.js` reads the level and who
  starts from the address and `localStorage`, and keeps the score in `sessionStorage`.
  `public/computer-setup.js` builds the setup dialog the first time that a control with
  `data-open-computer-setup` opens it, there and on the home page, and
  `public/computer-setup.css` styles it. `public/computer-texts.js` writes the texts,
  `public/computer-timing.js` reads the length of a drop from the motion tokens, and
  `public/computer.css` styles the page. Its constants, its levels and its copy live
  in `public/computer-constants.js`
  ([decision 0019](decisions/0019-search-the-computer-moves-in-a-web-worker.md)).
- `design/` holds the sources that only the tests of the page read, outside `public/` so that the
  site does not serve them: `design/tokens.json`, the values of the look, and
  `design/words-to-avoid.js`, the words that no text of the game uses.
- `public/tokens.css` holds the design tokens: every token of `design/tokens.json`, under
  its name and with its value, which `public/tokens.test.js` checks, then the board geometry,
  the page width and the motion that the code owns. `public/style.css` and the style sheets of
  each page lay out the page from them, as described by [the screens of the
  mockups](ai-workflow/design.md#the-screens), and write no value of their own
  ([decision 0021](decisions/0021-take-every-value-of-the-look-from-the-design-tokens.md)).
  The fonts are served from `public/fonts/`, under the SIL Open Font License.
- `index.js` runs the Express app of `routes/` on the Worker, with the `nodejs_compat` flag.
- Each game lives in its own [Durable Object](https://developers.cloudflare.com/durable-objects/)
  (`worker/Game.js`), which saves its moves and plays them again in the engine of `app/` when it
  wakes up. The engine does not depend on Express or on Cloudflare. An alarm of the Durable
  Object deletes the game 7 days after its start or its last move.
- Each online game lives in its own `OnlineGame` Durable Object (`worker/OnlineGame.js`), named
  by its code, which keeps its seats, its moves, its rounds and its score
  (`worker/StoredOnlineGame.js`) and holds the WebSockets of both players with the hibernation
  API (`worker/liveRoom.js`). A rematch swaps its seats, and each socket reads its seat of the
  current round from the round it opened in. A quit gives the round to the other seat by forfeit,
  and drops the key of the seat that quit. `index.js` sends the WebSocket upgrades to it before
  Express.
- The [Rate Limiting binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)
  `GAME_START_LIMITER` counts the games that each client network starts, creates or joins.
- The unexpected errors reach the logs through `ErrorLog` alone (`worker/ErrorLog.js`): a
  `console` call anywhere else in the Worker would log the address of the request, with the code
  of the game ([decision 0026](decisions/0026-log-the-errors-without-the-request.md)).

[docs/decisions/0002](decisions/0002-host-on-a-cloudflare-worker-with-durable-objects.md),
[docs/decisions/0012](decisions/0012-play-online-through-one-durable-object-per-code.md),
[docs/decisions/0013](decisions/0013-serve-the-online-page-from-one-file-at-two-paths.md),
[docs/decisions/0016](decisions/0016-swap-the-seats-for-a-rematch-on-the-same-code.md)
and [docs/decisions/0017](decisions/0017-end-an-online-game-that-a-player-quits-by-forfeit.md)
explain these choices.

## Run locally

```sh
pnpm install --frozen-lockfile
pnpm dev
```

It needs [pnpm](https://pnpm.io/installation): any installed version switches by itself to the
one that the `packageManager` field of `package.json` pins. pnpm runs no install script of a
dependency. The `overrides` of `pnpm-workspace.yaml` force the security fixes that a dependency
does not take yet: each one says when to remove it.

`pnpm dev` runs the Worker, its files and its Durable Objects with `wrangler dev`, at
<http://localhost:8787> by default, and keeps the games in `.wrangler/`.

## Run the tests

`pnpm test` runs the Vitest tests:

- the engine (`app/`), the routes (`routes/`) and the storage of the games (`worker/`), with fake
  Durable Objects;
- the helpers of the page (`public/utils.test.js`, `public/texts.test.js`) and its calls to the
  API (`public/api.test.js`), with a fake `fetch`;
- the modules of the page that draw it or follow its controls (`public/board.test.js`,
  `public/status.test.js`, `public/players.test.js`, `public/banner.test.js`, `public/aim.test.js`,
  `public/keyboard.test.js`, `public/dom.test.js`), in a jsdom document;
- the reading of a typed or pasted code (`public/code-entry.test.js`);
- the rules dialog and the boards of its steps (`public/rules-dialog.test.js`,
  `public/board-picture.test.js`), in a jsdom document, with and without the modal dialogs of a
  browser;
- the header of every page (`public/header.test.js`): it reads every HTML page of `public/` and
  the page not found, and fails on a page without the common header, or whose header shows its
  items in another order than the design system gives;
- the texts of the game (`public/copy.test.js`): it reads every string of `public/constants.js`,
  `public/online-constants.js` and `public/computer-constants.js`, and the texts and labels of
  every page, and fails on a text that says « vous » to the player, writes `'` or a plain space
  before `:` `?` `!` `;`, or uses a word of `design/words-to-avoid.js`;
- the page scripts (`public/main.test.js`, `public/play.test.js`, `public/home.test.js`,
  `public/code.test.js`, `public/not-found.test.js`), each run on the elements of its page in a
  [jsdom](https://github.com/jsdom/jsdom) document with a fake `fetch`;
- the whole Worker (`index.test.js`), run in the local Workers runtime by `createTestHarness` of
  Wrangler, with its files and its Durable Objects: two WebSocket clients play an online game to
  a win, then a rematch, and one of them quits a game that the other wins by forfeit;
- the commit message checks, which call Git.

They need Node.js 26, the one version that the project supports (the `engines` field of
`package.json`). `.nvmrc` gives it to development and to every CI job that sets up Node.js.

Outside CI, `vitest.config.mjs` gives Vitest 2 workers at most, since the Claude sessions share a
small server; in CI, Vitest keeps its default. There, a session runs only the tests related to
its change, and CI runs them all
([Checks](ai-workflow/checks.md#targeted-locally-in-full-in-ci)):

```sh
pnpm vitest related --run <changed files>   # the tests that import the changed files
```

## Run the visual test

`tests/visual/pages.visual.js` captures each page of the site with
[Playwright](https://playwright.dev/), at 1440 × 900 and at 390 × 844 with touch, once its data and
its fonts are loaded and with the motion off, and compares it with its approved capture of
`tests/visual/captures/` ([#210](https://github.com/AIssoufi/connect-four/issues/210),
[decision 0023](decisions/0023-compare-each-page-with-its-approved-capture-in-ci.md)):

- the home page, the game on one screen, the game against the computer, the page of a code,
  `/design`, the API docs and the page not found, as each one loads;
- the online page as it invites, as it is joined, in a game between Issoufi and Karim, and for a
  code that no game has. The tiles and the link of the code of a new game are masked.

A page that requests its data after it loads, such as the game of `/local`, needs a `readySelector`
in the list `PAGES`: what it shows only once they arrived. The capture waits for it, and fails when
it never comes. Another test holds these requests, and checks that the selector then matches
nothing.

One test compares no capture: at both widths, it gives the invitation a link as long as the one of
the site, and fails when its code is cut, when the page scrolls sideways, or when a click on the
link does not select the whole of it.

`playwright.config.js` starts its own `wrangler dev` on port 8799. Fonts render a little
differently on each system, so the test runs in the Docker image of Playwright, in CI as on a
computer, with Docker running:

```sh
pnpm test:visual:docker                     # compares each page with its approved capture
pnpm test:visual:docker --update-snapshots  # writes the captures of what changed
```

The dependencies for Linux go into two Docker volumes, `connect-four-visual-modules` and
`connect-four-visual-store`, apart from the `node_modules` of the computer. A capture that
differs leaves, in `test-results/visual/`, the approved one, the new one and their difference.
Outside CI, `playwright.config.js` gives Playwright one worker.

The Claude sessions of the server never run the visual test: Docker is not available to them, so
for them it runs only in CI. When a change alters the look of a page, the `Visual test` check of
its pull request fails, and the artifact `visual-differences` of that run holds the new capture
of each page that differs, such as
`visual/pages.visual.js-the-page-computer-390/computer-actual.png`. The session downloads it
with `gh run download <run> -n visual-differences`, looks at each new capture, copies it over its
approved one, here `tests/visual/captures/computer-390.png`, and pushes it.

A pull request that changes the look of a page updates its captures, with `--update-snapshots` on
a computer, or from the artifact of CI on the server. The ticket session merges it once every
check is green, and notes the new captures, each with its page, its width and why it changed, in
a deviation issue that is not blocking: the owner reads it on GitHub after the merge
([decision 0024](decisions/0024-merge-a-new-capture-and-report-it-as-a-deviation.md),
[Design](ai-workflow/design.md#design-and-code-stay-the-same)).

`tests/visual/image.test.js`, one of the Vitest tests, keeps `@playwright/test`, the image of the
CI and the image of `tests/visual/run-in-docker.sh` on one version: a new version of Playwright
changes the three together, and may change the captures.

## Lint

`pnpm lint` runs the three checks, and fails on any error or warning:

- `pnpm lint:js` checks every JavaScript file with ESLint 10 and its flat configuration,
  `eslint.config.js`: the recommended rules, plus the rules of Airbnb base that the code was
  written against, the layout ones from [ESLint Stylistic](https://eslint.style/). The
  scripts of `public/` are linted with the browser globals, the page ones as ES modules, and the
  other files with the Node.js ones.
- `pnpm lint:css` checks the style sheets of `public/` with [stylelint](https://stylelint.io/)
  and one rule of the project, `connect-four/design-tokens`, in
  `scripts/stylelint/design-tokens.mjs`: a color, font size, radius, spacing, opacity or shadow
  comes from a token of `public/tokens.css`, which the rule leaves out since it declares them
  (`stylelint.config.mjs`, [#204](https://github.com/AIssoufi/connect-four/issues/204)).
- `pnpm lint:api` checks the OpenAPI document with the recommended rules of
  [Redocly CLI](https://redocly.com/docs/cli/), each warning made an error (`redocly.yaml`).
  `.redocly.lint-ignore.yaml` lists the problems ignored on purpose, each with its reason.

## Continuous integration

GitHub Actions runs `.github/workflows/ci.yml` on every pull request, every push to `master`,
and on `master` every Monday at 05:23 UTC:

- `pnpm install --frozen-lockfile`, `pnpm audit --audit-level moderate`, `pnpm lint` and
  `pnpm test` on the Node.js version of `.nvmrc`;
- `pnpm test:visual` in the Docker image of Playwright, the [visual test](#run-the-visual-test):
  a capture that differs fails the job, which attaches the approved capture, the new one, their
  difference and the report of Playwright as the artifact `visual-differences`.

The audit fails the run on any advisory at or above moderate:

- it stops a pull request that brings a vulnerable version, while the security alerts of
  Dependabot watch `master` only. Those alerts come from GitHub's dependency graph, which reads
  the whole of `pnpm-lock.yaml`, and they list the low advisories too, which the audit lets pass;
- the weekly run catches a new advisory, or a drift of the tools, without waiting for a pull
  request;
- like the live check below, a failed weekly run is e-mailed to the user who last changed the
  `cron`, and GitHub turns the schedule off after 60 days without activity: turn it back on with
  "Enable workflow" in the Actions tab.

Each job sets pnpm up with `pnpm/action-setup`, which reads the `packageManager` field. It is
pinned to a commit rather than its `v6` tag, which lagged behind v6.1.0, the first release that
starts from pnpm 12 instead of 11.

`.github/workflows/commit-messages.yml` checks the commit messages of every pull request, and
its title unless a bot opened it, with commitlint (see [Commit messages](#commit-messages)).

`.github/workflows/live-check.yml` runs `scripts/live-check.sh` against the live site:

- it requests the home page, the local game at `/local`, the page of a code at `/code`, the game
  against the computer at `/computer`, the page of online games at `/online/new` (whose script
  creates the game, so the request starts none), the API docs and every file of this site that
  they load (the `src` and `href` attributes of the served pages, then the modules that each
  script imports, with `import` or `import()`, and the files that it names with `new URL()`,
  such as the module of the Web Worker, read from the served files; Swagger UI on jsDelivr is
  left out), then `/api/v1/openapi.yaml`, and fails when one of them
  does not answer 200;
- every day at 06:17 UTC, the full check then starts a game, reads its status and plays a first
  move;
- every hour at minutes 17 and 47, the files-only check (`--files-only`) starts no game: it
  asks the status of the id made of 64 zeros, which reaches a real `Game` Durable Object that
  holds no game, and expects the JSON 404 with the code `game_not_found`;
- a broken Durable Object backend answers 500 there and fails the check; the request writes
  nothing;
- GitHub drops or delays most scheduled runs, so the two hourly runs still leave gaps of many
  hours: they do not watch the site, the [uptime monitor](#uptime-monitor) does;
- the daily run plays its game however late GitHub starts it: one extra game stays far below the
  start rate limit, and each game expires after 7 days;
- it prints each request;
- to run it by hand, click "Run workflow" on the workflow in the Actions tab, with a `host` input
  (`connect-four.issoufi.fr` by default) and a `files-only` box, or run
  `scripts/live-check.sh [--files-only] [host]` with `curl` and `jq`; the host may be a URL with
  its scheme, such as `http://localhost:8787` for `pnpm dev`;
- a failed run shows in the Actions tab, and GitHub e-mails it to the user who last changed the
  `cron` of the workflow;
- GitHub turns the schedule off after 60 days without activity in the repository: turn it back
  on with "Enable workflow" in the Actions tab;
- each full run starts one game, which counts against the start rate limit: keep it daily and
  never run it in a loop.

Dependabot checks the npm packages and GitHub Actions every week, for releases at least a week old
(`.github/dependabot.yml`): one pull request for the npm minor and patch updates, one for the
GitHub Actions updates, and one alone for `swagger-ui-dist` (see [API docs](api.md#api-docs)). It
proposes no npm major update: each one goes through its own ticket.

## Uptime monitor

GitHub runs few of the scheduled live checks: from 2026-11-23 to 2026-12-04, 34 gaps between two
runs exceeded 2 hours, the longest 17.7 hours. [Better Stack Uptime][better-stack-uptime], on its
free plan, watches the site instead, with two monitors:

| Monitor | Request | Up when |
| --- | --- | --- |
| Puissance 4 accueil | `GET https://connect-four.issoufi.fr/` | it answers 2xx |
| Puissance 4 Worker | `GET https://connect-four.issoufi.fr/game/<64 zeros>/status` | it answers `404` |

- each one checks every 3 minutes, from Europe, North America, Asia and Australia;
- the Worker monitor asks the status of the id made of 64 zeros, as the files-only live check does:
  the request reaches a real `Game` Durable Object, whose empty storage answers the 404, and
  writes nothing; a broken backend answers 500 and opens an incident;
- it checks the status code only, not the body: the live check reads the `game_not_found` code;
- an incident e-mails the owner of the Better Stack account, and closes after 3 minutes up;
- the public status page, <https://issoufi-fr.betteruptime.com/>, shows both monitors and their
  history, next to the other site of the owner;
- the monitors live in the Better Stack account of the owner, not in this repository: a change
  of a route that they request needs a change in its dashboard;
- the live check keeps the deeper checks: every file of the pages, and the daily game.

[better-stack-uptime]: https://betterstack.com/uptime

## Commit messages

Every new commit follows [Conventional Commits](https://www.conventionalcommits.org/). The commit
of a ticket names it in a trailer:

```text
feat: add a New game button

Refs: C4-14
Co-Authored-By: …
```

- The `Refs: C4-<n>` trailer is allowed, not required: a commit that belongs to no ticket, such
  as `docs: fix a typo`, has none. When there is one, it sits in the last paragraph, with no
  blank line before `Co-Authored-By:`.
- commitlint checks each commit in the `commit-msg` Git hook, and in the CI. The CI also checks
  the title of a pull request with the same rules, unless a bot opened it.
- Merge commits and the commits of Dependabot and release-please are not checked.
- `pnpm install` sets up the hooks with Husky. On a branch named after a ticket, such as `C4-20`,
  the `prepare-commit-msg` hook adds `Refs: C4-20` to a message that has no `Refs:` line yet.

## License

See [License](../README.md#license) in the README.
