# Evolution of the pages

[Back to Evolution](../evolution.md)

## 2026: a page that explains the game, for every player

The page was one classic script that showed the winner with `alert()` and no error. It is now
split into ES modules, still with no build step, and tells whose turn it is, who won and why a
move is refused, with a New game button
([#41](https://github.com/AIssoufi/connect-four/pull/41)). Only red may play the first move of a
game ([#42](https://github.com/AIssoufi/connect-four/pull/42)). The board fits a phone, plays
with the keyboard alone, reads its cells to a screen reader, and marks the tokens with a dot or
a ring, so they are told apart without color
([#27](https://github.com/AIssoufi/connect-four/pull/27)).

| Figure | Before (`a516ece`) | After (`2ab6a2c`) |
| --- | --- | --- |
| Files the page loads | 3 | 8 |
| Page weight | 5,369 bytes | 34,187 bytes |
| Tests | 306, in 13 files | 376, in 16 files |
| Vulnerabilities of `pnpm audit` | 0 | 0 |
| Lighthouse scores | not measured | not measured |

How it was measured: the page weight sums the sizes, uncompressed, that `git ls-tree -l` gives
for the files the page loads; the tests come from `pnpm vitest run` and the vulnerabilities from
`pnpm audit`, after `pnpm install --frozen-lockfile` on Node.js 24.22.0.

Decision: [0010. Split the page script into ES modules, without a build step](../decisions/0010-split-the-page-script-into-es-modules-without-a-build-step.md)

## 2026: the page of online games

The online games had their server, but no page played them. One page, `play.html`, now does,
served by the Worker at `/online/new`, where the host creates the game and gets the link and the
code to send, and at `/p/{code}`, where the guest joins. Both then play from their own device:
each move shows on both screens at once, the player who waits sees where the other one aims, and
a page whose connection drops opens it again and gets its seat back
([#158](https://github.com/AIssoufi/connect-four/issues/158)).

| Figure | Before (`f5aa04e`) | After |
| --- | --- | --- |
| Pages | 1 | 2 |
| Weight of the online page | none | 372,099 bytes in 32 files, 226,681 gzipped |
| Weight of the local page | 279,994 bytes in 24 files, 200,913 gzipped | 282,875 bytes in 24 files, 201,766 gzipped |
| Tests | 1093, in 35 files | 1326, in 42 files |
| Uploaded bundle | 1241.20 KiB, 313.55 KiB gzipped | 1242.28 KiB, 313.83 KiB gzipped |
| Vulnerabilities of `pnpm audit` | 0 | 0 |

How it was measured: `pnpm test`, `wrangler deploy --dry-run` and `pnpm audit`, after
`pnpm install --frozen-lockfile` on Node.js 26.14.0; the weight of a page sums the files it
loads, fonts included, as the decision details.

Decision: [0013. Serve the online page from one file at two paths](../decisions/0013-serve-the-online-page-from-one-file-at-two-paths.md)

## 2026: the home page and the page of a code

The address of the site opened the local game, and a player reached an online game only by its
address. `/` is now a home page that offers the two ways to play and keeps a nickname on the
device; the local game moves to `/local`, and `/code` joins a game by its code, typed in six
tiles or pasted, whole or in a link ([#159](https://github.com/AIssoufi/connect-four/issues/159)).
The files of `public/` serve the three pages by their names, without a line of the Worker.

| Figure | Before (`eb687f3`) | After |
| --- | --- | --- |
| Pages | 2 | 4 |
| Weight of the home page | none | 256,118 bytes in 17 files, 192,794 gzipped |
| Weight of the page of a code | none | 237,978 bytes in 18 files, 188,748 gzipped |
| Weight of the local page | 282,875 bytes in 24 files, 201,766 gzipped | 283,694 bytes in 24 files, 201,959 gzipped |
| Tests | 1326, in 42 files | 1401, in 45 files |
| Uploaded bundle | 1242.28 KiB, 313.83 KiB gzipped | 1242.35 KiB, 313.86 KiB gzipped |
| Vulnerabilities of `pnpm audit` | 0 | 0 |

How it was measured: as in the previous step, on Node.js 26.14.0.

Decision: [0014. Type the code in one field drawn as six tiles](../decisions/0014-type-the-code-in-one-field-drawn-as-six-tiles.md)

## 2026: playing against the computer

A player alone could only play both colors on one screen. `/computer` now opens a game against
the computer, at three levels, where the player chooses who starts
([#188](https://github.com/AIssoufi/connect-four/issues/188)). The computer searches its moves
in a Web Worker of the browser, and plays them through the API as the second player of a local
game, so the server checks each one and nothing of the Worker changed. Each level draws among
the moves close to its best one, so two games rarely repeat.

| Figure | Before (`a488b3c`) | After |
| --- | --- | --- |
| Pages | 4 | 5 |
| Weight of the computer page | none | 431,820 bytes in 36 files, 245,853 gzipped |
| Weight of the local page | 330,084 bytes in 27 files, 215,557 gzipped | 335,142 bytes in 27 files, 217,117 gzipped |
| Search of « Difficile » | none | 900 ms at most, at least 10 plies |
| Tests | 1777, in 49 files | 2031, in 57 files |
| Uploaded bundle | 1252.65 KiB, 315.96 KiB gzipped | 1252.65 KiB, 315.96 KiB gzipped |
| Vulnerabilities of `pnpm audit` | 1 low, `minimatch` through ESLint | 1 low, `minimatch` through ESLint |

How it was measured: as in the previous steps, on Node.js 26.14.0; the weight of the computer
page includes the worker and the search that it loads on the computer's first turn.

Decision: [0019. Search the computer's moves in a Web Worker](../decisions/0019-search-the-computer-moves-in-a-web-worker.md)

## 2026: the privacy page, and a footer on every page

Nothing on the site said what it keeps. `/privacy` now tells the players, in French, which data the
server and the browser keep and until when, and « Confidentialité », in a footer, opens it from
every page, the page not found included
([#276](https://github.com/AIssoufi/connect-four/issues/276)). The text and the footer are in the
HTML of each page, so they show without scripts, and a test compares the footers.

| Figure | Before (`de5dbcb`) | After |
| --- | --- | --- |
| Pages | 5 | 6 |
| Weight of the privacy page | none | 314,460 bytes in 22 files, 209,972 gzipped |
| Weight of the home page | 412,252 bytes in 30 files, 238,510 gzipped | 413,280 bytes in 30 files, 238,761 gzipped |
| Weight of the local page | 363,484 bytes in 28 files, 225,332 gzipped | 364,512 bytes in 28 files, 225,583 gzipped |
| Tests | 2518, in 76 files | 2566, in 78 files |
| Uploaded bundle | 1256.28 KiB, 316.69 KiB gzipped | 1256.54 KiB, 316.77 KiB gzipped |
| Vulnerabilities of `pnpm audit` | 0 | 0 |

How it was measured: as in the previous steps, but on Node.js 22.22.1; the pages leave out the
docs of the API and the components of `/design`.

Decision: [0028. Write the footer in each page and check it with a test](../decisions/0028-write-the-footer-in-each-page-and-check-it-with-a-test.md)

## 2026: a game that its page finds again

A player who left `/local` or `/computer` during a game, to read « Confidentialité » for instance,
found a new game on coming back
([#300](https://github.com/AIssoufi/connect-four/issues/300)). The page now keeps the id of its
game after the `#` of its address, and reads that game again when the player comes back with Back or
Forward.

| Figure | Before (`1fb9888`) | After |
| --- | --- | --- |
| Pages | 6 | 6 |
| Weight of the local page | 368,173 bytes in 28 files, 226,250 gzipped | 375,023 bytes in 30 files, 228,845 gzipped |
| Weight of the computer page | 492,436 bytes in 43 files, 264,714 gzipped | 500,577 bytes in 45 files, 267,612 gzipped |
| Tests | 2670, in 82 files | 2834, in 85 files |
| Uploaded bundle | 1256.57 KiB, 318.78 KiB gzipped | 1256.57 KiB, 318.78 KiB gzipped |
| Vulnerabilities of `pnpm audit` | 0 | 0 |

How it was measured: as in the previous steps, on Node.js 26.15.1; the weight of the computer page
includes the worker and the search that it loads on the computer's first turn. The new tests
include those of the other fixes that the same pull request brings: a deleted online game
([#296](https://github.com/AIssoufi/connect-four/issues/296)), a long nickname
([#302](https://github.com/AIssoufi/connect-four/issues/302) and
[#326](https://github.com/AIssoufi/connect-four/issues/326)) and the icon of a dialog
([#327](https://github.com/AIssoufi/connect-four/issues/327)).

Decision: [0029. Keep the game of a page in its address](../decisions/0029-keep-the-game-of-a-page-in-its-address.md)
