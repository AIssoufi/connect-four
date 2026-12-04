# 0016. Swap the seats for a rematch on the same code

- Date: 2026-12-04
- Status: Accepted

## Context

An online game ended with its first round. The screens add a rematch
([#160](https://github.com/AIssoufi/connect-four/issues/160)): at the end of a round,
« Proposer une revanche » offers it, with its waiting state and « Annuler » (screen 16), and the
other player reads the offer with « Accepter » and « Non merci » (screen 12). The next round
plays on the same code, colors swapped: the player who played yellow plays red, and starts. A
score pill counts the rounds that each player won.

Decision 0012 keeps a game in one Durable Object per code. Its record holds a seat per color,
`red` for the host and `yellow` for the guest, each with the hash of its key and its nickname.
Each live socket keeps its seat in its attachment, which survives the hibernation of the object.
A rematch changes the color of each player, while their keys and their sockets stay.

## Decision

- The record keeps a seat per color of the current round. When both players agree, the object
  swaps its `red` and `yellow` seats, their keys and nicknames included, and the rounds that each
  won, clears the moves, adds one to `round` and drops the offer. The score is the rounds won
  before, plus the round that just ended, under the colors of the current round.
- Each socket keeps the seat that its key proved and the round in which it did: `{ seat, round }`.
  Its seat now is that seat, flipped once per round played since. No attachment changes when a
  round starts. An attachment or a record saved before has no round: it reads as round 1, with no
  round won and no offer.
- A single `rematch` message carries the steps: `offer`, `accept`, `decline` and `cancel`. An
  `offer` of a seat whose opponent already offered starts the round, so that two players who
  click at the same time get a round rather than two offers that cross.
- The object sends an offer, a refusal or a cancel to both seats as a `rematch` message, and the
  new round as a `state`. The `state` also carries the pending offer, so that a page opened
  again shows it.
- The page reads its seat from the `you` of each `state`: the key that it keeps opens red one
  round and yellow the next.

## Alternatives considered

- **Seats named by player, the color computed from the round**: the record would keep `host`
  and `guest`. Every reader of the seats would change, such as the join, the presence and the
  answers of the routes that give `seat: "red"`, for the same result.
- **The attachment of each socket written again when a round starts**: the seat would read as
  it is, but the swap would go through every open socket, and a `hello` that the object takes
  during that loop could keep the color of the round before. With the round in the attachment,
  the seat follows from values that never change.
- **A new code for each round**: the storage would swap nothing, but both players would move to
  another address, and the host would share a link again. The screens keep the code.
- **The steps in the `state` alone**: one type of message less, but a refusal and a cancel would
  read alike, and the banner « Karim a décliné la revanche. » needs to know which.
- **The steps as messages alone**: a smaller `state`, but a page opened again during an offer
  would not know it, and would offer a rematch in its turn.

## Consequences

| Figure | Before (`0124269`) | After |
| --- | --- | --- |
| Weight of the online page | 378,250 bytes, 228,660 gzipped, 32 files | 429,267 bytes, 241,464 gzipped, 35 files |
| Weight of the local page | 312,579 bytes, 210,382 gzipped, 27 files | 313,021 bytes, 210,506 gzipped, 27 files |
| Weight of the home page | 303,601 bytes, 206,777 gzipped, 22 files | 307,283 bytes, 207,715 gzipped, 22 files |
| Tests | 1451, in 47 files | 1547, in 47 files |
| Uploaded bundle | 1242.35 KiB, 313.86 KiB gzipped | 1249.63 KiB, 315.46 KiB gzipped |
| Vulnerabilities of `pnpm audit` | 0 | 0 |

How it was measured: as in decision 0013, `pnpm test` for the tests, `wrangler deploy --dry-run`
for the bundle, and `pnpm audit`, after `pnpm install --frozen-lockfile` on Node.js 26.14.0. The
weight of a page sums the sizes of the files it loads, raw and gzipped at level 9: its HTML, its
stylesheets and the fonts they name, and its modules with every module they import.

- The answers of `POST /online` and of the join give the seat of the first round. A client that
  reads its seat from them plays the wrong color from the second round:
  `docs/online-protocol.md` says to read `you`.
- The score lives in the game, and goes with it 7 days after its last change. A step of the
  rematch counts as a change.
- The online page loads 3 more files, the rules dialog, its stylesheet and the module that draws
  its boards, for the « Règles » of its header (screen 16): most of its 12,804 more gzipped
  bytes. The home page loads `online-constants.js`, which gained the selectors and the texts of
  the end of a round: 938 more gzipped bytes.
- Quitting a game ([#161](https://github.com/AIssoufi/connect-four/issues/161)) comes next: the
  other player wins the round by forfeit.
