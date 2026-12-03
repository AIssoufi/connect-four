# 0014. Type the code in one field drawn as six tiles

- Date: 2026-12-04
- Status: Accepted

## Context

Decision 0013 gave online games their page, but a player could reach it only by its address.
The home page comes next ([#159](https://github.com/AIssoufi/connect-four/issues/159)): `/`
offers the two ways to play (screen 07), the local game moves to `/local`, and `/code` joins a
game by its code (screen 19).

Screen 19 draws the code as six tiles, one per character, the next one ringed and with a caret.
A code is 6 characters of the alphabet of `worker/onlineConstants.js`, which leaves out `0`, `O`,
`1`, `I` and `L`. The screen asks for the code « sans te soucier des majuscules », and for a
button that pastes it from the clipboard. The player may also paste the whole link that the host
sent, or a message that holds the code.

## Decision

- One `<input>`, which lies over six tiles hidden from screen readers. The field keeps its text,
  its caret and its selection transparent; `public/code.js` copies its value into the tiles,
  marks the tile that the next character fills, and the tiles draw the focus while the field
  holds it. The title of the page names the field (`aria-labelledby`) and the sentence under it
  describes it.
- `public/code-entry.js` reads what the field holds, typed or pasted: the code of a link to a
  game, else the last word that is a whole code, else the characters that a code can hold, always
  upper-cased and cut to 6. The page writes the result back into the field after each change.
- « Rejoindre » stays focusable with `aria-disabled="true"` until the code is complete, so that a
  screen reader still finds it with the hint that says why. Its form opens `/p/{code}` through
  `public/navigation.js`, which the tests replace.
- « Coller depuis le presse-papiers » shows only where the browser lets a page read the
  clipboard, and says so when it refuses or when the clipboard holds no code.
- The pages keep the default `html_handling` of Workers Static Assets: `/` serves
  `public/index.html`, `/local` serves `public/local.html` and `/code` serves `public/code.html`,
  without a line of the Worker.

## Alternatives considered

- **Six fields of one character each**: each tile is a real field, but the focus must jump from
  one to the next as the player types, erases or moves, a paste lands in one field and must be
  spread over the others, and a screen reader announces six fields with no name for the code.
  Phone keyboards and password managers also treat them as six separate entries.
- **One plain field, without the tiles**: the simplest page and the same reading of the code,
  but it does not show the screen, nor how many characters are left.
- **`disabled` on « Rejoindre »**: the browser would keep the form from being sent by itself,
  but the button would leave the tab order, and a screen reader would not reach the hint under
  it.
- **Keeping the local game at `/` and the home page at another path**: no link to change, but the
  address of the site would open one way to play instead of the choice between them.

## Consequences

| Figure | Before (`eb687f3`) | After |
| --- | --- | --- |
| Pages | 2, the local game at `/` and the online game | 4: the home page, the local game at `/local`, the page of a code and the online game |
| Weight of the home page | none | 256,118 bytes, 192,794 gzipped, 17 files |
| Weight of the page of a code | none | 237,978 bytes, 188,748 gzipped, 18 files |
| Weight of the local page | 282,875 bytes, 201,766 gzipped, 24 files | 283,694 bytes, 201,959 gzipped, 24 files |
| Tests | 1326, in 42 files | 1401, in 45 files |
| Uploaded bundle | 1242.28 KiB, 313.83 KiB gzipped | 1242.35 KiB, 313.86 KiB gzipped |

How it was measured: as in decision 0013, with `pnpm test`, `wrangler deploy --dry-run` and the
sizes of the files that each page loads, raw and gzipped at level 9, on Node.js 26.14.0.

- The local game moved from `/` to `/local`: a bookmark of the old address now opens the home
  page, one click away from it.
- The local page loads 819 more bytes, 193 gzipped: the text field and the lengths of the board
  moved to `public/style.css`, which the home page shares.
- The page needs JavaScript, as the others do: without it, the tiles stay empty.
- « Première fois ? Voir comment jouer » of screen 07 waits for the rules dialog
  ([#156](https://github.com/AIssoufi/connect-four/issues/156)).
