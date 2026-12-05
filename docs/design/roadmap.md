# Roadmap of the redesign

The tickets that turn the screens of this folder into the game, in the order to take them. The
master creates each one as a GitHub issue in English, with these words, and adds it to Project 12.
Each ticket ends with a pull request that the owner sees through its before and after
screenshots, at 1440 px and 390 px wide at least.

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

The server side of [online-play.md](online-play.md), with no page yet:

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
[computer-player.md](computer-player.md).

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
