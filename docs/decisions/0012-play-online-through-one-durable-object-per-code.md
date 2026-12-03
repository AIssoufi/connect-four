# 0012. Play online through one Durable Object per code

- Date: 2026-12-03
- Status: Accepted

## Context

Both players of a game shared one device: the API gave each game an id of 64 hexadecimal
characters, and any client that had it could play the moves of both colors. The roadmap of the
redesign adds games between two devices
([#157](https://github.com/AIssoufi/connect-four/issues/157)): a host creates a game, shares a
code that a person can read aloud or type, and a guest joins it. Each player must play only
their own color, and see the moves, the aim and the presence of the other at once, without
reloading.

## Decision

- Each online game lives in its own `OnlineGame` Durable Object, bound as `ONLINE_GAMES` and
  named by its code with `idFromName`: both players reach the same instance from the code alone,
  and it runs their messages one at a time. Its storage keeps the seats and the moves, which a
  new instance plays again in the engine of `app/`, as `Game` does. Its alarm deletes the game
  7 days after its creation, its join or its last move.
- The code holds 6 characters of an alphabet of 31, without `0`, `O`, `1`, `I` and `L`, which
  read alike: 887,503,681 codes. The Worker draws each character from `crypto.getRandomValues`
  without bias, and draws another code, up to 5 times, while the instance of a code already
  holds a game.
- The host gets the red seat, the guest the yellow one, each with a key of 32 random bytes,
  which proves the seat. The instance keeps the SHA-256 hash of each key, never the key, and the
  answers that give a key carry `Cache-Control: no-store`.
- The moves, the aim and the presence go through a WebSocket, `GET /online/{code}/live`. The
  first message of a socket gives its key; the socket then keeps its seat in its attachment.
  The instance accepts the sockets with the hibernation API, so it can leave memory while they
  stay open, and the runtime answers their pings without waking it.
- `index.js` sends the WebSocket upgrades of that route to the instance of their code before
  Express, since only a `Response` that carries the socket opens it. Express answers every other
  request, `426 upgrade_required` to a `GET` of the route without an upgrade.
- The creations and the joins count against `GAME_START_LIMITER`, with the local games.
- `docs/online-protocol.md` describes the messages and the close codes; the OpenAPI document
  describes the HTTP routes.

## Alternatives considered

- **The routes of `/game`, read again every second or so**: no new route, but a move shows up to
  a second late, each open page sends a request a second, and nothing tells that the other player
  left.
- **The id of a Durable Object as the code**: no drawing and no collision, but 64 hexadecimal
  characters cannot be read aloud nor typed.
- **One Durable Object for every online game**: one instance runs the messages of every game one
  at a time, which caps what the whole site can serve, and its failure stops every game.
- **A cookie for the seat**: the browser sends it by itself, but unless it is `SameSite`, it also
  goes with a socket that a page of another site opens, which a check of the `Origin` must then
  refuse. A key that the client sends in its first message proves the seat without either.
- **The seat in the tags of the socket** (`acceptWebSocket(server, [seat])`): the tags are set at
  the upgrade, before the `hello` that proves the seat, so the upgrade would need the key in its
  URL, which the logs keep.

## Consequences

| Figure | Before (`7e1d5c4`) | After |
| --- | --- | --- |
| Durable Object classes | 1, `Game` | 2, `Game` and `OnlineGame` |
| Routes of the API | 3 | 6, and the live socket |
| Tests | 866, in 28 files | 1093, in 35 files |
| Uploaded bundle | 1205.97 KiB, 306.62 KiB gzipped | 1241.20 KiB, 313.55 KiB gzipped |
| Vulnerabilities of `pnpm audit` | 0 | 0 |

How it was measured: `pnpm test` for the tests, `wrangler deploy --dry-run` for the bundle, and
`pnpm audit`, after `pnpm install --frozen-lockfile` on Node.js 26.14.0; the routes count the
paths of `public/api/v1/openapi.yaml`, the live socket apart.

- Two devices can play one game, and each one plays only its own color.
- A player who loses their key loses their seat: the server cannot give it again.
- A rematch and quitting a game come later
  ([#160](https://github.com/AIssoufi/connect-four/issues/160),
  [#161](https://github.com/AIssoufi/connect-four/issues/161)), as does the page that plays
  online ([#158](https://github.com/AIssoufi/connect-four/issues/158)): `round` is always 1 and
  `endReason` never `forfeit` until then.
- The migration `v2` creates the `OnlineGame` class at the first deploy; the branch Previews
  bind it too.
