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
| `rematch` | `action`: `offer`, `accept`, `decline` or `cancel` | A step of the rematch, once the round is over. |
| `quit` | none | The player leaves the game for good: the other seat wins by forfeit, or the game is deleted when no guest joined yet. |

`{"type":"ping"}`, written exactly so, gets `{"type":"pong"}`: the runtime answers it without
waking the game, so a client may send it every 30 seconds to keep a socket open.

### From the server

| Type | Fields | When |
| --- | --- | --- |
| `state` | `you`, `game`, `players`, `score`, `round`, `rematch` | After a `hello`, and after each change. |
| `aim` | `seat`, `column` | The opponent, whose turn it is, aims at a column. |
| `rematch` | `status`: `offered`, `declined` or `cancelled`; `by`: the seat | A seat took a step of the rematch. |
| `error` | `code` | A message is refused. The game does not change. |

- `you` is the seat of the socket: `red` or `yellow`.
- `game` is the game as `GET /game/{gameId}/status` gives it, without the `id`, plus
  `endReason`: `alignment`, `draw`, `forfeit` once a seat quit, or `null` while the round
  goes on. A forfeit is `won` by the other seat, with no `winningCells`.
- `players` gives each seat `{ "nickname": "Ada", "online": true }`, its nickname (`null`
  without one) and whether it has a live socket open; `yellow` is `null` until the guest joins.
- `score` counts the rounds that each player won, the round that just ended included, under
  their color in this round: `{ "red": 0, "yellow": 1 }`.
- `round` is the number of the round, from 1.
- `rematch` is `{ "offeredBy": "red" }` while a seat waits for the answer to its offer, and
  `{ "offeredBy": null }` otherwise, so that a page opened again shows the offer.

A `state` goes to every socket of both seats after:

- a `hello` that brings a seat online, that is, its first socket;
- the join of the guest, which the host sees offline until their `hello`;
- a move;
- the start of the next round;
- a quit;
- the close of the last socket of a seat, which then shows offline.

A second socket of a seat already online, such as a second tab, gets the `state` alone.

An `aim` is sent only to the other seat, and only while the sender plays next: an aim out of
turn, or before the guest joins, is dropped without an error.

### Rematch

Once a round is won or a draw, either seat may offer a rematch:

1. `offer` saves the offer of the seat, and a `rematch` message `offered` goes to every socket of
   both seats. The same offer again gets `offered` again.
2. The other seat answers. `accept`, or an `offer` of its own, starts the next round; `decline`
   drops the offer, and `declined` goes to both seats with `by` the seat that declined.
3. Until then, the seat that offered may take its offer back with `cancel`: `cancelled` goes to
   both seats.

The next round plays on the same code and with the same keys, and the colors swap: the player
who played yellow plays red, and starts. A `state` goes to every socket, with an empty board,
`round` one higher, the `players` and the `score` under their new colors, and its new seat in
`you`: the key of a player opens red one round and yellow the next, so a client reads its seat
from `you`, never from the answer of `POST /online` or of the join. A step of the rematch
counts as a change, which puts the deletion of the game 7 days later again.

### Quit

While the round goes on, either seat may quit with `quit`. The other seat wins the round by
forfeit, which its score counts, and the game takes no more moves nor rematch: the players start
a new game on a new code. The server closes every socket of the seat that quit with `4001`
`seat_quit`, and the key of that seat stops opening the game, while its nickname stays. A
`state` goes to every socket of the other seat, which shows the seat that quit offline.

Before the guest joins, a `quit` of the host cancels the invitation: the server deletes the game
at once, with its code, the nickname and the hash of the key, and closes every socket with `4004`
`game_not_found`. The code then answers `404` `game_not_found`, to a `GET` as to a join. The first
to reach the server wins: a join that comes after the `quit` finds no game, and a `quit` that
comes after the join gives the round to the guest by forfeit. A `quit` lost on its way changes
nothing, and the game stays open until its deletion. Only the key of the host cancels: a socket
without it has no seat, so its `quit` closes it with `4001`.

Once the round is won or a draw, a `quit` gets `game_over`.

### Errors

An `error` carries a code of the HTTP API (see `ClientError` in the OpenAPI document) or one of
the live socket alone:

| Code | Why |
| --- | --- |
| `invalid_message` | The message is not a JSON object with a known `type`, a second `hello`, or a `rematch` with an unknown `action`. |
| `waiting_for_opponent` | A `play` before the guest joins. |
| `invalid_column` | The `column` of an `aim` or a `play` is not an integer from 1 to 7. |
| `not_your_turn` | A `play` of the seat that does not play next. |
| `column_full` | The column holds 6 tokens. |
| `game_over` | The round is won or a draw, or a seat quit the game. |
| `round_not_over` | A `rematch` while the round goes on, or before the guest joins. |
| `no_rematch_offer` | An `accept` or a `decline` without an offer of the other seat, or a `cancel` without an offer of the seat. |

### Close codes

| Code | Reason | Why |
| --- | --- | --- |
| `4001` | `hello_required` | The first message is not a `hello`. |
| `4001` | `seat_key_invalid` | The `hello` gives no key of a seat of this game. |
| `4001` | `seat_quit` | The seat of the socket quit, maybe from another tab. |
| `4004` | `game_not_found` | The game was deleted, 7 days after its last change or when its host cancelled the invitation. |

A client should not open the socket again after `4001` or `4004`. After any other close, such as
a network failure, it may open it again and send its `hello`: the game kept every move.

A browser hides the `404` of an upgrade from the page, which sees the same close as for a network
failure. To tell a deleted game from a cut, ask `GET /online/{code}` when a socket closed before its
first `state`: only a `404` with the code `game_not_found` says that the game is gone.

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
        ... until Grace wins the round
host  ⇢ {"type":"rematch","action":"offer"}
both  ⇠ {"type":"rematch","status":"offered","by":"red"}
guest ⇢ {"type":"rematch","action":"accept"}
host  ⇠ {"type":"state","you":"yellow",...,"score":{"red":1,"yellow":0},"round":2,...}
guest ⇠ {"type":"state","you":"red",...,"score":{"red":1,"yellow":0},"round":2,...}
        ... Grace, red now, quits during the round
guest ⇢ {"type":"quit"}
guest ⇠ close 4001 seat_quit
host  ⇠ {"type":"state","you":"yellow","game":{"state":"won","winner":"yellow",
          "winningCells":[],"endReason":"forfeit",...},"score":{"red":1,"yellow":1},...}
```

## Where it lives

- `worker/OnlineGame.js`: the Durable Object of a game, named by its code, which holds the
  live sockets with the hibernation API and deletes the game 7 days after its last change,
  or when its host cancels the invitation.
- `worker/StoredOnlineGame.js`: the seats, the hashes of their keys, the moves, the round, the
  score, the offer of rematch and the seat that quit, saved in the storage of the Durable Object.
- `worker/liveRoom.js`: the messages of the live sockets. Each socket keeps the seat it opened
  and its round, from which it reads its seat of the current round.
- `worker/liveRequest.js`: sends the upgrades of `index.js` to the Durable Object, before
  Express.
- `routes/online.js`: the HTTP routes.

[decisions/0012](decisions/0012-play-online-through-one-durable-object-per-code.md) explains
these choices, and
[decisions/0016](decisions/0016-swap-the-seats-for-a-rematch-on-the-same-code.md) the rematch,
and [decisions/0017](decisions/0017-end-an-online-game-that-a-player-quits-by-forfeit.md) the
quit, and [decisions/0030](decisions/0030-delete-an-online-game-that-its-host-cancels.md) the
cancelled invitation.
