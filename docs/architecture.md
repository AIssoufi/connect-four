# Architecture

[Back to the README](../README.md)

Puissance 4 runs on Cloudflare: a Worker serves the pages and the API, and each game lives in its
own Durable Object. The browser does the rest, the computer player included. There is no other
server, no database to run, and no build step.

- [Overview](#overview)
- [A move in a game on one screen](#a-move-in-a-game-on-one-screen)
- [An online game](#an-online-game)
- [The computer player](#the-computer-player)
- [The front end](#the-front-end)
- [Security](#security)
- [Cost](#cost)
- [Decisions](#decisions)

## Overview

```mermaid
flowchart TB
  subgraph Browser
    P["Pages<br/>index, local, computer, play, code"]
    W["Computer player<br/>Web Worker"]
  end
  subgraph Worker["Cloudflare Worker"]
    A["Static assets<br/>public/"]
    E["Express 5 API<br/>/game, /online"]
    U["WebSocket upgrade<br/>/online/{code}/live"]
  end
  G[("Game<br/>one per local game")]
  O[("OnlineGame<br/>one per code")]
  R["Rate limit"]
  P --> A
  P -- HTTP --> E
  P <-- WebSocket --> U
  P <--> W
  E --> G
  E --> O
  U --> O
  E --> R
```

| Piece | Where | Its job |
| --- | --- | --- |
| Engine | `app/` | The rules: moves, wins, draws. No HTTP, no storage. |
| API | `routes/`, `index.js` | Validates requests, applies the rate limit, calls the right object. |
| `Game` | `worker/` | One local game: its moves, played one at a time, saved in SQLite. |
| `OnlineGame` | `worker/` | One online game, named by its code: the seats, the live sockets, the rounds and the score. |
| `ErrorLog` | `worker/` | Writes the unexpected errors in the logs of the host, without the request. |
| Pages | `public/` | HTML, CSS and ES modules, loaded as they are. |
| Computer player | `public/` | A search in a Web Worker, which plays through the API. |

## A move in a game on one screen

```mermaid
sequenceDiagram
  participant B as Browser
  participant W as Worker (Express)
  participant G as Game (Durable Object)
  B->>W: POST /game/{gameId}/play { playerId, column }
  W->>G: play({ playerId, column })
  G->>G: engine checks and applies the move
  G-->>W: new status
  W-->>B: 200 { board, state, winner, ... }
```

The object runs one request at a time, so two quick moves never clash. Its alarm deletes it
7 days after its start or its last move.

## An online game

```mermaid
sequenceDiagram
  participant H as Host
  participant W as Worker
  participant O as OnlineGame "7KQ4M2"
  participant G as Guest
  H->>W: POST /online { nickname }
  W->>O: create { code, nickname }, a code drawn at random
  W-->>H: { code, seat: red, seatKey }
  G->>W: POST /online/7KQ4M2/join { nickname }
  W->>O: join { nickname }
  W-->>G: { seat: yellow, seatKey }
  H->>O: WebSocket, hello { seatKey }
  G->>O: WebSocket, hello { seatKey }
  O-->>H: state
  O-->>G: state
  H->>O: aim { column: 4 }
  O-->>G: aim { seat: red, column: 4 }
  H->>O: play { column: 4 }
  O-->>H: state
  O-->>G: state
```

- **The code is the name of the object**, so no table maps codes to games: [decision
  0012](decisions/0012-play-online-through-one-durable-object-per-code.md). A code that is taken
  is drawn again. The host plays red and starts.
- **Seat keys**: 32 random bytes, given once to the player who takes the seat; the object keeps
  only their hash. A move needs the key of the seat whose turn it is.
- **Hibernation**: between messages the object sleeps and is not billed. Presence comes from the
  sockets that are open, so a player who drops shows « Hors ligne » to the other.
- **Rematch and quit**: [the rematch swaps the seats on the same
  code](decisions/0016-swap-the-seats-for-a-rematch-on-the-same-code.md); [a player who quits loses
  by forfeit](decisions/0017-end-an-online-game-that-a-player-quits-by-forfeit.md).
- The messages are listed in [online-protocol.md](online-protocol.md), the routes in the
  [OpenAPI document](https://connect-four.issoufi.fr/api/v1/).

## The computer player

```mermaid
sequenceDiagram
  participant P as Page
  participant S as Search (Web Worker)
  participant W as Worker (API)
  P->>W: POST /game/{gameId}/play (your move)
  W-->>P: status
  P->>S: board, color, level
  S-->>P: column
  Note over P: at least 500 ms after your token landed
  P->>W: POST /game/{gameId}/play (computer's move)
  W-->>P: status
```

- **In the browser, not the Worker**: the free plan gives a request about 10 ms of CPU, too little
  for a search of a second.
- **Negamax with alpha-beta pruning** on bitboards, center columns first, a transposition table and
  iterative deepening under a time budget. « Facile » looks 2 plies ahead and, 1 time in 3, plays
  at random a move that does not lose at once; « Moyen » looks 6 plies ahead; « Difficile »
  searches deeper and deeper for 900 ms, at least 10 plies. Each level plays one of the columns
  close to its best one, so two games rarely repeat
  ([decision 0019](decisions/0019-search-the-computer-moves-in-a-web-worker.md)).
- **The server stays the referee**: the computer's moves go through the same API as a second
  player's.
- A match of 20 games in the tests checks that the hard level beats the easy one.

## The front end

- **No framework, no bundler**: ES modules loaded by the browser, a choice recorded in
  [decision 0010](decisions/0010-split-the-page-script-into-es-modules-without-a-build-step.md).
- **Pages**, each a file of `public/`: `/` is `index.html`, the home page; `/local` is
  `local.html`; `/computer` is `computer.html`; `/code` is `code.html`; `/online/new` and
  `/p/{code}` are both `play.html`, which the Worker serves at the two paths
  ([decision 0013](decisions/0013-serve-the-online-page-from-one-file-at-two-paths.md));
  `/privacy` is `privacy.html`, what the site keeps; and `/api/v1/` is `api/v1/index.html`, the
  API docs.
- **Design tokens** in `public/tokens.css`, self-hosted fonts in `public/fonts/`; every screen was
  drawn first ([Design](ai-workflow/design.md)).
- **State**: the server is the source of truth; the page keeps only the seat key, the nickname and
  the settings of the computer, in `localStorage`, and the score against the computer, in
  `sessionStorage` until the tab closes.

## Data kept

`public/privacy.html` tells the players this in French. A change to a line of these tables changes
the page in the same pull request.

On the server:

| Data | Until | Where in the code |
| --- | --- | --- |
| Online game: its moves, the rounds won, both nicknames, and a hash of the key of each seat | 7 days after the last action: create, join, play, offer, answer or cancel a rematch, quit before the end of a round | `worker/StoredOnlineGame.js`, `GAME_TTL_MS` |
| Local or computer game: its moves | 7 days after its start or its last move | `worker/Game.js`, `GAME_TTL_MS` |
| Logs of the host: the errors alone | 7 days at most | [Logs](deployment.md#logs) |

Both nicknames are in the state of the game, which anyone who has its code can read. The IP address
is the key of the start rate limit (`GAME_START_LIMITER`), and the application saves it nowhere.

In the browser:

| Data | Until | Where in the code |
| --- | --- | --- |
| Nickname | No end date | `localStorage`, `public/seat-store.js` |
| Last settings against the computer | No end date | `localStorage`, `public/computer-settings.js` |
| Seat of each online game, with its key | The player quits before the end of a round or cancels the invitation, or the page says that the game is no longer available; otherwise no end date | `localStorage`, `public/seat-store.js` |
| Score against the computer | The tab closes | `sessionStorage`, `public/computer-settings.js` |

The site sets no cookie and measures no audience. Only the API docs load files from another company:
Swagger UI, from jsDelivr.

## Security

- **Content Security Policy** limited to the site itself: scripts, styles, fonts, sockets and
  workers. Only the API docs load Swagger UI from jsDelivr.
- **HTTPS only**: Strict-Transport-Security keeps browsers on HTTPS for a year.
- **Moves checked on the server**, local, online and against the computer alike.
- **Rate limit** on new games per network: 20 a minute for each IPv4 address or IPv6 /64 prefix,
  counting the local games started and the online games created or joined.
- **Nicknames** trimmed, without control characters, limited to 20 characters, and always shown
  as text, never as HTML.
- Seat keys never appear in a URL or a log.

## Cost

Everything runs on the Cloudflare Workers free plan: 100,000 requests a day to the Worker, at
10 ms of CPU each, and 100,000 to the Durable Objects, with 13,000 GB-s of their time and 5 GB of
SQLite storage; the files of `public/` are served free and without limit. A game that sits idle
costs nothing, and the computer costs nothing to the site, since it thinks in the player's
browser.

## Decisions

The records that shaped this architecture, in [decisions/](decisions/):

| # | Decision |
| --- | --- |
| [0002](decisions/0002-host-on-a-cloudflare-worker-with-durable-objects.md) | Host the game on a Cloudflare Worker, with one Durable Object per game |
| [0005](decisions/0005-serve-the-game-from-an-express-4-api-and-a-static-page.md) | Serve the game from an Express 4 API and a static page: the plain page still stands |
| [0010](decisions/0010-split-the-page-script-into-es-modules-without-a-build-step.md) | Split the page script into ES modules, without a build step |
| [0012](decisions/0012-play-online-through-one-durable-object-per-code.md) | Play online through one Durable Object per code |
| [0013](decisions/0013-serve-the-online-page-from-one-file-at-two-paths.md) | Serve the online page from one file at two paths |
| [0014](decisions/0014-type-the-code-in-one-field-drawn-as-six-tiles.md) | Type the code in one field drawn as six tiles |
| [0015](decisions/0015-build-the-rules-dialog-from-one-module.md) | Build the rules dialog from one module |
| [0016](decisions/0016-swap-the-seats-for-a-rematch-on-the-same-code.md) | Swap the seats for a rematch on the same code |
| [0017](decisions/0017-end-an-online-game-that-a-player-quits-by-forfeit.md) | End an online game that a player quits by forfeit |
| [0019](decisions/0019-search-the-computer-moves-in-a-web-worker.md) | Search the computer's moves in a Web Worker |
| [0022](decisions/0022-build-the-header-of-every-page-from-one-module.md) | Build the header of every page from one module |
| [0028](decisions/0028-write-the-footer-in-each-page-and-check-it-with-a-test.md) | Write the footer in each page and check it with a test |
