# 0022. Build the header of every page from one module

- Date: 2026-12-06
- Status: Accepted

## Context

The redesign gives every page one header
([#205](https://github.com/AIssoufi/connect-four/issues/205), M1 and M2 of the design audit): the
logo and « Puissance 4 », one link to the home page, then the presence pill of an online game,
« Règles », « GitHub » and the action of the page. Seven pages need it: the five pages of
`public/`, the page that the Worker answers for an unknown address (`routes/notFoundPage.js`) and
the API docs (`public/api/v1/index.html`).

Each page wrote its own header, from 6 to 32 lines, and they had drifted apart: the home page
and the page to type a code had no « Règles », the page to type a code had a back arrow in place
of the brand, the page not found had only a title, and the API docs had no header. The site has
no build step and no templates (decision 0010), so a part that pages share is written in each of
them, or built by a script, as the rules dialog is (decision 0015).

## Decision

- Each page holds an empty `<header class="site-header" data-header-page="…">`, which names the
  page. `public/header.js` fills it from `public/constants.js`: the brand, then the items that
  `HEADER_ITEMS_BY_PAGE` gives the page, in their order. Each page script calls `startHeader()`
  first; the page not found and the API docs load `public/not-found.js` and
  `public/api-docs.js` for it.
- The controls that a page drives keep their ids (`new-game`, `cancel-invite`, `leave-game`,
  `connection-pill`), so the scripts of the pages find them as before. « Annuler » and
  « Quitter » start hidden, and the online page shows one of them.
- Until the script runs, the header keeps the height of its row: its `min-height` is that of a
  44 px control and its padding, at each width, so the page does not move when the header fills.
  Without JavaScript, the header stays an empty band, and the pages that need JavaScript say so
  under it.
- `startHeader()` then lets « Règles » open the rules dialog of decision 0015, which every page
  now loads.
- `public/header.test.js` reads every HTML page of `public/` and the page not found, and fails on
  a page without the empty header, without a script that fills it, or whose items come in
  another order than M1 and M2 give.

## Alternatives considered

- **The markup of the header in each page, checked by a test**: the header would show without
  JavaScript, but seven copies of about 40 lines, icons included, one of them in a JavaScript
  string; a test would catch a copy that drifts, not prevent it.
- **The Worker writes the header into the pages, with `HTMLRewriter`**: one copy, in pages served
  whole, but Cloudflare serves the files of `public/` before the Worker runs, so each page would
  have to go through the Worker, as the online page does (decision 0013).
- **A build step that writes the header into the pages**: one copy in the source and pages served
  whole, but the site has none (decision 0010), and the pages served would no longer be the files
  that the tests read.

## Consequences

| Figure | Before (`6a291f9`) | After |
| --- | --- | --- |
| Weight of the home page | 265,586 bytes, 120,679 gzipped, 23 files | 275,462 bytes, 123,845 gzipped, 24 files |
| Weight of the local page | 236,893 bytes, 113,245 gzipped, 23 files | 246,617 bytes, 116,479 gzipped, 24 files |
| Weight of the computer page | 307,183 bytes, 134,566 gzipped, 31 files | 316,910 bytes, 137,842 gzipped, 32 files |
| Weight of the page of a code | 184,849 bytes, 115,433 gzipped, 15 files | 254,108 bytes, 135,818 gzipped, 22 files |
| Weight of the online page | 437,548 bytes, 215,605 gzipped, 34 files | 447,586 bytes, 219,207 gzipped, 36 files |
| Weight of the page not found | 76,825 bytes, 47,483 gzipped, 7 files | 224,327 bytes, 126,092 gzipped, 19 files |
| Weight of the API docs, Swagger UI left out | 29,492 bytes, 6,916 gzipped, 4 files | 313,390 bytes, 178,760 gzipped, 23 files |
| Tests | 2107, in 59 files | 2162, in 61 files |
| Uploaded bundle | 1252.65 KiB, 315.96 KiB gzipped | 1252.90 KiB, 316.03 KiB gzipped |

How it was measured: with `pnpm test`, `wrangler deploy --dry-run`, and the files of the site that
each page loads in Chrome at 1440 × 900, raw and gzipped at level 9, on Node.js 26.14.0. The
online page is a new game, `/online/new`, and the page not found is `/nulle-part`. Swagger UI comes
from jsDelivr, and the calls of the pages to the API are not files: both are left out.

- Every page loads `public/header.js`, 4,993 bytes, 1,707 gzipped. The page of a code, the page not
  found and the API docs also load the rules dialog, and the last two the fonts, the tokens and
  the styles of the site, which make most of their growth.
- A label, an icon or the order of the items of the header changes in `public/constants.js` alone.
- The items of the header show once the module has run: the height kept for them stops the page
  from moving, but on a slow network they appear a moment after the rest.
- « Quitter » stays in the header at the end of an online game (M2), and then only leads home: no
  quit is sent once the round is over, as decision 0017 chose.
