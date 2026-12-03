# Online game protocol

An online game lets two players play one game of Connect Four from two devices. The HTTP routes
of `/online` create it, describe it and join it; `public/api/v1/openapi.yaml` documents them.
The moves then go through a WebSocket, the live socket, which this file describes.

## Seats and keys

1. The host creates the game with `POST /online` and an optional `{ "nickname": "Ada" }`. The
   answer `201 { "code": "K7M2QX", "seat": "red", "seatKey": "..." }` gives the code of the game
   and the key of the red seat, which plays first.
2. The host shares the code. The guest reads the game with `GET /online/{code}`, then joins it
   with `POST /online/{code}/join`, which answers `200 { "seat": "yellow", "seatKey": "..." }`,
   or `409 game_full` once a guest took the seat.
3. Each player opens the live socket and proves their seat with its key.

The code holds 6 characters of `23456789ABCDEFGHJKMNPQRSTUVWXYZ`, without `0`, `O`, `1`, `I` and
`L`, which read alike; its letters may come in lower case. A seat key is 32 random bytes in
base64url. Only its player receives it, once, in an answer that the caches may not keep: the
server keeps its SHA-256 hash alone, and never sends it again. A client keeps it, such as in
`localStorage`, to come back to its seat after a reload.

The live socket checks no cookie and no origin: the key alone gives a seat, so a page of another
site that opens the socket gets no seat without it.

## The live socket

Open `GET /online/{code}/live` with a WebSocket, such as
`new WebSocket('wss://connect-four.issoufi.fr/online/K7M2QX/live')`. A code that no game has gets
`404` instead of the upgrade, and a `GET` without `Upgrade: websocket` gets
`426 upgrade_required`.

Every message is a JSON object, sent as text, with a `type`.

### From the client

| Type | Fields | When |
| --- | --- | --- |
| `hello` | `seatKey` | First, once. The server closes the socket on any other first message. |
| `aim` | `column`: 1 to 7, or `null` | The player moves over a column, or leaves the board. |
| `play` | `column`: 1 to 7 | The player drops a token. |

`{"type":"ping"}`, written exactly so, gets `{"type":"pong"}`: the runtime answers it without
waking the game, so a client may send it every 30 seconds to keep a socket open.

### From the server

| Type | Fields | When |
| --- | --- | --- |
| `state` | `you`, `game`, `players`, `score`, `round` | After a `hello`, and after each change. |
| `aim` | `seat`, `column` | The opponent, whose turn it is, aims at a column. |
| `error` | `code` | A message is refused. The game does not change. |

- `you` is the seat of the socket: `red` or `yellow`.
- `game` is the game as `GET /game/{gameId}/status` gives it, without the `id`, plus
  `endReason`: `alignment`, `draw`, or `null` while the round goes on.
- `players` gives each seat `{ "nickname": "Ada", "online": true }`, its nickname (`null`
  without one) and whether it has a live socket open; `yellow` is `null` until the guest joins.
- `score` counts the rounds that each seat won: `{ "red": 0, "yellow": 0 }`.
- `round` is the number of the round, 1 for now.

A `state` goes to every socket of both seats after:

- a `hello` that brings a seat online, that is, its first socket;
- the join of the guest, which the host sees offline until their `hello`;
- a move;
- the close of the last socket of a seat, which then shows offline.

A second socket of a seat already online, such as a second tab, gets the `state` alone.

An `aim` is sent only to the other seat, and only while the sender plays next: an aim out of
turn, or before the guest joins, is dropped without an error.

### Errors

An `error` carries a code of the HTTP API (see `ClientError` in the OpenAPI document) or one of
the live socket alone:

| Code | Why |
| --- | --- |
| `invalid_message` | The message is not a JSON object with a known `type`, or a second `hello`. |
| `waiting_for_opponent` | A `play` before the guest joins. |
| `invalid_column` | The `column` of an `aim` or a `play` is not an integer from 1 to 7. |
| `not_your_turn` | A `play` of the seat that does not play next. |
| `column_full` | The column holds 6 tokens. |
| `game_over` | The round is won or a draw. |

### Close codes

| Code | Reason | Why |
| --- | --- | --- |
| `4001` | `hello_required` | The first message is not a `hello`. |
| `4001` | `seat_key_invalid` | The `hello` gives no key of a seat of this game. |
| `4004` | `game_not_found` | The game was deleted, 7 days after its last change. |

A client should not open the socket again after `4001` or `4004`. After any other close, such as
a network failure, it may open it again and send its `hello`: the game kept every move.

## Example

```text
host  → POST /online {"nickname":"Ada"}
      ← 201 {"code":"K7M2QX","seat":"red","seatKey":"<red key>"}
host  ⇢ {"type":"hello","seatKey":"<red key>"}
      ⇠ {"type":"state","you":"red","players":{"red":{"nickname":"Ada",...},"yellow":null},...}
guest → POST /online/K7M2QX/join {"nickname":"Grace"}
      ← 200 {"seat":"yellow","seatKey":"<yellow key>"}
host  ⇠ {"type":"state",...,"players":{...,"yellow":{"nickname":"Grace","online":false}},...}
guest ⇢ {"type":"hello","seatKey":"<yellow key>"}
both  ⇠ {"type":"state",...,"players":{...,"yellow":{"nickname":"Grace","online":true}},...}
host  ⇢ {"type":"aim","column":4}
guest ⇠ {"type":"aim","seat":"red","column":4}
host  ⇢ {"type":"play","column":4}
both  ⇠ {"type":"state",...,"game":{...,"lastPlayerWhoPlayed":"red",...}}
```

## Where it lives

- `worker/OnlineGame.js`: the Durable Object of a game, named by its code, which holds the
  live sockets with the hibernation API and deletes the game 7 days after its last change.
- `worker/StoredOnlineGame.js`: the seats, the hashes of their keys and the moves, saved in the
  storage of the Durable Object.
- `worker/liveRoom.js`: the messages of the live sockets.
- `worker/liveRequest.js`: sends the upgrades of `index.js` to the Durable Object, before
  Express.
- `routes/online.js`: the HTTP routes.

[decisions/0012](decisions/0012-play-online-through-one-durable-object-per-code.md) explains
these choices.
