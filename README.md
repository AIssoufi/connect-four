# Connect Four

A two-player Connect Four game in the browser, played through a small REST API that runs on a
Cloudflare Worker.

- Play it: <https://connect-four.issoufi.fr>
- API docs: <https://connect-four.issoufi.fr/api/v1/>

![A game in progress: the move number and whose turn it is above the row of columns to play, the yellow token over the column under the mouse, red tokens marked with a dot and yellow tokens marked with a ring on the dark board, and on each side the card of a player with the tokens left](docs/screenshot.png)

## How to play

The home page offers the two ways to play: « À distance », from two devices (see
[Play online](#play-online)), and « Sur cet écran », the game at `/local`. It also keeps on the
device the nickname typed there, for the next online game.

At `/local`, two players share the same screen and take turns, red first. Click one of the
seven dashed circles above the board to drop a token of the current player in that column: it
falls to the lowest free cell. The first player who aligns four tokens, in a row, a column or a
diagonal, wins. When the 42 cells are full with no alignment, the game is a draw.

Above the board, the page numbers the move and says whose turn it is, then who won, with the
line of four tokens, or that the game is a draw. A card for each player shows the tokens left and
whose turn it is. A banner shows why a move cannot be played, such as a full column, whose
circle is grayed out, or a game that is over, and offers the next step: a new game, or sending
the request again when the server could not be reached. Each visitor plays their own game: the
Nouvelle partie button, the Rejouer button once the game is over, or reloading the page, starts
a new one.

With a mouse or the keyboard, the token of the player to play shows over the column aimed at,
and a dashed ring marks the cell where it would land. The tokens fall into their cell, and the
four winning tokens light up one after the other, unless the system asks for reduced motion.

« Règles » in the header of the game, or « Première fois ? Voir comment jouer » on the home page,
opens the rules: three steps, each drawn on a small board, with the keys of the game. A phone
shows them one at a time in a sheet at the bottom of the screen, with « Passer » and « Suivant ».
« Fermer », Escape, « C’est parti » or a click beside the dialog closes it, and the focus goes
back to the control that opened it.

The page can also be played on a phone, with the keyboard alone and with a screen reader:

- It fits a phone screen of 360 px wide, and a laptop screen keeps the whole board in view.
- Keyboard: Tab reaches the columns, the left and right arrows, Home and End move between them,
  and Enter or Space drops a token.
- Screen readers announce each column and each cell of the board, such as "Ligne 3, colonne 2 :
  rouge", and read whose turn it is and the messages as they change.
- A dot marks the red tokens and a ring the yellow ones, so they are told apart without color.
- After a win, a white ring around the tokens shows the line that won, and the status names its
  cells, such as "Rouge a gagné : ligne 3 colonne 1, ligne 4 colonne 1, ligne 5 colonne 1 et
  ligne 6 colonne 1."
- Screen readers then add "jeton gagnant" to the label of each of those tokens.

## Play online

Two players can also play from two devices. « Créer une partie » on the home page opens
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
- On a touch screen, a first tap on a column aims at it, and a second one drops the token.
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
- « Quitter la partie » in the header asks first, in a dialog or a bottom sheet on a phone.
  « Quitter » leads home, and the other player wins the round by forfeit, which the score
  counts: their page says so, and offers « Nouvelle partie à distance ». The game then takes no
  more moves, and the key of the player who quit no longer opens it.
- « Règles » in the header opens the rules, as in the local game.
- The keyboard and screen readers play as in the local game, and screen readers announce each
  step of the rematch.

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
- [Vitest](https://vitest.dev/) runs the tests, ESLint 10 and Redocly CLI lint the code and the
  OpenAPI document, and GitHub Actions runs them on every pull request.
- [pnpm 12](https://pnpm.io/) installs the dependencies.

[docs/decisions/](docs/decisions/) records why, one decision per file.

## API docs

`/api/v1/` shows the docs of the API with Swagger UI, from the OpenAPI 3.1 document
`public/api/v1/openapi.yaml`. Keep that document in step with the routes of `routes/index.js` and
`routes/online.js`.

The page loads Swagger UI from jsDelivr, at the version of the `swagger-ui-dist` devDependency of
`package.json`, which Dependabot bumps in a pull request of its own. That pull request fails
`index.test.js` until the two links of `public/api/v1/index.html` take the new version and the
SRI hashes of its files.

## Game API

- `POST /game` starts a game. It returns `201` with the game, whose `id` the other routes take,
  and a `Location` header to read it. Each client network may start 20 games a minute: beyond, it
  returns `429 { "code": "too_many_starts", "message": "..." }`.
- `GET /game/{gameId}/status` returns the game: its `id`, the `players`, the `tokens` left,
  `lastPlayerWhoPlayed`, `winner` (`no winner` until a player aligns four tokens), `state`
  (`playing`, `won` or `draw`), the `board`, top row first, and `winningCells`: the `row` and
  `column` indexes in `board` of the tokens that won, in reading order, empty until a win.
- `POST /game/{gameId}/play` plays the move of its JSON body, `{ "playerId": "red", "column": 1 }`:
  a token of `red` or `yellow` in a column from 1 to 7. It returns the new status. A bad body or
  a move that breaks a rule (game over, not the player's turn, full column) returns
  `400 { "code": "...", "message": "..." }`, such as `column_full`, and leaves the game unchanged.

An id that no game has returns `404 { "code": "game_not_found", "message": "..." }`, and a route
that does not exist `404 { "code": "route_not_found", "message": "..." }`. A game is deleted 7
days after its start or its last move, so its id then returns `404` too. So does an id whose
percent-encoding cannot be decoded, such as `/game/%E0/status`. On a route that does not exist, a
browser, whose `Accept` prefers `text/html`, gets instead a page in French with links to the game
and to the API docs; `*/*`, JSON or no `Accept` at all keep the JSON `404`.

A route called with a method it does not serve, such as `GET /game/{gameId}/play` or
`DELETE /game`, returns `405 { "code": "method_not_allowed", "message": "..." }` with an `Allow`
header that lists its methods. `OPTIONS` on a route returns `204` with the same `Allow` header.

Every `4xx` body carries a `code` from a fixed list, for a client to test, next to a `message` in
English, which may change. The OpenAPI document lists and describes each code.

## Online game API

An online game lets two players play from two devices, each one their own color.

- `POST /online`, with an optional `{ "nickname": "Ada" }` of 1 to 20 characters, creates a game.
  It returns `201 { "code": "K7M2QX", "seat": "red", "seatKey": "..." }`: the code to share, and
  the key of the red seat, which plays first.
- `GET /online/{code}` returns the state of the game and its players, with whether each one is
  online.
- `POST /online/{code}/join` gives the yellow seat and its key to the guest, or returns
  `409 { "code": "game_full", "message": "..." }` once a guest took it.
- `GET /online/{code}/live` opens the WebSocket through which each player proves their seat with
  its key, then plays, aims and sees the moves of the other.

The code takes letters in either case. Only its player receives a seat key, once: the server
keeps its hash alone. Creating and joining count against the limit of 20 games a minute, and a
game is deleted 7 days after its creation, its join or its last move.
[docs/online-protocol.md](docs/online-protocol.md) describes the messages of the WebSocket.

## Architecture

The site is a [Cloudflare Worker](https://developers.cloudflare.com/workers/), described by
`wrangler.jsonc`:

- Cloudflare serves the files of `public/` (the page, its scripts, its stylesheets and fonts, its
  favicon and the API docs) before the Worker runs. `public/.assetsignore` keeps the tests of the
  page helpers and their helpers of `public/test-utils/` out of it.
- `public/_headers` adds security headers to these files. Its Content-Security-Policy only allows
  the site itself, its WebSocket included (`connect-src 'self'`), and forbids other sites to
  frame the pages, and `/api/v1/` has its own to load
  Swagger UI from jsDelivr. Its Strict-Transport-Security keeps browsers on HTTPS for a year, for
  this host alone. Its Permissions-Policy turns off the camera, the microphone, the geolocation,
  payments and USB, and its Cross-Origin-Opener-Policy `same-origin` keeps the pages apart from
  the windows of other sites. The answers of the Worker do not get these headers: the Express app
  sends them only `X-Content-Type-Options`, `Strict-Transport-Security`, `Permissions-Policy` and
  `Cross-Origin-Opener-Policy`, and its HTML `404` page
  (`routes/notFoundPage.js`, styled by `public/not-found.css`) the same Content-Security-Policy
  and Referrer-Policy as the files.
- The files of `public/` serve the pages by their names: `/` is `public/index.html`, the home
  page, whose `public/home.js` keeps the nickname with `public/seat-store.js` and whose
  `public/home.css` styles it; `/local` is `public/local.html`, the game on one screen; `/code`
  is `public/code.html`, whose `public/code.js` reads the code with `public/code-entry.js`, opens
  the game with `public/navigation.js`, and whose `public/code.css` draws its field as six tiles
  ([decision 0014](docs/decisions/0014-type-the-code-in-one-field-drawn-as-six-tiles.md)).
- The local game loads `public/main.js` as an ES module, which runs the game. It draws the
  board, the column buttons and the token aimed at with `public/board.js`, the status with
  `public/status.js`, the player cards with `public/players.js` and the messages with
  `public/banner.js`. It follows the column under the mouse or the keyboard focus with
  `public/aim.js`, moves the focus between the columns with `public/keyboard.js`, and calls the
  API through `public/api.js`. These modules import their rules from `public/utils.js` and the
  winning cells from `public/winning-cells.js`, write their texts with `public/texts.js` from the
  copy of `public/constants.js`, and change a text with `public/dom.js`.
- The local game and the home page build the rules dialog with `public/rules-dialog.js`, from
  the copy and the steps of `public/constants.js`, the first time that a control with
  `data-open-rules` opens it. `public/board-picture.js` draws the board of each step with the
  classes of the board of the game, and `public/rules.css` styles the dialog
  ([decision 0015](docs/decisions/0015-build-the-rules-dialog-from-one-module.md)).
- The Worker answers `/online/new` and `/p/{code}` with `public/play.html`, which it fetches from
  the files through the `ASSETS` binding (`worker/playPage.js`), so the page keeps their headers.
  The page loads `public/play.js`, which creates or joins the game with `public/online-api.js`,
  keeps the seat and the nickname in `localStorage` with `public/seat-store.js`, talks to the
  WebSocket with `public/live-client.js`, and draws its views with `public/online-views.js`, its
  player cards with `public/online-players.js` and its texts with `public/online-texts.js`. It
  reuses the board, the status, the cards, the messages and the rules dialog of the local game,
  and `public/online.css` styles its views, the end of a round, the rematch and the quit
  included. Its constants and its copy live in `public/online-constants.js`, apart from
  `public/constants.js`, so the local game loads none of its modules.
- `public/tokens.css` holds the design tokens (fonts, colors, radii, shadows, board geometry and
  motion) and `public/style.css` lays out the page from them, as described by the screens of
  [docs/design/](docs/design/README.md). The fonts are served from `public/fonts/`, under the SIL
  Open Font License.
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

[docs/decisions/0002](docs/decisions/0002-host-on-a-cloudflare-worker-with-durable-objects.md),
[docs/decisions/0012](docs/decisions/0012-play-online-through-one-durable-object-per-code.md),
[docs/decisions/0013](docs/decisions/0013-serve-the-online-page-from-one-file-at-two-paths.md),
[docs/decisions/0016](docs/decisions/0016-swap-the-seats-for-a-rematch-on-the-same-code.md)
and [docs/decisions/0017](docs/decisions/0017-end-an-online-game-that-a-player-quits-by-forfeit.md)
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

## Deploy

[Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) deploys `master` on
Cloudflare after each merge, on the custom domain `connect-four.issoufi.fr`. It installs the
dependencies with pnpm, from `pnpm-lock.yaml`, and its `PNPM_VERSION` build variable must follow
the `packageManager` field of `package.json`.

`pnpm run deploy` deploys the Worker by hand with `wrangler deploy` (`pnpm deploy` is a command of
pnpm itself). It needs a Cloudflare account that holds the `issoufi.fr` zone: log in with
`pnpm exec wrangler login`, or set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The Worker
needs no build step, no variable and no secret.

### Previews

Workers Builds deploys each push to another branch as a
[Preview](https://developers.cloudflare.com/workers/previews/), with `wrangler preview`, when
**Enable Preview Builds** is on (Settings > Build > Branch control of the Worker). Its pull
request gets:

- a `Workers Builds: connect-four` check;
- a comment with the Preview URL, `<branch>-connect-four.<subdomain>.workers.dev`, which serves
  the last commit of the branch, and the URL of each deployment.

These URLs are public and send an `X-Robots-Tag: noindex` header.

A Preview inherits none of the production bindings: the `previews` block of `wrangler.jsonc`
gives it `GAMES` and `GAME_START_LIMITER` bindings apart from those of production.

- Cloudflare gives each Preview its own Durable Object storage, so a Preview never reads or
  writes the production games.
- The limit of 20 started games a minute counts on the rate limit namespace `1002`, which all the
  Previews share, apart from the `1001` of production.

`preview_urls` turns these workers.dev URLs on. It also turns on the
[Version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/)
of the production versions, which run with the production games and limit, like the site.

`pnpm exec wrangler preview` deploys the current branch by hand, with the account of
`pnpm run deploy`, and `pnpm exec wrangler preview delete --name <branch>` deletes a Preview.
Past the limit of the plan (100 Previews on the Free plan), Cloudflare deletes the Preview
deployed to least recently.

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
- the page scripts (`public/main.test.js`, `public/play.test.js`, `public/home.test.js`,
  `public/code.test.js`), each run on the elements of its page in a
  [jsdom](https://github.com/jsdom/jsdom) document with a fake `fetch`;
- the whole Worker (`index.test.js`), run in the local Workers runtime by `createTestHarness` of
  Wrangler, with its files and its Durable Objects: two WebSocket clients play an online game to
  a win, then a rematch, and one of them quits a game that the other wins by forfeit;
- the commit message checks, which call Git.

They need Node.js 22.22.2+, 24.15+ or 26+ (the `engines` field of `package.json`): the versions
that jsdom supports. `.nvmrc` gives the version used in development and in the CI: 24, an LTS
release.

## Lint

`pnpm lint` runs both checks, and fails on any error or warning:

- `pnpm lint:js` checks every JavaScript file with ESLint 10 and its flat configuration,
  `eslint.config.js`: the recommended rules, plus the rules of Airbnb base that the code was
  written against, the layout ones from [ESLint Stylistic](https://eslint.style/). The
  scripts of `public/` are linted with the browser globals, the page ones as ES modules, and the
  other files with the Node.js ones.
- `pnpm lint:api` checks the OpenAPI document with the recommended rules of
  [Redocly CLI](https://redocly.com/docs/cli/), each warning made an error (`redocly.yaml`).
  `.redocly.lint-ignore.yaml` lists the problems ignored on purpose, each with its reason.

## Continuous integration

GitHub Actions runs `.github/workflows/ci.yml` on every pull request, every push to `master`,
and on `master` every Monday at 05:23 UTC:

- `pnpm install --frozen-lockfile`, `pnpm audit --audit-level moderate`, `pnpm lint` and
  `pnpm test` on the Node.js version of `.nvmrc`;
- `pnpm install --frozen-lockfile` and `pnpm test` on Node.js 22 and 26: the oldest major release
  that `engines` accepts and the newest one released. Dependabot does not update this matrix:
  add each new major release of Node.js to it by hand.

The audit fails the run on any advisory at or above moderate:

- it replaces the security alerts of Dependabot, which never fire here: GitHub's dependency graph
  reads only the first YAML document of `pnpm-lock.yaml`, which pnpm 12 fills with pnpm itself
  and its binaries alone;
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

- it requests the home page, the local game at `/local`, the page of a code at `/code`, the page
  of online games at `/online/new` (whose script creates the game, so the request starts none),
  the API docs and every file of this site that they load (the `src` and `href` attributes of
  the served pages, then the modules that each script imports, read from the served files;
  Swagger UI on jsDelivr is left out), then `/api/v1/openapi.yaml`, and fails when one of them
  does not answer 200;
- every day at 06:17 UTC, the full check then starts a game, reads its status and plays a first
  move;
- every hour at minutes 17 and 47, the files-only check (`--files-only`) starts no game: it
  asks the status of the id made of 64 zeros, which reaches a real `Game` Durable Object that
  holds no game, and expects the JSON 404 with the code `game_not_found`;
- a broken Durable Object backend answers 500 there and fails the check; the request writes
  nothing;
- GitHub drops or delays scheduled runs under load, hence the two hourly runs;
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
GitHub Actions updates, and one alone for `swagger-ui-dist` (see [API docs](#api-docs)). It
proposes no npm major update: each one goes through its own ticket.

## Commit messages

Every new commit follows [Conventional Commits](https://www.conventionalcommits.org/) and names
its ticket in a trailer:

```text
feat: add a New game button

Refs: C4-14
Co-Authored-By: …
```

- `Refs: C4-<n>` sits in the last paragraph, with no blank line before `Co-Authored-By:`.
- commitlint checks each commit in the `commit-msg` Git hook, and in the CI. The CI also checks
  the title of a pull request, without the trailer, unless a bot opened it.
- Merge commits and the commits of Dependabot and release-please are not checked.
- `pnpm install` sets up the hooks with Husky. On a branch named after a ticket, such as `C4-20`,
  the `prepare-commit-msg` hook adds `Refs: C4-20` to a message that has no `Refs:` line yet.

## History

[docs/evolution.md](docs/evolution.md) tells how the stack changed, with figures, and
[docs/decisions/](docs/decisions/) keeps one record per decision.
[docs/ai-workflow/](docs/ai-workflow/overview.md) explains how agents work on the project, and
with which tools.

## License

[ISC](LICENSE), copyright ADAM Issoufi.
