# Online play: technical proposal

A proposal for the tickets of online play, from [the screens of the
mockups](ai-workflow/design.md#the-number-of-a-screen). Each ticket that adopts a part of it
records the decision in `docs/decisions/`, with the options it turned down, as for every choice of
this repository. Where a ticket finds a better way, it says so in its decision and updates this
page.

## What stays

- The local game keeps its API (`POST /game`, `GET /game/{gameId}/status`,
  `POST /game/{gameId}/play`), its `Game` Durable Object and its tests. The redesign changes its
  look, not its contract.
- The engine of `app/` stays free of the web: online play calls it as the local game does.
- No new service and no paid plan: Workers, Durable Objects with SQLite, WebSockets and the rate
  limit binding are all on the Workers Free plan.

## Pages

The site becomes a few static pages, served by Workers Static Assets as today, with no build
step:

| Path | File | Screens |
| --- | --- | --- |
| `/` | `public/index.html` | 07 home, 14 and 15 rules, 21 computer setup |
| `/local` | `public/local.html` | 01 to 05, the local game |
| `/online/new` | `public/play.html`, served by the Worker | 09 invite (it creates the game when it opens) |
| `/code` | `public/code.html` | 19 join by code |
| `/p/{code}` | `public/play.html`, served by the Worker | 08 join, 09 invite, 10 to 13, 16 to 18, 20 |
| `/computer` | `public/computer.html` | 22 to 24, the game against the computer, and 21 when « Changer de niveau » opens the setup ([computer-player.md](computer-player.md)) |

Workers Static Assets serves `index.html` at `/`, `local.html` at `/local`, `code.html` at
`/code` and `computer.html` at `/computer` by itself, as decision 0014 records for the first
three. `/online/new` and `/p/{code}` have no file of their own: the Worker answers both with
`play.html`, through an `ASSETS` binding (`"binding": "ASSETS"` in the `assets` block of
`wrangler.jsonc`), as decision 0013 records.
`play.html` reads the path: at `/online/new` it creates the game, then replaces the address with
`/p/{code}`, so a reload finds the game instead of creating another one; at `/p/{code}` it reads
the code.

`/` turns from the game into the home page, so `scripts/live-check.sh` and `index.test.js` follow
the new pages, and the `404` page links to `/` and `/local`.

The scripts keep the layout of decision 0010 (ES modules, no bundler). The page of online games
([#158](https://github.com/AIssoufi/connect-four/issues/158)) added its modules beside the
others, `play.js` as its entry, and the home page
([#159](https://github.com/AIssoufi/connect-four/issues/159)) kept that layout rather than the
folders first proposed here: every file sits at the root of `public/`, and the game against the
computer adds its own the same way.

```text
public/
  tokens.css, style.css         the tokens, then the shared rules
  home.css, online.css, ...     the rules of one page or one dialog
  fonts/                        the self-hosted fonts
  index.html, local.html, ...   the pages
  home.js, main.js, play.js...  the entry module of each page, main.js for the local game
  board.js, status.js, ...      the modules that the pages share
```

## Short codes and online games

An online game lives in a Durable Object of a new class, `OnlineGame`, bound as `ONLINE_GAMES`
and added by a new migration (`{ "tag": "v2", "new_sqlite_classes": ["OnlineGame"] }`). Its
name is its code: `ONLINE_GAMES.idFromName(code)` finds it, so no table maps the codes to the
games.

- **Code**: 6 characters from `23456789ABCDEFGHJKMNPQRSTUVWXYZ` (no `0`, `O`, `1`, `I` or `L`,
  which read alike), drawn with `crypto.getRandomValues`. That makes about 887 million codes.
  The client upper-cases what the player types.
- **Creation**: the Worker draws a code and asks its object to start. An object that already
  holds a game refuses; the Worker draws again, 5 times at most.
- **Expiry**: as the local games, 7 days after the last move, with the alarm of the object. An
  expired code reads as a game that does not exist (screen 20).
- **Rate limit**: `POST /online` counts against `GAME_START_LIMITER`, with `POST /game`.

## Seats

A seat is a color held by a player. Each seat has a **seat key**: 32 random bytes in base64url,
which the server gives once, to the player who takes the seat. The object keeps only its SHA-256
hash.

- The host takes red when creating the game: red starts.
- The guest takes yellow when joining. A third visitor finds the game full (screen 20).
- The client keeps its key in `localStorage`, under the code of the game, so a reload or a lost
  connection gets the seat back (screen 13).
- A move without the key of the seat whose turn it is is refused. This is what stops anyone with
  the link from playing for someone else, the main change from the local game, where the client
  names the player of each move.

## HTTP routes

| Route | Body | Answer |
| --- | --- | --- |
| `POST /online` | `{ "nickname": "Issoufi" }`, nickname optional | `201 { "code", "seat": "red", "seatKey" }` |
| `GET /online/{code}` | | `200 { "code", "state", "players": { "red": { "nickname", "online" }, "yellow": null } }`, for screen 08 |
| `POST /online/{code}/join` | `{ "nickname": "Karim" }` | `200 { "seat": "yellow", "seatKey" }`, `409 game_full`, `404 game_not_found` |
| `GET /online/{code}/live` | WebSocket upgrade | `101`, then the messages below |

Errors keep the format of the local API: `{ "code": "...", "message": "..." }`, each new code
listed in `public/api/v1/openapi.yaml`, which also documents these routes. The WebSocket
messages are documented in `docs/online-protocol.md`, which the server ticket writes.

The Express app cannot take a WebSocket upgrade through `httpServerHandler`. The default export
of `index.js` checks first for `GET /online/{code}/live` with `Upgrade: websocket`, and passes
that request to the object with `stub.fetch(request)`; every other request goes to Express as
today.

## Live messages

JSON text messages. The first message from the client must be `hello`; the server closes a
socket that sends anything else first, or a wrong key, with the close code `4001`.

From the client:

| Message | When |
| --- | --- |
| `{ "type": "hello", "seatKey": "..." }` | right after the socket opens |
| `{ "type": "aim", "column": 3 }` or `"column": null` | the player hovers or leaves a column; at most one every 100 ms, only on change |
| `{ "type": "play", "column": 3 }` | a move |
| `{ "type": "rematch", "action": "offer" \| "accept" \| "decline" \| "cancel" }` | screens 12 and 16 |
| `{ "type": "quit" }` | screen 18 confirmed, or « Annuler » on the invitation (screen 9) |

From the server:

| Message | When |
| --- | --- |
| `{ "type": "state", "you": "red", "game": { ... }, "players": { ... }, "score": { "red": 0, "yellow": 1 }, "round": 1, "rematch": { "offeredBy": null } }` | after `hello`, and after every change: a move, a join, a presence change, a new round, a quit |
| `{ "type": "aim", "seat": "yellow", "column": 3 }` | the opponent's aim, sent to the other seat only |
| `{ "type": "rematch", "status": "offered" \| "declined" \| "cancelled", "by": "red" }` | the rematch steps |
| `{ "type": "error", "code": "not_your_turn" }` | a refused message; the codes of the local API, plus `seat_key_invalid` |

`game` has the shape of the status of the local API (`board`, `state`, `winner`,
`winningCells`, ...), plus `"endReason": "alignment" | "draw" | "forfeit"`.

- **Presence**: the object uses the
  [WebSocket Hibernation API](https://developers.cloudflare.com/durable-objects/best-practices/websockets/):
  `ctx.acceptWebSocket(ws, [seat])`, the seat in the socket's attachment, and
  `ctx.setWebSocketAutoResponse` for the pings. A seat is online while one of its sockets is
  open; `webSocketClose` and `webSocketError` send the new presence to the other seat. The
  client pings every 20 seconds and reconnects with a growing delay: 1, 2, 4, then 8 seconds.
- **Rematch**: once both seats agree, the object starts the next round on the same code, colors
  swapped (the guest plays red and starts), and adds the result to the score. It swaps the seats
  of its record, keys and wins included, and each socket keeps the round it opened in, so its
  seat in this round flips once per round since; the pending offer goes in the `state`, for a
  page opened again
  ([decisions/0016](decisions/0016-swap-the-seats-for-a-rematch-on-the-same-code.md)).
- **Quit**: « Quitter » in the header asks first (screen 18), and leads home without asking
  once the round is over. The other seat wins the round by
  forfeit (`endReason: "forfeit"`, screen 17), which its score counts, and the game takes no
  more moves nor rematch. The quitter's key stops working, and the sockets of their other tabs
  close with `4001 seat_quit`
  ([decisions/0017](decisions/0017-end-an-online-game-that-a-player-quits-by-forfeit.md)).
- **Cancel**: « Annuler » on the invitation sends the same `quit`. Before the guest joins, the
  object deletes the game, and its code reads as a game that does not exist (screen 20)
  ([decisions/0030](decisions/0030-delete-an-online-game-that-its-host-cancels.md)).
- **Cost**: between moves, the object sleeps and is not billed for its time. Incoming WebSocket
  messages count as one request for 20, which is why the client sends `aim` only on change.

## Security

- The Content-Security-Policy of `public/_headers` allows the WebSocket: `connect-src 'self'`
  covers `wss:` on the same host in current browsers. Write it out in the policy anyway, so the
  intent reads in the file.
- A nickname is text: trimmed, 1 to 20 characters, control characters removed, and always shown
  with `textContent`, never as HTML.
- Seat keys never go in a URL or a log: they travel in a request body or the `hello` message.
- A code is guessable by trying, but only joins a game that has a free seat, and the start rate
  limit slows down the trying.

## Tests

- The object, with a fake storage and fake sockets, as `worker/testDoubles.js` does for `Game`:
  joining, the seat keys, turns, aim, presence, rematch, forfeit and expiry.
- The routes, through the Express app, and the upgrade path through `index.js`.
- The whole Worker in `index.test.js`: two WebSocket clients play a game to a win, then a
  rematch.
- The pages in jsdom with a fake WebSocket, as `public/main.test.js` does with a fake `fetch`.
