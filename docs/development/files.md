# What each file does

[Back to Development](../development.md)

[Architecture](../architecture.md) shows how the pieces fit together. This page says what each file
does.

## Architecture

The site is a [Cloudflare Worker](https://developers.cloudflare.com/workers/), described by
`wrangler.jsonc`:

- Cloudflare serves the files of `public/` (the page, its scripts, its stylesheets and fonts, its
  favicon and the API docs) before the Worker runs. `public/.assetsignore` keeps the tests of the
  page helpers and their helpers of `public/test-utils/` out of it.
- `public/_headers` adds security headers to these files. Its Content-Security-Policy only allows
  the site itself, its WebSocket (`connect-src 'self'`) and the Web Worker of the computer
  (`worker-src 'self'`) included, and forbids other sites to frame the pages, and `/api/v1/`
  has its own to load Swagger UI from jsDelivr. Its Strict-Transport-Security keeps browsers on
  HTTPS for a year, for this host alone. Its Permissions-Policy turns off the camera, the
  microphone, the geolocation, payments and USB, and its Cross-Origin-Opener-Policy
  `same-origin` keeps the pages apart from the windows of other sites. The answers of the Worker
  do not get these headers: the Express app sends them only `X-Content-Type-Options`,
  `Strict-Transport-Security`, `Permissions-Policy` and `Cross-Origin-Opener-Policy`, and its
  HTML `404` page
  (`routes/notFoundPage.js`, styled by `public/not-found.css`) the same Content-Security-Policy
  and Referrer-Policy as the files.
- The files of `public/` serve the pages by their names: `/` is `public/index.html`, the home
  page, whose `public/home.js` keeps the nickname with `public/seat-store.js`, when it is typed
  and when a game starts, online or against the computer, and opens the setup of a game against
  the computer with `public/computer-setup.js`, and whose `public/home.css` styles it; `/local` is
  `public/local.html`, the game on one screen; `/code` is `public/code.html`, whose
  `public/code.js` reads the code with `public/code-entry.js`, opens the game with
  `public/navigation.js`, and whose `public/code.css` draws its field as six tiles
  ([decision 0014](../decisions/0014-type-the-code-in-one-field-drawn-as-six-tiles.md)); `/computer`
  is `public/computer.html`, the game against the computer.
- The local game loads `public/main.js` as an ES module, which runs the game. It draws the
  board, the column buttons and the token aimed at with `public/board.js`, the status with
  `public/status.js`, the player cards with `public/players.js` and the messages with
  `public/banner.js`. It follows the column under the mouse, on its button, its cells or
  between them, or the keyboard focus with `public/aim.js`, moves the focus between the
  columns, or to them from the rest of the page, with `public/keyboard.js`, and calls the API
  through `public/api.js`. These modules import their rules from `public/utils.js` and the
  winning cells from `public/winning-cells.js`, write their texts with `public/texts.js` from the
  copy of `public/constants.js`, and change a text, or build an element or an icon, with
  `public/dom.js`.
- Every page, the page not found and the API docs included, names its header with
  `data-header-page`, and its script fills it with `public/header.js`: the logo and the name, a
  link to the home page, then the items of the page from `HEADER_ITEMS_BY_PAGE` of
  `public/constants.js`, the presence pill of an online game, « Règles », « GitHub » and the
  action of the page
  ([decision 0022](../decisions/0022-build-the-header-of-every-page-from-one-module.md)).
  The page not found loads `public/not-found.js`, which also draws its board, and the API docs
  `public/api-docs.js`; `public/api-docs.css` gives Swagger UI the colors of the game.
- Every page ends with the same footer, written in its HTML so that it shows without scripts:
  « Confidentialité », which opens `/privacy`, and « Mentions légales », which opens
  `/legal-notice`
  ([decision 0028](../decisions/0028-write-the-footer-in-each-page-and-check-it-with-a-test.md)).
  `public/privacy.html` and `public/legal-notice.html` hold the whole text of these pages, and
  `public/legal.css` lays out a page of text.
- What the privacy page says comes from [Data kept](../data-kept.md). `public/privacy.js` fills its
  header and runs the card that erases what the browser keeps, hidden without JavaScript:
  `public/browser-storage.js` opens and empties the storages, and the messages live in
  `public/privacy-constants.js`.
- The owner agreed to each word of the legal notice, and `public/legal-notice.test.js` holds that
  text: only the owner changes it. `public/legal-notice.js` fills the header of the page.
- `public/dialog.js` opens and closes the dialogs that ask to confirm, on the online page and on
  the privacy page, and `public/style.css` styles them.
- `public/erasing-watch.js` loads a page again when the Back button brings it back from the cache of
  the browser and something that the browser kept was erased meanwhile; when nothing was erased,
  the page stays as the player left it. Every page that loads a module which reads what the browser
  keeps starts it first: the home page, the online game, the game against the computer and
  `/design`, which draws the controls of the setup. `public/erasing-watch.test.js` fails for a
  page that does not. The seat of an online game counts on the page of that game alone, since it
  also goes away when the player cancels or quits the game, or when the server deleted it. When a
  value was erased then kept again, which WebKit does not tell, the page stays and shows the new
  one: `watchKeptValue`, in the same file, for the setup and for the cards and the score against
  the computer, and `public/nickname-field.js` for « Ton pseudo ». That last module also forgets,
  after an erasing, a nickname typed and never kept, which it tells by a mark in `localStorage`
  that does not hold the text ([Data kept](../data-kept.md)).
- `public/game-address.js` keeps the game of `/local` and of `/computer` in the address of the page,
  after the `#`, and reads it again when `public/visit.js` says that the player came back with Back
  or Forward ([decision 0029](../decisions/0029-keep-the-game-of-a-page-in-its-address.md)).
- `/design`, outside the navigation and with `noindex`, shows each component in its states, for
  the owner and the visual test ([#209](https://github.com/AIssoufi/connect-four/issues/209)).
  `public/design.js` reads the pages of the site and draws each state of the table of
  `public/design-specimens.js` in a shadow root, with the stylesheets and the icons of its page,
  so that the stylesheets of the other pages never reach it. A state is built by the module that
  builds it on its page, or taken from the page when no module builds it, such as the mode list:
  `renderCardsFromTexts`, `renderConnection` and `renderCodeEntry` take a `root` for it.
  `public/design-tokens.js` reads, in those stylesheets, the tokens of the rules that style each
  component, and `public/design.css` lays the page out.
- `public/header.js` lets « Règles » build the rules dialog with `public/rules-dialog.js`, from
  the copy and the steps of `public/constants.js`, the first time that it opens it.
  `public/board-picture.js` draws the board of each step with the classes of the board of the
  game, and `public/rules.css` styles the dialog
  ([decision 0015](../decisions/0015-build-the-rules-dialog-from-one-module.md)).
- The Worker answers `/online/new` and `/p/{code}` with `public/play.html`, which it fetches from
  the files through the `ASSETS` binding (`worker/playPage.js`), so the page keeps their headers.
  The page loads `public/play.js`, which creates or joins the game with `public/online-api.js`,
  keeps the seat and the nickname in `localStorage` with `public/seat-store.js`, talks to the
  WebSocket with `public/live-client.js`, and draws its views with `public/online-views.js`, its
  player cards with `public/online-players.js` and its texts with `public/online-texts.js`.
  `public/board-room.js` makes the board smaller when a long nickname would push the buttons of
  the end of a round out of the first screen of a phone held upright. The page
  reuses the board, the status, the cards, the messages and the rules dialog of the local game,
  and the outline of the last move of the computer game, which `findLastMoveCell` of
  `public/utils.js` finds by comparing the boards, and `public/online.css` styles its views, the
  end of a round and the rematch included. Its constants and its copy live in
  `public/online-constants.js`, apart from `public/constants.js`, so the local game loads none of
  its modules.
- The game against the computer loads `public/computer.js`, which plays a local game of the API
  and sends the computer's moves with its color. It reuses the board, the status, the cards and
  the rules dialog of the local game. `public/computer-player.js` runs the search of
  `public/computer-search.js` in the Web Worker of `public/computer-worker.js`, or in the page
  where the browser refuses the worker. `public/computer-settings.js` reads the level and who
  starts from the address and `localStorage`, and keeps the score in `sessionStorage`.
  `public/computer-setup.js` builds the setup dialog the first time that a control with
  `data-open-computer-setup` opens it, there and on the home page, and
  `public/computer-setup.css` styles it. `public/computer-texts.js` writes the texts,
  `public/computer-timing.js` reads the length of a drop from the motion tokens, and
  `public/computer.css` styles the page. Its constants, its levels and its copy live
  in `public/computer-constants.js`
  ([decision 0019](../decisions/0019-search-the-computer-moves-in-a-web-worker.md)).
- `design/` holds the sources that only the tests of the page read, outside `public/` so that the
  site does not serve them: `design/tokens.json`, the values of the look, and
  `design/words-to-avoid.js`, the words that no text of the game uses.
- `public/tokens.css` holds the design tokens: every token of `design/tokens.json`, under
  its name and with its value, which `public/tokens.test.js` checks, then the board geometry,
  the page width and the motion that the code owns. `public/style.css` and the style sheets of
  each page lay out the page from them, as described by [the screens of the
  mockups](../ai-workflow/design.md#the-screens), and write no value of their own
  ([decision 0021](../decisions/0021-take-every-value-of-the-look-from-the-design-tokens.md)).
  The fonts are served from `public/fonts/`, under the SIL Open Font License.
- `index.js` runs the Express app of `routes/` on the Worker, with the `nodejs_compat` flag. It and
  `worker/` hold all the code that loads a module of Cloudflare: the lint refuses one elsewhere
  ([decision 0031](../decisions/0031-stay-on-cloudflare-and-know-how-to-leave-it.md)).
- Each game lives in its own [Durable Object](https://developers.cloudflare.com/durable-objects/)
  (`worker/Game.js`), which saves its moves and plays them again in the engine of `app/` when it
  wakes up. The engine does not depend on Express or on Cloudflare.
- Each online game lives in its own `OnlineGame` Durable Object (`worker/OnlineGame.js`), named
  by its code, which keeps its seats, its moves, its rounds and its score
  (`worker/StoredOnlineGame.js`) and holds the WebSockets of both players with the hibernation
  API (`worker/liveRoom.js`). A rematch swaps its seats, and each socket reads its seat of the
  current round from the round it opened in. A quit gives the round to the other seat by forfeit,
  and drops the key of the seat that quit; before the guest joins, it deletes the game. `index.js`
  sends the WebSocket upgrades to it before Express.
- The [Rate Limiting binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)
  `GAME_START_LIMITER` counts the games that each client network starts, creates or joins.
- The unexpected errors reach the logs through `ErrorLog` alone (`worker/ErrorLog.js`): a
  `console` call anywhere else in the Worker would log the address of the request, with the code
  of the game ([decision 0026](../decisions/0026-log-the-errors-without-the-request.md)).

[docs/decisions/0002](../decisions/0002-host-on-a-cloudflare-worker-with-durable-objects.md),
[docs/decisions/0012](../decisions/0012-play-online-through-one-durable-object-per-code.md),
[docs/decisions/0013](../decisions/0013-serve-the-online-page-from-one-file-at-two-paths.md),
[docs/decisions/0016](../decisions/0016-swap-the-seats-for-a-rematch-on-the-same-code.md),
[docs/decisions/0017](../decisions/0017-end-an-online-game-that-a-player-quits-by-forfeit.md)
and [docs/decisions/0030](../decisions/0030-delete-an-online-game-that-its-host-cancels.md)
explain these choices.
