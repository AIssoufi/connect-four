# API

The Worker serves the game through an HTTP API, and the online games through a WebSocket as
well. [The API docs](https://connect-four.issoufi.fr/api/v1/) show its routes with Swagger UI.

## API docs

`/api/v1/` shows the docs of the API with Swagger UI, from the OpenAPI 3.1 document
`public/api/v1/openapi.yaml`. Keep that document in step with the routes of `routes/index.js` and
`routes/online.js`. The page has the header of the site, and `public/api-docs.css` gives the dark
theme of Swagger UI the colors, fonts and spacings of the game's tokens; its texts are those of
the document, in English.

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

A body must be plain UTF-8 JSON of 100 kB at most, sent with `Content-Type: application/json`.
The API refuses any other body before reading it, and leaves the game unchanged:

| Status | `code` | The body |
| --- | --- | --- |
| `413` | `body_too_large` | is larger than 100 kB. |
| `415` | `unsupported_media_type` | has another `Content-Type`, such as `text/plain`, or none. |
| `415` | `unsupported_encoding` | is compressed: a `Content-Encoding` other than `identity`. |
| `415` | `unsupported_charset` | has a charset other than UTF-8, such as `charset=latin1`. |

`POST /online` and `POST /online/{code}/join` refuse a body in the same way, before they count
the creation or the join against the limit of 20 games a minute.
[The API docs](https://connect-four.issoufi.fr/api/v1/) list every answer of each route.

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
game is deleted 7 days after its creation, its join or its last move, or as soon as its host cancels
it before the guest joins.
[docs/online-protocol.md](online-protocol.md) describes the messages of the WebSocket.
