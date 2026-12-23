# Roadmap of the redesign

The tickets that turn the screens of this folder into the game, in the order to take them. The
master creates each one as a GitHub issue in English, with these words, and adds it to Project 12.
Each ticket ends with a pull request that its session merges on its own once every check is green
([Life of a ticket](../ai-workflow/ticket-lifecycle.md)): the owner reads no pull request. A
ticket that changes the look lists its new captures, at 1440 and 390 px, in one deviation that is
not blocking, which the owner and the designer read after the merge
([decision 0024](../decisions/0024-merge-a-new-capture-and-report-it-as-a-deviation.md)).

Every ticket also meets these, so they are not repeated below:

- It matches its screens in [`screens/`](screens/), with the values of [`reference/`](reference/)
  and the tokens and components of [README.md](README.md).
- The page keeps working with the keyboard alone and with a screen reader, as today: no label,
  live region or focus order is lost. Text keeps a contrast of 4.5:1, touch targets 44 px.
- New texts are French and live in `public/constants.js`.
- `pnpm lint` and `pnpm test` pass, with tests for the new behavior.
- A choice with alternatives gets its record in `docs/decisions/`, and a change of the stack its
  step in `docs/evolution.md`, with figures.
- The README keeps the structure that ticket 8 gave it, as
  [docs/ai-workflow/design.md](../ai-workflow/design.md#the-readme) says; the ticket updates the
  sections it changes. Tickets 1 to 8 followed `readme-target.md`, which ticket 8 removed.

## 1. Restyle the local game

Priority P1. Screens 01 to 06.

The current page, with the new look: no new feature and no change of the API.

- Add `public/tokens.css` and declare the fonts of `public/fonts/` (already in the repository).
- The header: logo, the GitHub link with the official GitHub mark, « Nouvelle partie ».
  « Réalisé par @aissoufi » goes. « Règles » comes with ticket 2.
- The status block, with the move number.
- The player cards, with the tokens left, and their states « waiting » and « to play ».
- The board: frame, holes, tokens and their markers, the column strip with the token preview,
  the column band and the landing ring; the win rings and the dimming of the other tokens.
- The win and draw screens, with « Rejouer ».
- The banners in place of the red message, with their tones (warning, danger, info).
- The motion of [Motion](README.md#motion), and nothing of it under reduced motion.
- The three layouts of [Layout](README.md#layout).
- The favicon takes the logo of the header.
- `docs/screenshot.png` is taken again.

Out of scope: the rules, the home page, online play.

## 2. Add the rules dialog

Priority P2. Screens 14 and 15. Depends on 1.

- « Règles » in the header opens the dialog; the mobile header gets its icon button.
- Desktop: a `<dialog>` with the three illustrated steps, each with a small board drawn by the
  board component, the keyboard shortcuts and « C'est parti ».
- Mobile: a bottom sheet, one step at a time, « Passer », « Suivant », then « C'est parti ».
- It closes on « Fermer », Escape, « C'est parti », or a click on the scrim, and gives the focus
  back to the button that opened it.

## 3. Serve online games

Priority P1. No screen. Can start at once, in parallel with 1.

The server side of [online-play.md](../online-play.md), with no page yet:

- The `OnlineGame` Durable Object, its `ONLINE_GAMES` binding and its migration, also in the
  `previews` block of `wrangler.jsonc`.
- The short codes, the seats and their keys.
- `POST /online`, `GET /online/{code}`, `POST /online/{code}/join`, and the WebSocket of
  `GET /online/{code}/live`, through the default export of `index.js`.
- The live messages: `hello`, `state`, `aim`, `play`, presence, `error`. Rematch and quit come in
  tickets 6 and 7.
- `public/api/v1/openapi.yaml` gets the HTTP routes, and `docs/online-protocol.md` the messages.
- The decision record of online play: WebSockets with hibernation, the code as the name of the
  object, the seat keys.

## 4. Play online

Priority P1. Screens 08 to 11, 13 and 20. Depends on 1 and 3.

- `public/online-new.html` at `/online/new`: it creates the game and shows the invitation (09):
  the link, « Copier le lien » and its confirmation, « Partager » where the browser can share,
  the code in tiles, the two seats, « Annuler ».
- `public/play.html`, served by the Worker at `/p/{code}`, through an `ASSETS` binding:
  - a guest without a seat sees the invitation (08), with an optional nickname, and joins;
  - a full, finished or unknown game shows screen 20;
  - with a seat, the game (10, 11): names instead of colors, presence, the opponent's aim, the
    two-tap drop on touch screens, « Connexion à la partie… » while it connects;
  - a lost opponent shows the dialog of 13; a lost connection on your side, « Reconnexion… ».
- The seat key in `localStorage`, so a reload keeps the seat.
- A test of the whole Worker where two clients play a game to the end.

## 5. Add the home page

Priority P1. Screens 07 and 19. Depends on 2 and 4.

- `/` becomes the home page (07): the title, the nickname, « À distance » to `/online/new`,
  « Sur cet écran » to the local game, « J'ai un code », « Première fois ? Voir comment jouer ».
- The local game moves to `/local`. The logo of every page links to `/`.
- `public/code.html` at `/code` (19): six tiles over one input, « Coller depuis le
  presse-papiers », « Rejoindre » enabled at 6 characters, then `/p/{code}`.
- The nickname typed on the home page is kept in `localStorage` and filled in the next time.
- `scripts/live-check.sh`, `index.test.js` and the `404` page follow the new pages.

## 6. Rematch and score

Priority P2. Screens 12 and 16. Depends on 4.

- The end of an online game: « Tu as gagné » or « Karim a gagné », the score pill, the win
  rings.
- « Proposer une revanche », its waiting state with « Annuler », and the banner when it is
  declined.
- The offer on the other side, « Accepter » and « Non merci ».
- The next round on the same code, colors swapped, the score kept.

## 7. Quit an online game

Priority P2. Screens 17 and 18. Depends on 4.

- « Quitter la partie » in the header (an icon on mobile) opens the confirmation (18), a dialog
  on desktop and a bottom sheet on mobile.
- The other player wins by forfeit (17): « Nouvelle partie à distance », « Retour à l'accueil ».

## 8. Rewrite the README

Priority P2. Depends on 5, and on 6 and 7 for its pictures.

- The README takes the structure and the words of `readme-target.md`, with
  the real figures in place of its placeholders.
- Its pictures, in `docs/readme/`, come from the live site, never from the mockups: the hero, the
  four pictures of the table, the overview of the screens, and a GIF of two windows playing the
  same game, under 5 MB. Images at 2× for sharp screens, compressed.
- The content that leaves the README moves, unchanged in substance, to `docs/api.md`,
  `docs/development.md` and `docs/deployment.md`; the links that pointed to its sections follow.

## 9. Play against the computer

Priority P1. Screens 21 to 24. Depends on 1 to 5, which shipped. Its technical proposal is
[computer-player.md](../computer-player.md).

The server and the API do not change: a game against the computer is a local game of the current
API, and the page plays its second player.

- The setup (21): the level cards « Facile », « Moyen » and « Difficile », and « Qui commence ? »
  with « Moi », « L'ordinateur » and « Au hasard ». A dialog on desktop and a bottom sheet on
  mobile, which remembers the last choice in `localStorage`. « Changer de niveau » opens it from
  the game.
- `public/computer.html` at `/computer?level=moyen&first=me`: a reload keeps the settings and
  starts a new game.
- The search: a pure module, `public/computer-search.js`, run by a module Web Worker,
  `public/computer-worker.js`, so the page never freezes. Bitboards, negamax with alpha-beta
  pruning, a transposition table, and iterative deepening under a time budget. The three levels
  are constants of `public/computer-constants.js`, with the copy of the page as for the online
  game, and `public/_headers` writes out `worker-src 'self'`. Each level draws among the moves
  within a margin of its best one, so that two games rarely repeat (decision 0019).
- The computer's moves go through `POST /game/{gameId}/play` with its color, no sooner than
  500 ms after the player's token has landed. The page stops the worker of a game that it leaves.
- The game (22, 23): « L'ordinateur réfléchit », the player card of the computer, and the outline
  of its last move with « L'ordinateur a joué en colonne 5. ».
- The end (24): « Tu as gagné », « L'ordinateur a gagné » or « Match nul », « Prendre ma
  revanche » or « Rejouer », and the score of the session, per level.
- The tests: the search without a browser, a match of 20 games that « Difficile » wins at least
  18 times against « Facile », and the page in jsdom with a fake worker.

Three tickets follow this one and depend on it:

- the mode list of the home page (07), with its pill and its lead text:
  [#189](https://github.com/AIssoufi/connect-four/issues/189);
- the outline of the online opponent's last move:
  [#190](https://github.com/AIssoufi/connect-four/issues/190);
- the README, its tagline, a bullet in *What it does* and one in *How it is built*, and its
  pictures of the home page, once the two others shipped:
  [#191](https://github.com/AIssoufi/connect-four/issues/191).

## 10. Apply the decisions of 2026-12-06

Priority P1. Screens 01 to 26. Depends on 9, on
[#189](https://github.com/AIssoufi/connect-four/issues/189) to
[#191](https://github.com/AIssoufi/connect-four/issues/191) and on
[#201](https://github.com/AIssoufi/connect-four/issues/201).

The owner settled on 2026-12-06 the 33 differences that the audit of the live site found, in
[the decision document](https://claude.ai/artifact/KFf1Ba4ZzTVVKK7iVKg4Xk), and
[README.md](README.md), [`tokens.json`](../../design/tokens.json) and
[`copy-guide.md`](copy-guide.md) now say what each decision asks. Five tickets, in this order;
each names the decisions it covers.

### 10.1 The tokens of the design system

C2, C3, J1, M5, M6, and C5, C6, M7, M8, S1, S2, C7, M9, J4, S3, M10, C8, M11 from [the
questions document](https://claude.ai/artifact/H2r7GBCMk1oKy19bJ52ypM) (in French). C1 and T14
land here too, since the rule of stylelint refuses what they remove.

- `public/tokens.css` declares every token of `design/tokens.json`, under its name and with
  its value, and keeps the tokens that the code owns (see [Tokens](README.md#tokens)). The five
  surfaces and `--shadow-card-active` go, as « Renamed on 2026-12-06 » says.
- Every rule of `public/*.css` takes its colors, font sizes, radii, spacing, tints, halos and
  shadows from the tokens: the 29 tints through `color-mix()` and the four `--alpha-*`, the 20
  font sizes through the eight `--text-*`, the 2, 3 and 8 px radii through `--radius-2xs` and
  `--radius-xs`, the halos through `--glow-ratio` and `--glow-ratio-win`: every token of the
  board at every size, others from 40 px only (J4).
- The spacings off the scale take the nearest step of 4 px, the upper one when halfway: 6 → 8,
  10 → 12, 14 → 16, 18 → 20, 22 → 24, 26 → 28, and 2, 3 and 5 take `--space-1` (M7). At 320 px,
  the board of the local game follows the height of the screen, as in the other modes.
- Every ring of selection takes `--ring-width`, and the cutout of a draw `--ring-cutout` (S2).
  The opacities take `--opacity-disabled` and `--opacity-faded`, the waiting dots at rest
  included (C5, C7). No presence dot glows,
  « En ligne » included (C6). The home title takes `--text-3xl` up to 959 px wide, then
  `--text-4xl` from 960 px (M8).
- On hover and keyboard focus, the two flat rows of the mode list take `--color-surface-raised`,
  and the border of the online row goes from `--alpha-line` to `--alpha-dash`; every chevron
  slides `--space-1` to the right, but stays still under reduced motion (M9, M10); the note of
  `alpha-dash` names that border (C8). Every icon box of the list takes `--color-surface-accent`,
  as screen 07 draws it, and that color never fills a row.
- Below 600 px, the title of every bottom sheet takes `--text-xl`: the rules, the computer setup
  and the quit confirmation (M11).
- **stylelint** joins `pnpm run lint`, with a rule of the project, `connect-four/design-tokens`:
  in `public/*.css`, outside `public/tokens.css`, a `color`, `background`, `border-color`,
  `outline-color`, `fill`, `stroke`, `box-shadow`, `font-size`, `border-radius`, `gap`, `padding`,
  `margin`, their longhands, or `opacity` takes a `var()`, `0`, `inherit`, `currentColor`,
  `transparent`, `auto`, `none`, or a `calc()`, `min()`, `max()` or `clamp()` of tokens and
  unitless numbers, nothing else; a tint is a `color-mix()` of tokens. `opacity` also takes 0 and
  1 (C5). `50%` goes in `border-radius` only, for a circle; a pill keeps `--radius-pill`. The
  block `@media (forced-colors: active)` keeps the system colors (S1). In `box-shadow`, the rule
  checks the lengths as the colors, 0 still allowed, and accepts the keyword `inset` (S2). The
  geometry of the board, computed from its tokens, stays as it is: its border and the thinnest
  rim of a hole take two tokens of the code, `--board-border-width` and `--cell-rim-min-width`
  (S3).
- **The tokens test**, `public/tokens.test.js`: it reads `design/tokens.json` and the
  `:root` of `public/tokens.css`, and fails on a token of the first missing from the second or
  with another value (colors compared in lower case), and on a token of the second that the first
  does not hold, outside `--board-*`, `--cell-*`, `--strip-*`, `--column-band-*`,
  `--page-max-width`, `--motion-*` and `--ease-*`.
- A decision record: why the values have one source, and why stylelint.

### 10.2 One header on every page

M1, M2, R3, T5, J2, M4, C4, and C9, M12, M13, T16 from [the questions
document](https://claude.ai/artifact/H2r7GBCMk1oKy19bJ52ypM) (in French), which the designer
settled: C9 for every HTTP method, M12 with « Cancel » secondary. Screens 01 to 26.

- One header module, `public/header.js`, that every page uses, the page not found and the API
  documentation included: the logo and « Puissance 4 », the presence pill of online games,
  « Règles », « GitHub », then the action of the page from [Other pieces](README.md#other-pieces).
  « Règles » opens the rules dialog on every page; « Première fois ? Voir comment jouer » goes.
  « Quitter » stays at the end of an online game, and then leads home without asking.
- The page to type a code loses its back arrow and puts its title in the page (19).
- The page not found (26): the header, « Page introuvable », one sentence and « Retour à
  l’accueil », and a board beside them from 600 px wide, hidden below as on the home page (M13).
- The API documentation (25): the header, then Swagger UI in a dark theme built from the tokens,
  GET in `--color-info`, POST in `--color-online`, PUT and PATCH in `--color-warning`, DELETE in
  `--color-danger` (C9). Its content stays in English, with the texts of the OpenAPI document,
  which holds them; screen 25 sets only the look (T16). The parts that screen 25 does not draw
  take the tokens of the pieces next to them, the syntax highlighting is off, « Execute » is the
  only primary button and « Cancel » a secondary one, like « Try it out » (M12).
- **The header test**, `public/header.test.js`: it loads every HTML page of `public/` and the
  page not found in jsdom, and fails on a page without the header, or with its items in another
  order.
- A decision record: why one module builds the header.

### 10.3 The texts

T1 to T15, T17 and T19 from [the questions
document](https://claude.ai/artifact/H2r7GBCMk1oKy19bJ52ypM) (in French). The designer settled
T17; the proposal of T19 applies until the designer decides. All screens.

- Every text follows [`copy-guide.md`](copy-guide.md): « tu » everywhere, links and the 18
  messages included, `’`, the non-breaking spaces, the neutral words for the opponent, one word
  for each thing, the fixed lines of its table. The picture of the link previews,
  `public/link-preview.png`, takes the new title and text of the home page.
- The texts that a screen draws take its words: the invitation (09), the joining player (08),
  the opponent offline (13), the quit dialog (18) and the goal of the rules (14).
- The names that screen readers hear on the cards say « victoire », the word of the pill, rather
  than « gagnant »: a name heard takes the words that show, and « gagnant » joins the « Not »
  column of the guide (T17). A cell of the winning line is read « jeton aligné », and the line
  under the status says « Jetons alignés : … » when several lines win, the word that this line
  says of a single line (T19).
- The line under the board of the local game and step 1 of the rules wait for 10.5, which makes
  a tap aim: until then, the local game plays on the first tap and says so.
- The mode list and the home text take one order: « À distance », « Contre l’ordinateur »,
  « Sur cet écran » (T13). The badge « Nouveau » goes (T14).
- **The copy test**, `public/copy.test.js`: it reads every string of `public/constants.js` and
  the constants of the pages, and fails on « vous » or « Vous » outside the strings of the two
  players together that the guide allows, on `'`, on a plain space before `:` `?` `!` `;`, and on
  a word of the « Not » column of the guide.

### 10.4 Cards, buttons and tokens

C1, J3, M3, M14 and M16 from [the questions
document](https://claude.ai/artifact/H2r7GBCMk1oKy19bJ52ypM) (in French), which the designer
settled. Screens 01, 02, 08, 09, 11, 13, 22, 23.

- One player card in the three modes (M3): the token, the name, « 17 jetons »; « Toi · 17
  jetons » for your own card, never « (toi) »; a line of presence online; the bar of the tokens
  left on desktop in every mode; « Victoire » as the pill of the winner. Against the computer,
  your card takes the nickname of the device, else your color. The seat of the host on the
  invitation says « Toi · en ligne » (09).
- The chip of the online opponent always says « ● 17 jetons » on one line, the 6 px dot of their
  presence green while they are online and muted once they are away (M14).
- The card of a player who left is dashed, its token faded, while the game goes on only (13).
  Once the game is over, the card keeps the look of its result, the winner's ring and pill
  « Victoire » included; the presence line and the pill of the header say the player left
  (M16).
- « Rejoindre la partie » becomes the primary button (C1); the kind « Player » goes.
- The local game outlines the last move and says « Rouge a joué en colonne 5. » under the status
  (J3).

### 10.5 Play by aiming the board

P1, R2, T3, T4. Screens 01, 02, 14, 15.

- The whole column plays: the pointer on any cell of a column aims it as its button does, and a
  click anywhere in it plays, as [Board](README.md#board) says. The cursor is a pointer on a
  playable column only. The cells take no focus.
- Touch screens, in the three modes: a first tap anywhere in a column aims, a second plays.
- The line under the board and step 1 of the rules take the texts of the copy guide.
- Tests in jsdom: a click on a cell of each row plays in its column; nothing on a full column,
  out of turn or after the end; a tap aims then plays.
- A button of the strip keeps its message for a full column or a game over, which the keyboard
  and screen readers need; a cell then does nothing.
- The online game says the line of a touch screen before any tap too, which it left empty.

The README then takes the four answers of R1 to R4: it keeps « souvent » for Facile, drops its
note on the single tap, says that « Règles » is on every page, and says 320 px once #201 has
shipped. Since [decision
0020](../decisions/0020-present-the-features-and-the-architecture-on-pages-of-their-own.md),
these promises are in [`docs/features.md`](../features.md), which already said « often » and
320 px.

## 11. Keep design and code the same

Priority P2. Depends on 10.

### 11.1 The page of the components

M15 and T18 from [the questions
document](https://claude.ai/artifact/H2r7GBCMk1oKy19bJ52ypM) (in French), which the designer
settled as proposed: the common header without an action, « Composants » as the eyebrow and
title of the page, the names of the components, states and tokens in English, marked
`lang="en"`, and each state with its name under it, then the tokens of the component. The
designer draws the screen of this page from what it shows.

- `/design`, a page of the site, outside the navigation and with `noindex`, that shows each
  component of [Components](README.md#components) in each of its states, built from the real
  modules of `public/` and not from copies: the header with each action, the buttons, the
  tokens, the player cards, the board aimed, won and full, the banners, the dialog, the mode
  list, the level cards, the inputs. Under each, its name and its tokens.
- The owner draws a new screen from this page; its link goes into `docs/design/README.md` and
  into the README of the repository, under *How it is built*.

### 11.2 The visual test

- Playwright, in a job of the CI, captures each page of the site and `/design` at 1440 and
  390 px, with the fonts loaded and the motion off, and compares them with the approved captures
  of `tests/visual/`. A difference fails the job and attaches the before, the after and their
  difference.
- A pull request that changes the look updates the captures it changes, and the ticket session
  lists each new capture in a deviation that is not blocking, which the owner reads after the
  merge ([decision 0024](../decisions/0024-merge-a-new-capture-and-report-it-as-a-deviation.md)).
- A decision record: why Playwright, its cost in time of CI, and what it does not catch.
