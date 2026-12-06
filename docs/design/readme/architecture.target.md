<!--
Target of docs/architecture.md, designed by the owner on 2026-12-05. The agent copies it to
docs/architecture.md and makes every name, path, route, message and figure match the code and the
decisions: this page describes the system as it is, and links to the decisions for the why.
Placeholders are in [BRACKETS]. Links are relative to docs/.
-->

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
| Pages | `public/` | HTML, CSS and ES modules, loaded as they are. |
| Computer player | `public/` | A search in a Web Worker, which plays through the API. |

## A move in a game on one screen

```mermaid
sequenceDiagram
  participant B as Browser
  participant W as Worker (Express)
  participant G as Game (Durable Object)
  B->>W: POST /game/{id}/play { player, column }
  W->>G: play(player, column)
  G->>G: engine checks and applies the move
  G-->>W: new status
  W-->>B: 200 { board, state, winner, ... }
```

The object runs one request at a time, so two quick moves never clash. Its alarm deletes it
7 days after the last move.

## An online game

```mermaid
sequenceDiagram
  participant H as Host
  participant W as Worker
  participant O as OnlineGame "7KQ4M2"
  participant G as Guest
  H->>W: POST /online { nickname }
  W->>O: start (code drawn at random)
  W-->>H: { code, seat: red, seatKey }
  G->>W: POST /online/7KQ4M2/join { nickname }
  W->>O: join
  W-->>G: { seat: yellow, seatKey }
  H->>O: WebSocket, hello { seatKey }
  G->>O: WebSocket, hello { seatKey }
  O-->>H: state
  O-->>G: state
  G->>O: aim { column: 3 }
  O-->>H: aim { seat: yellow, column: 3 }
  G->>O: play { column: 3 }
  O-->>H: state
  O-->>G: state
```

- **The code is the name of the object**, so no table maps codes to games. [Decision [N]](decisions/).
- **Seat keys**: 32 random bytes, given once to the player who takes the seat; the object keeps
  only their hash. A move needs the key of the seat whose turn it is.
- **Hibernation**: between messages the object sleeps and is not billed. Presence comes from the
  sockets that are open, so a player who drops shows « Hors ligne » to the other.
- **Rematch and quit**: [the rematch swaps the seats on the same code](decisions/[0016]); [a player
  who quits loses by forfeit](decisions/[0017]).
- The messages are listed in [online-protocol.md](online-protocol.md), the routes in the
  [OpenAPI document](https://connect-four.issoufi.fr/api/v1/).

## The computer player

```mermaid
sequenceDiagram
  participant P as Page
  participant S as Search (Web Worker)
  participant W as Worker (API)
  P->>W: POST /game/{id}/play (your move)
  W-->>P: status
  P->>S: board, color, level
  S-->>P: column
  Note over P: at least 500 ms after your token landed
  P->>W: POST /game/{id}/play (computer's move)
  W-->>P: status
```

- **In the browser, not the Worker**: the free plan gives a request about 10 ms of CPU, too little
  for a search of a second.
- **Negamax with alpha-beta pruning** on bitboards, center columns first, a transposition table and
  iterative deepening under a time budget. [LEVELS: depth or time of each level, as coded].
- **The server stays the referee**: the computer's moves go through the same API as a second
  player's.
- A match of 20 games in the tests checks that the hard level beats the easy one.

## The front end

- **No framework, no bundler**: ES modules loaded by the browser, a choice recorded in
  [decision 0010](decisions/0010-split-the-page-script-into-es-modules-without-a-build-step.md).
- **Pages**: [PAGES: each path and its file, as served].
- **Design tokens** in `public/tokens.css`, self-hosted fonts in `public/fonts/`; every screen was
  drawn first, in [design/](design/README.md).
- **State**: the server is the source of truth; the page keeps only the seat key, the nickname and
  the settings of the computer, in `localStorage`.

## Security

- **Content Security Policy** limited to the site itself: scripts, styles, fonts, sockets and
  workers.
- **Moves checked on the server**, local, online and against the computer alike.
- **Rate limit** on new games per network. [RATE: the limit as configured].
- **Nicknames** trimmed, limited, and always shown as text, never as HTML.
- Seat keys never appear in a URL or a log.

## Cost

Everything runs on the Cloudflare Workers free plan: [FREE PLAN FIGURES used by the project, from
docs/evolution.md or the decisions]. A game that sits idle costs nothing, and the computer costs
nothing to the site, since it thinks in the player's browser.

## Decisions

The records that shaped this architecture, in [decisions/](decisions/):

| # | Decision |
| --- | --- |
| [N] | [TITLE] |

[The agent lists here the decisions about the stack, the Durable Objects, online play, the pages
and the computer player, one line each.]
