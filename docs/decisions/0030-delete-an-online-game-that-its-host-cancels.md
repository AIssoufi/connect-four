# 0030. Delete an online game that its host cancels

- Date: 2026-12-24
- Status: Accepted. Completes [decision 0017](0017-end-an-online-game-that-a-player-quits-by-forfeit.md)

## Context

« Annuler », on the invitation, only forgot the seat in the browser of the host: decision 0017
refused a `quit` before the guest joins. The server knew nothing of it, so the link stayed open for
7 days. Whoever opened it could join a game whose host could never come back, and nothing said so
([#349](https://github.com/AIssoufi/connect-four/issues/349)). The nickname of the host stayed on
the server as long.

## Decision

- « Annuler » sends the `quit` of the live socket, then leads home at once. A `quit` before the
  guest joins deletes the game: its code, the nickname and the hash of the key. Every socket closes
  with `4004 game_not_found`, and the code answers `404`, which the pages show as « Cette partie
  n’est plus disponible ». A `play` before the guest joins still gets `waiting_for_opponent`.
- The first to reach the server wins. A `quit` after the join is a forfeit, as decision 0017 says,
  so the guest reads that the host left, and a game with a guest is never deleted by a quit.
- `StoredOnlineGame` checks the guest and deletes its record without a wait between the two, in
  memory and in the storage. A join that was hashing its key meanwhile finds no game when it goes
  on, and cannot save it again. The deletion by the alarm goes the same way.
- The seat comes from the key that the `hello` proved, as for every message: the link or the code
  alone cancel nothing.
- The page neither asks to confirm, nor waits, nor tries again, nor tells of a failure. An
  invitation already open elsewhere is not told: it learns it on the join or on a reload.

## Alternatives considered

- **A route, such as `DELETE /online/{code}`**: `fetch` with `keepalive` would work without an open
  socket, but it would be a second way to prove a seat, for a message that the socket has already.
- **A message of its own, such as `cancel`**: the page cannot know whether the guest joined just
  before, so the server would have to read it as a `quit` in that case anyway.
- **Keep the game, marked as cancelled**: the link could say more, but the nickname would stay.

## Consequences

- A `quit` that the network loses leaves the link open, as before, until the deletion of the game 7
  days after its last action. The privacy page says that the game goes once the server receives the
  cancellation, which stays true.
- « Effacer de ce navigateur » with an invitation that waits still forgets the seat alone: the page
  says that the games stay on the server.
