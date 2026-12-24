# 0029. Keep the game of a page in its address

- Date: 2026-12-23
- Status: Accepted

## Context

The footer of decision 0028 puts, under the board, a link that leaves the game. On `/local` and
`/computer`, the page alone knew the id of its game: a player who read « Confidentialité », then
went back, found a new game
([#300](https://github.com/AIssoufi/connect-four/issues/300)). An online game has no such problem:
its code is in its address, and its seat in `localStorage`.

The privacy page says what the browser keeps, in texts that the owner approved
([#294](https://github.com/AIssoufi/connect-four/issues/294)): a new key in a storage would make
them false.

## Decision

- The page writes the id of its game after the `#` of its address, and the color of the player
  against the computer: `/computer?level=moyen&first=me#game=<id>&you=red`. It uses
  `history.replaceState`, so a game adds no step to the history. The browser never sends that part
  to the server. `public/game-address.js` writes it and reads it, for both pages.
- The page takes the game back only when the browser says that the player came with Back or Forward
  (`back_forward`, `public/visit.js`). A link, the home page or a reload starts a new game,
  whatever the address holds.
- It reads the game with `GET /game/{gameId}/status`, which does not postpone its deletion, and
  past the HTTP cache (`cache: 'no-store'`): on Back, a browser takes the answer that it kept,
  however old, and the game would show an earlier turn.
- A game that is over, or that the server deleted, gives way to a new one, so the score against
  the computer never counts a game twice.
- When the server does not answer, the page shows the usual message, and « Réessayer » reads the
  same game.

## Alternatives considered

- **`sessionStorage` or `localStorage`**: the privacy page would have to name one more thing kept,
  and « Tout effacer » to erase it.
- **`history.state`**: as private and as short, but invisible: nobody could see in the address why
  a page finds its game.
- **The id in the path or the query**: the server and its logs would get it, and a reload or a link
  would have to be told apart from a game to open.

## Consequences

- An address copied from a game holds its id. Whoever opens it starts a new game, but the id is
  enough to play in the game through the API, as it always was.
- A browser that keeps the whole page in memory shows it as the player left it, without reading the
  address: a finished board stays on the screen. When something was erased meanwhile, the page is
  loaded again, which is a reload, so it starts a new game.
