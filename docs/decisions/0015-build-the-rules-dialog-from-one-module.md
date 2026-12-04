# 0015. Build the rules dialog from one module

- Date: 2026-12-04
- Status: Accepted

## Context

The rules come next ([#156](https://github.com/AIssoufi/connect-four/issues/156)): « Règles » in
the header of the local game opens a dialog with three steps, each drawn on a small board, the
keys of the game and « C'est parti » (screen 14). A phone shows the same steps one at a time in a
bottom sheet, with « Passer » and « Suivant » (screen 15). The home page links to the same dialog
with « Première fois ? Voir comment jouer » (screen 07), so two pages need it.

The site has no build step and no templates (decision 0010): each page is a static file, and a
part that two pages share would be written twice. Each step also draws a board, 42 cells and a
strip of 7 columns, which written by hand would make each of the three boards about 50 lines of
markup.

## Decision

- `public/rules-dialog.js` builds the dialog the first time that a control with
  `data-open-rules` opens it, from the copy and the steps of `public/constants.js`. The local
  game and the home page each start it from their script, and load `public/rules.css`.
- Each step writes its board as text, a string per row (`R`, `Y` or `.`), with the column aimed
  at, the cell where the token would land and the line that won. `public/board-picture.js` draws
  it with the classes of the board of the game, so the small boards keep the look of the game,
  its markers and its rings, at their own width.
- The dialog is a `<dialog>` opened with `showModal()`: the browser keeps the focus inside it,
  makes the page inert, and closes it on Escape. A click on the backdrop, « Fermer », « Passer »
  and « C'est parti » close it too, and the focus goes back to the control that opened it.
  Where the browser has no `showModal()`, the dialog opens by its `open` attribute.
- One markup serves every width. Below 960 px the steps show one at a time, with a dot per step,
  « Passer » and « Suivant », which turns into « C'est parti » on the last step; a live region
  says which step shows. Below 600 px the dialog becomes a bottom sheet, and the first step says
  to touch a column rather than click it. From 960 px the three steps show side by side.

## Alternatives considered

- **The markup of the dialog in `local.html` and `index.html`**: the structure reads in the
  pages, as the dialog of an opponent who left does in `play.html`, but two copies of more than
  150 lines, boards included, would drift apart, and the copy would not live in `constants.js`.
- **The markup in one HTML file that the pages fetch**: one copy, but a request and a parser for
  a fragment, and a dialog that waits for the network before it opens.
- **A custom element, `<rules-dialog>`**: the pages would only name it, but the project uses no
  custom element yet, and the dialog would still be built by a script.
- **The module loaded on the first click, with `import()`**: the pages would download 3 files
  less until a player opens the rules, but the first opening would wait for them, and the gain
  is about 8 KB gzipped.
- **The three steps side by side from 600 px**: screen 14 is 1440 px wide; below 960 px the
  three boards would be too small to read.

## Consequences

| Figure | Before (`929bc75`) | After |
| --- | --- | --- |
| Weight of the local page | 283,694 bytes, 201,959 gzipped, 24 files | 312,579 bytes, 210,382 gzipped, 27 files |
| Weight of the home page | 256,140 bytes, 192,805 gzipped, 17 files | 303,601 bytes, 206,777 gzipped, 22 files |
| Tests | 1401, in 45 files | 1451, in 47 files |
| Uploaded bundle | 1242.35 KiB, 313.86 KiB gzipped | 1242.35 KiB, 313.86 KiB gzipped |

How it was measured: as in decision 0014, with `pnpm test`, `wrangler deploy --dry-run` and the
sizes of the files that each page loads, raw and gzipped at level 9, on Node.js 26.14.0.

- The local page loads 3 more files, about 8 KB gzipped: the dialog, the boards of its steps and
  their stylesheet. The home page also loads the helpers of the board that the local game uses.
- The copy and the boards of the rules change in `public/constants.js` alone, and a test draws
  each board at its full size.
- The page of online games has no « Règles » yet: screens 10 and 11 draw none. Screen 16 shows
  one, which can come with it ([#160](https://github.com/AIssoufi/connect-four/issues/160)).
