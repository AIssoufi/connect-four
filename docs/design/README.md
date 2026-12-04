# Design of the redesign

This folder is the source of truth for the look of the game: the redesign of the local game, the
rules panel, and online play. The owner validated these screens on 2026-12-03, before any code.

| File | What it holds |
| --- | --- |
| [`screens/`](screens/) | One PNG per screen, the target to match |
| [`reference/`](reference/) | The same screens as static HTML pages, with the exact values of every color, size and spacing |
| [`online-play.md`](online-play.md) | The technical proposal for online play, server and client |
| [`roadmap.md`](roadmap.md) | The tickets of the redesign, in order |

Open a page of `reference/` in a browser from the repository: it loads the fonts of
`public/fonts/`. Read its values, never copy its markup. Its inline styles were written to draw a
mockup; the page builds the same look from the tokens and the class names of
[Tokens](#tokens) and [Components](#components), in `public/` style sheets.

The names in the screens (Issoufi, Karim), the code `7KQ4M2` and the move numbers are examples.

## Principles

- **Dark and luminous.** A night blue page, a matte board, tokens that glow. No gradient washes.
- **The tokens carry the color.** The page around them stays neutral: white text, blue grays.
  Red and yellow only mean a player.
- **Never color alone.** A dot marks the red tokens and a ring the yellow ones, everywhere: on the
  board, in the player cards, in the status. The line that won gets a white ring. Keep every
  label and live region that the page has today.
- **One primary action per screen**, drawn as the light button. Everything else is secondary.
- **44 px touch targets**, at least, for every control.

## Tokens

Put these custom properties in `public/tokens.css`, loaded before `style.css`, and build every
rule from them. The values come from the screens.

```css
:root {
  /* Surfaces, from the page to the most raised */
  --color-bg: #0A0E1A;
  --color-surface: #111729;          /* cards, chips, inputs */
  --color-surface-inset: #0E1426;    /* cards inside a dialog or a panel */
  --color-surface-raised: #141B2F;   /* the card of the player to play */
  --color-surface-control: #141B30;  /* secondary buttons, kbd */
  --color-surface-dialog: #121931;   /* dialogs and bottom sheets */
  --color-board: #161E36;
  --color-hole: #070A14;             /* an empty cell */

  /* Lines */
  --color-border: #1F2742;
  --color-border-strong: #2A3456;    /* controls */
  --color-border-board: #27315A;
  --color-handle: #2F3A60;           /* bottom sheet handle, inactive pagination */
  --color-board-line: #5E6A99;       /* dashed circles, rim of the holes: 3:1 (WCAG 1.4.11) */

  /* Text, with its contrast on --color-bg */
  --color-text: #E8ECF7;             /* 16.3:1 */
  --color-text-secondary: #B4BBD3;   /* 10.1:1 */
  --color-text-muted: #8A93B0;       /* 6.3:1, and 5.6:1 on --color-surface-control */

  /* Players */
  --color-red: #FF4D6D;
  --color-yellow: #FFD23F;
  --glow-red: rgba(255, 77, 109, 0.5);
  --glow-yellow: rgba(255, 210, 63, 0.42);
  --token-marker: rgba(0, 0, 0, 0.55); /* the dot of red, 3.3:1 */
  --token-marker-ring: rgba(0, 0, 0, 0.55); /* the ring of yellow, 4.3:1 */

  /* States */
  --color-online: #3DDC97;
  --color-warning: #FFA94D;
  --color-danger: #FF7A85;
  --color-danger-text: #FF9AA3;
  --color-info: #7AA2FF;
  --color-scrim: rgba(5, 7, 14, 0.74); /* behind a dialog, with backdrop-filter: blur(6px) */

  /* Type */
  --font-display: 'Space Grotesk', Inter, system-ui, sans-serif;
  --font-body: Inter, system-ui, sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, monospace;

  /* Radii */
  --radius-xs: 6px;    /* kbd */
  --radius-sm: 10px;   /* buttons inside a banner */
  --radius-md: 12px;   /* buttons, icon buttons */
  --radius-lg: 14px;   /* inputs, banners, chips, primary buttons */
  --radius-xl: 20px;   /* cards */
  --radius-2xl: 24px;  /* panels */
  --radius-3xl: 28px;  /* dialogs, bottom sheets */
  --radius-pill: 999px;

  /* Shadows */
  --shadow-board: 0 30px 60px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.06);
  --shadow-card-active: 0 0 0 4px rgba(255, 210, 63, 0.08), 0 20px 40px rgba(0, 0, 0, 0.35);
  --shadow-dialog: 0 40px 80px rgba(0, 0, 0, 0.6);
}
```

The card of the player to play takes the color of that player: a 1 px border of the player's
color at 55 % opacity and the `--shadow-card-active` ring in the same color at 8 %. The cards of
the screens are yellow because yellow plays next; a red turn uses `rgba(255, 77, 109, …)`.

### Type

| Use | Font | Size / weight | Example |
| --- | --- | --- | --- |
| Home title | display | 64 px / 700, line height 1.02, letter spacing -0.035em | « Alignez quatre jetons. » |
| Screen title | display | 48 px / 700, -0.03em | « Invite ton adversaire », « Karim a gagné » |
| Game status, desktop | display | 40 px / 700, -0.02em | « Au tour de jaune » |
| Dialog title | display | 28 to 34 px / 700 | « Comment jouer » |
| Status, mobile | display | 28 px / 700 | « À toi de jouer » |
| Player name | display | 22 px / 700 (15 px / 700 Inter in mobile chips) | « Jaune » |
| Card title | display | 20 px / 700 | « À distance » |
| Lead text | body | 16 to 18 px / 400, line height 1.5, secondary color | |
| Body, buttons | body | 15 px / 600 (700 for primary buttons) | |
| Small text | body | 13 to 14 px / 400, muted color | « 17 jetons restants » |
| Eyebrow | body | 12 to 13 px / 600, uppercase, letter spacing 0.12em, muted | « COUP N° 8 » |
| Link, code | mono | 15 px / 500; code tiles 26 to 30 px / 700 | `7KQ4M2` |

### Fonts

The Content-Security-Policy of `public/_headers` only allows the site itself, so the fonts are
served from `public/fonts/`, never from Google Fonts. The files are the Latin subsets of
[Fontsource](https://fontsource.org/) 5.3.0, under the SIL Open Font License (the `OFL-*.txt`
files next to them): Inter 400, 500, 600 and 700, Space Grotesk 500 and 700, JetBrains Mono 500
and 700. Declare them with `@font-face` and `font-display: swap`, and preload Inter 400 and
Space Grotesk 700 from each page.

## Components

Each component is a set of CSS classes, built from the tokens, and a JavaScript module of
`public/components/` when it needs a script. The screens are modules of `public/screens/`.
[`online-play.md`](online-play.md) proposes this layout; its ticket records it in a decision.

### Board

[`06-board-component`](screens/06-board-component.png). The board of today, redrawn; its
behavior, its labels and its keyboard stay.

- **Frame**: `--color-board`, a 1 px `--color-border-board` border, `--shadow-board`, a radius of
  45 % of a cell. At full size a cell is 64 px, the gap between cells 14 px and the padding
  20 px, so the board is 582 px wide. Keep the idea of the `--board-width` formula of
  `style.css`, which shrinks the board to fit the width and the height of the screen, with these
  new proportions in place of its 700 px and 58 px tokens.
- **Empty cell**: `--color-hole` with an inner shadow, as a hole in the board, and a rim of 3 %
  of the cell, at least 1 px, in `--color-board-line`: the hole and the board are too close to
  tell apart without it.
- **Token**: the player's color, a light inner edge on top and a dark one below, a glow of 35 % of
  its size in the player's glow color, and its marker: a dot of 30 % for red, a ring of 50 % for
  yellow.
- **Column strip**: one 72 px button per column above the board, showing a dashed
  `--color-board-line` circle. On hover or focus of a playable column: the token of the player
  to play, a 5 % white band behind that column of the board, and a dashed ring of the player's
  color in the cell where the token will land. A full column is at 40 % opacity.
- **Win**: the four tokens get a white outline of 5 % of the cell with an offset of 7 %, and a
  stronger glow; every other token drops to 28 % opacity.
- **Game over or not your turn**: the strip shows dark dashed circles and does nothing.
- **Opponent's aim (online)**: on your screen, while the opponent hovers a column, that column
  shows their token, band and landing ring, exactly as a local hover, and the status adds
  « Karim vise la colonne 3 ». The strip stays disabled for you.

### Player card

Desktop: 200 px wide, padding 24, `--radius-xl`, `--color-surface`, a 1 px `--color-border`
border. It shows a 44 px token, the name, a line of small text, and one of these states:

| State | Look | Screens |
| --- | --- | --- |
| Waiting | the default | 01 Rouge |
| To play | the player's border and ring, a pill « À toi » or « Son tour » | 01 Jaune, 11 Karim |
| Winner | the same, with the pill « Gagnant » and a trophy icon | 03, 16 |
| Online | a 7 px `--color-online` dot and « En ligne » | 11 |
| Offline | a dashed border, the token at 35 % opacity, « Hors ligne » in muted text | 13 |
| You (online) | « (toi) » after the name, or « Toi · 17 jetons » | 09, 11 |

Local games show a bar of the tokens left (6 px, the player's color, over `--color-border`).
Mobile: two chips side by side, 12 px padding, `--radius-lg`, a 28 px token, the name in 15 px
and one line of 12 px.

### Buttons and links

| Kind | Look | Use |
| --- | --- | --- |
| Primary | `--color-text` background, `--color-bg` text, 700, 48 px high, `--radius-lg` | one per screen: « Rejouer », « Créer une partie » |
| Player | the player's color as background, dark text, a glow of that color | « Rejoindre la partie » (yellow, the color of the guest) |
| Secondary | `--color-surface-control`, a 1 px `--color-border-strong` border | « Nouvelle partie », « Annuler » |
| Ghost | no background, `--color-text-secondary`, an icon and a label | « Règles », « GitHub » in the header |
| Icon | 44 × 44, secondary look, an `aria-label` | mobile header |
| Danger | `--color-danger` at 10 % background, a 50 % border, `--color-danger-text` | « Quitter » in its confirmation |
| Disabled | `--color-border-strong` background, muted text, `aria-disabled="true"` | « Rejoindre » before the code is complete |

**Focus**, which the screens do not draw: every control gets `outline: 3px solid
var(--color-text); outline-offset: 2px` on `:focus-visible`, and the column buttons keep their
inner outline of today.

### Other pieces

- **Header**: the logo (four tokens in a square, the SVG of the screens), « Puissance 4 » in
  display 22 px, then on the right the ghost links « Règles » and « GitHub », and the screen's
  action. The logo links to the home page. Mobile: 28 px logo, 18 px name, icon buttons.
- **GitHub link**: the screens draw a placeholder icon. Use the official GitHub mark from
  <https://github.com/logos>, in `--color-text-secondary`, linking to the repository of the game,
  <https://github.com/AIssoufi/connect-four>, and named « GitHub, code source du jeu » for screen
  readers. It replaces « Réalisé par @aissoufi ».
- **Without JavaScript**: below the header, a warning banner in a `<noscript>` says that the game
  needs JavaScript.
- **Status block**: an eyebrow (« COUP N° 8 », « PARTIE TERMINÉE · 14 COUPS »), the status as an
  `h1` in an `aria-live="polite"` region with a 26 px token of the player before it, and an
  optional line below. Before the `h1`, a line hidden from view names the last move for screen
  readers (« Rouge a joué colonne 4, ligne 6. », online « Karim a joué… » or « Tu as joué… »).
- **Pill**: `--radius-pill`, 6 to 8 px by 12 to 14 px, 12 to 13 px / 600. Presence pill: a 7 px
  dot with a glow of its color (« En direct », « Connecté en direct avec Issoufi »).
- **Score pill**: the two names with their color dots and the score in display 20 to 22 px,
  `0 : 1`.
- **Banner** ([`05-error-messages`](screens/05-error-messages.png)): an icon, the message in 15 px,
  an optional button; the tone's color at 8 % as background and 40 to 45 % as border. Warning
  (`--color-warning`) for a refused move, danger for a lost connection or a missing game, info
  for a move after the end. `role="status"`, or `role="alert"` for danger. It replaces the red
  text of `#game-message`.
- **Dialog** ([`13`](screens/13-opponent-disconnected.png), [`14`](screens/14-rules-desktop.png),
  [`18`](screens/18-quit-confirm.png)): `--color-scrim` with `backdrop-filter: blur(6px)` over the
  page, the dialog in `--color-surface-dialog`, `--radius-3xl`, padding 32 to 36, `--shadow-dialog`.
  Use `<dialog>` with `showModal()`: it traps the focus and closes on Escape. A 64 px round icon
  in the tone's color at 12 % heads the short dialogs.
- **Bottom sheet** ([`15`](screens/15-rules-mobile.png)): the mobile form of a dialog, anchored to
  the bottom, radius 28 on top, a 40 × 5 handle.
- **Input**: 52 px high, `--color-surface`, a `--color-border-strong` border, 16 px text (no zoom
  on iOS), a visible `<label>`. Placeholders use `--color-text-muted`: the mockups draw them in
  `#6B7494`, which reaches only 3.9:1.
- **Code tiles** ([`09`](screens/09-invite.png), [`19`](screens/19-join-by-code-mobile.png)): six
  tiles in mono 700. To type a code, use one `<input>` with `autocomplete="one-time-code"`,
  `inputmode="text"`, `maxlength="6"`, `autocapitalize="characters"`, drawn as the tiles; the
  current tile gets a 2 px `--color-text` border and a 4 px ring at 10 %.
- **Kbd**: 24 to 26 px high, `--radius-xs`, the secondary control look, 12 px / 600.

## Screens

| # | Screen | Mode | What it shows |
| --- | --- | --- | --- |
| 01 | [Local game, desktop](screens/01-local-game-desktop.png) | local | Yellow to play, hovering column 5 |
| 02 | [Local game, mobile](screens/02-local-game-mobile.png) | local | The same game at 390 px |
| 03 | [Local win, desktop](screens/03-local-win-desktop.png) | local | A diagonal win, « Rejouer » |
| 04 | [Local draw, mobile](screens/04-local-draw-mobile.png) | local | A full board |
| 05 | [Error messages](screens/05-error-messages.png) | both | The four banners |
| 06 | [Board](screens/06-board-component.png) | both | The board alone |
| 07 | [Home](screens/07-home.png) | both | Mode choice, nickname, code, rules |
| 08 | [Join by link, mobile](screens/08-join-by-link-mobile.png) | online | The guest opens the link |
| 09 | [Invite](screens/09-invite.png) | online | The host waits, with the link and the code |
| 10 | [Online game, guest](screens/10-online-game-guest-mobile.png) | online | The guest's turn, a token ready to drop |
| 11 | [Online game, host](screens/11-online-game-host-desktop.png) | online | The same moment, on the host's screen |
| 12 | [Online win and rematch](screens/12-online-win-rematch-mobile.png) | online | The guest won and gets a rematch offer |
| 13 | [Opponent disconnected](screens/13-opponent-disconnected.png) | online | The game waits for the opponent |
| 14 | [Rules, desktop](screens/14-rules-desktop.png) | both | Three illustrated steps |
| 15 | [Rules, mobile](screens/15-rules-mobile.png) | both | The same, one step at a time |
| 16 | [Online loss](screens/16-online-loss-desktop.png) | online | « Proposer une revanche » |
| 17 | [Opponent left, mobile](screens/17-opponent-left-mobile.png) | online | A win by forfeit |
| 18 | [Quit confirmation](screens/18-quit-confirm.png) | online | « Quitter la partie ? » |
| 19 | [Join by code, mobile](screens/19-join-by-code-mobile.png) | online | Typing the code |
| 20 | [Game unavailable, mobile](screens/20-game-unavailable-mobile.png) | online | A full, finished or expired game |

Every page also works at the other width: the desktop pages are fluid down to 360 px, and the
mobile screens are the phone layout of the same pages.

### Layout

- **Wide (960 px and more)**: the player cards beside the board, as in 01.
- **Medium (600 to 959 px)**: the two player cards in a row above the board, in their mobile
  chip form.
- **Narrow (below 600 px)**: the mobile screens. Header actions become icon buttons; the
  primary action of an end screen takes the full width at the bottom.

### Steps that the screens do not draw

| Where | What to do |
| --- | --- |
| « Copier le lien » (09, 13) | The button shows a check and « Lien copié » for 2 seconds, and the live region says it |
| « Partager » (09) | `navigator.share()` with the link; the button is hidden where the browser has no share |
| « Coller » (19) | Reads the clipboard, keeps the first 6 letters and digits |
| Rules, mobile (15) | Steps 2 and 3 reuse the boards and the texts of 14; « Suivant » becomes « C'est parti » on step 3 |
| Rules, first visit | Nothing opens by itself; the home page shows the link « Première fois ? Voir comment jouer » |
| API docs (07) | After the rules link, the home page shows the link « Documentation de l’API », to `/api/v1/`, with a code icon, in the same secondary look |
| « Proposer une revanche » (16) | The button becomes a disabled « En attente de Karim… » with an « Annuler » link. If Karim declines: an info banner « Karim a décliné la revanche. » |
| Rematch accepted (12, 16) | Both screens start the next game, colors swapped; the score stays |
| Quit, mobile (10) | The quit icon opens the confirmation of 18 as a bottom sheet |
| Opening a link (08) | « Connexion à la partie… » with the three dots, until the server answers |
| Connection lost on your side | The presence pill turns `--color-warning`: « Reconnexion… »; moves are disabled until it is back |
| « Nouvelle partie », local | Starts a new game at once, as today: both players are at the same screen |

### Motion

All motion stops under `prefers-reduced-motion: reduce`.

- **Drop**: the token falls from the strip to its cell in `200ms + 35ms × rows`, with
  `cubic-bezier(0.5, 0, 0.75, 0)`, then settles with a 2 px bounce of 120 ms.
- **Win**: the white rings appear one after the other, 60 ms apart, each scaling from 1.15 to 1
  in 300 ms.
- **Dialog**: fades in and grows from 0.96 to 1 in 180 ms; a bottom sheet slides up in 240 ms.
- **Waiting dots** (09, 11, 13): the three dots pulse in turn, 1.2 s a cycle.

## Copy

Every text is French, and lives in `public/constants.js` with the others. The screens give each
text in its final words. A few rules:

- « tu » to the player, as in the screens.
- The typographic apostrophe `’` and a non-breaking space before `:`, `?` and `!`.
- The names of the players replace the colors in online games: « Au tour de Karim ». Local
  games keep « Au tour de jaune ».
- A nickname is optional, 1 to 20 characters, trimmed; without one, a player is named after
  their color (« Rouge », « Jaune »).
