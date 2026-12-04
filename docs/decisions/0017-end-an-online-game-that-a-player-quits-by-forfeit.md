# 0017. End an online game that a player quits by forfeit

- Date: 2026-12-04
- Status: Accepted

## Context

« Quitter la partie », in the header of an online game, was a link home: the other player saw
the one who left go offline, then waited for them. The screens add a real quit
([#161](https://github.com/AIssoufi/connect-four/issues/161)): the button asks first, in a dialog
on a wide screen and a bottom sheet on a phone (screen 18), and the other player wins by forfeit,
with « Nouvelle partie à distance » and « Retour à l'accueil » (screen 17).

Decision 0012 keeps a game in one Durable Object per code, whose record holds a seat per color,
each with the hash of its key. Decision 0016 adds rounds on the same code, and a score. The
status of a game, which the local API, the online API and the pages share, is `playing`, `won`
or `draw`, and the live `state` adds `endReason`: `alignment` or `draw`.

## Decision

- A `quit` message of the live socket saves the seat that quit in the record, as `quitBy`, and
  sets the hash of its key to `null`: that key opens the game no more, while the nickname stays.
  The game is then `won` by the other seat, with no `winningCells` and `endReason: "forfeit"`,
  and the score counts that round.
- The game takes no more `play` nor `rematch`: both get `game_over`. A `quit` before the guest
  joins gets `waiting_for_opponent`, since the host cancels the game by leaving it, and a `quit`
  once the round is over gets `game_over`, since « Retour à l'accueil » leaves then.
- The object closes every socket of the seat that quit with `4001 seat_quit`, then sends the
  `state` to the other seat. A socket of the seat that quit reads as having no seat: it gets no
  `state`, and does not count as online.
- The page sends `quit` and lets the link « Quitter » lead home at once, without waiting for an
  answer; it forgets the seat of the game first. When the socket is not open, such as while it
  opens again, it stays, closes the confirmation and says so in a banner.
- The player who wins by forfeit reads it under an icon in their color, with no score pill and no
  rematch; the board keeps its tokens bright, and the connection pill hides.

## Alternatives considered

- **A new state, such as `forfeited`**: it would say the most, but every reader of the status,
  in both APIs, the pages and their tests, checks `won` and `draw` to end a game. A `won` with
  its `endReason` keeps them right, and only the screens of the end read the reason.
- **Delete the game on a quit**: nothing would stay to clean, but the player who wins would lose
  screen 17 on a reload, and the score of the rounds before.
- **Wait for the answer of the server before leaving the page**: the page would know that the
  quit arrived, but the player who wants to leave would wait for the network, or stay on a page
  that they asked to leave when the answer gets lost. The message goes in the order of the
  socket, before its close, so it arrives unless the connection fails at that moment.
- **A close code of its own, such as `4003`**: it would name the quit, but `4001` already tells
  a client that its key no longer gives a seat: the pages forget the seat and read the game as a
  visitor, which is what another tab of the player who quit should do. The reason `seat_quit`
  tells the two apart.
- **Take a quit once the round is over**: the header hides « Quitter la partie » at the end of a
  round, and a quit then would change the score of a round already played. Leaving ends the
  game as well, since a rematch needs both players.
- **Show the score on a forfeit**: screen 17 has no score pill, and the line under the status
  says that the win counts.

## Consequences

| Figure | Before (`6730edb`) | After |
| --- | --- | --- |
| Weight of the online page | 465,771 bytes, 277,993 gzipped, 37 files | 480,729 bytes, 281,270 gzipped, 37 files |
| Weight of the local page | 313,021 bytes, 210,506 gzipped, 27 files | 313,383 bytes, 210,582 gzipped, 27 files |
| Weight of the home page | 343,787 bytes, 244,244 gzipped, 24 files | 345,480 bytes, 244,694 gzipped, 24 files |
| Tests | 1547, in 47 files | 1598, in 47 files |
| Uploaded bundle | 1249.63 KiB, 315.46 KiB gzipped | 1252.65 KiB, 315.96 KiB gzipped |
| Vulnerabilities of `pnpm audit` | 0 | 0 |

How it was measured: as in decision 0016.

- A quit that the network loses on its way leaves the game open, while the page forgot the seat:
  the other player sees an opponent offline, and the game goes 7 days after its last change.
- The online page grows by 3,277 gzipped bytes: the confirmation, the end by forfeit and their
  styles. The local page loads `status.js`, which takes the eyebrow and the detail of the status:
  76 more gzipped bytes. The home page loads `online-constants.js`, which gained the texts of
  the quit: 450 more gzipped bytes.
- A client of the protocol other than the pages should read `seat_quit` as the end of its seat,
  as `docs/online-protocol.md` says.
