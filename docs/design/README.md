# Design of the redesign

This folder is the source of truth for the look of the game: the redesign of the local game, the
rules panel, online play, and the game against the computer. The owner validated these screens on
2026-12-03, before any code, then on 2026-12-05 those of the computer player (21 to 24) and a new
home page (07). On 2026-12-06 the owner settled the 33 differences that an audit of the live site
found ([the decision document](https://claude.ai/artifact/KFf1Ba4ZzTVVKK7iVKg4Xk), in French), redrew every screen with those decisions,
added the API documentation (25) and the page not found (26), and set up the design system below.

| File | What it holds |
| --- | --- |
| [`screens/`](screens/) | One PNG per screen, the target to match |
| [`reference/`](reference/) | The same screens as static HTML pages, with the exact values of every color, size and spacing |
| [`roadmap.md`](roadmap.md) | The tickets of the redesign, in order |
| [`copy-guide.md`](copy-guide.md) | The voice and the words of every text |

Outside this folder, beside the code that they describe or check:

| File | What it holds |
| --- | --- |
| [`docs/online-play.md`](../online-play.md) | The technical proposal for online play, server and client |
| [`docs/computer-player.md`](../computer-player.md) | The technical proposal for playing against the computer |
| [`design/tokens.json`](../../design/tokens.json) | Every value of the look, by the name of its custom property: the source of `public/tokens.css` |
| [`design/words-to-avoid.js`](../../design/words-to-avoid.js) | The words that no text of the game uses |

The owner keeps the same values, components and words in a design system on claude.ai,
[Puissance 4](https://claude.ai/artifact/NRmpf8MnXsuM9ZbL171WKj), which the mockups of the
[design canvas](https://claude.ai/artifact/6vAd48wEJaiw7Qx96v8eb2) use. `tokens.json` is its
copy in the repository: the two never differ. How design and code stay the same, and the checks
that hold them, are in [docs/ai-workflow/design.md](../ai-workflow/design.md).

Open a page of `reference/` in a browser from the repository: it loads the fonts of
`public/fonts/`. Read its values, never copy its markup. Its inline styles were written to draw a
mockup; the page builds the same look from the tokens and the class names of
[Tokens](#tokens) and [Components](#components), in `public/` style sheets.

The names in the screens (Issoufi, Karim), the code `7KQ4M2` and the move numbers are examples.

The screens of 2026-12-06 draw every decision of the audit. Where a screen and this page still
differ, this page wins. The screens still draw:

- a drawing of the GitHub icon, where every header takes the official mark (see
  [Other pieces](#other-pieces));
- no « Documentation de l’API » on the home page (see
  [Steps that the screens do not draw](#steps-that-the-screens-do-not-draw));
- placeholders in `#6B7494`, where [Input](#other-pieces) takes `--color-text-muted`, and the line
  of the red chip to play in `#FF8FA3` (23), where every chip takes the color of its player.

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

[`tokens.json`](../../design/tokens.json) holds every value of the look, and `public/tokens.css`
declares the same tokens, under the same names and with the same values, as custom properties of
`:root`. A test compares the two. Every rule of a style sheet builds on them: no color, font
size, radius, spacing, opacity or shadow written out in a rule.

| Family | Tokens | Use |
| --- | --- | --- |
| Backgrounds | `--color-bg`, `--color-surface`, `--color-surface-raised`, `--color-surface-accent` | four levels, from the page to the most raised; the board keeps `--color-board` and `--color-hole` |
| Lines | `--color-border`, `--color-border-strong`, `--color-border-board`, `--color-board-line`, `--color-handle` | |
| Text | `--color-text`, `--color-text-secondary`, `--color-text-muted` | 16.3:1, 10.1:1 and 6.3:1 on `--color-bg` |
| Players and states | `--color-red`, `--color-yellow`, `--color-online`, `--color-warning`, `--color-danger`, `--color-danger-text`, `--color-info`, `--color-win-ring` | red and yellow only ever mean a player |
| Tints | `--alpha-ring` 8 %, `--alpha-tint` 14 %, `--alpha-line` 45 %, `--alpha-dash` 75 % | see below |
| Opacity | `--opacity-disabled` 0.4, `--opacity-faded` 0.3 | whole elements drawn see-through; 0 and 1 need no token |
| Rings | `--ring-width` 4px, `--ring-cutout` 2px | widths drawn with `box-shadow`: every ring of selection, the cutout between the two tokens of a draw |
| Halos | `--glow-red`, `--glow-yellow`, `--glow-ratio` 0.34, `--glow-ratio-win` 0.6, `--glow-min-size` 40px | see below |
| Text sizes | `--text-xs` 12 to `--text-4xl` 64, eight sizes | see [Type](#type) |
| Spacing | `--space-1` 4 to `--space-16` 64, in steps of 4 | paddings and gaps |
| Radii | `--radius-2xs` 3, `--radius-xs` 6, `--radius-sm` 10, `--radius-md` 12, `--radius-lg` 14, `--radius-xl` 20, `--radius-2xl` 24, `--radius-3xl` 28, `--radius-pill` | |
| Shadows | `--shadow-board`, `--shadow-card-lift`, `--shadow-dialog`, `--shadow-sheet` | |
| Tokens of the game | `--token-marker`, `--token-marker-ring`, `--token-shade`, `--token-highlight`, `--hole-shade`, `--color-column-band`, `--color-scrim` | |

**Tints.** A tinted background, border, ring or dash is a color of the game mixed with
transparent at one of the four strengths, never another:
`color-mix(in srgb, var(--color-yellow) var(--alpha-line), transparent)`. The card of the player
to play takes a border of its color at `--alpha-line`, a ring of `--ring-width` in its color at
`--alpha-ring` and `--shadow-card-lift`; it replaces `--shadow-card-active`.

**Halos.** A token glows at `--glow-ratio` of its size, in the glow of its player; the four
tokens of a win at `--glow-ratio-win`. Every token of the board glows, at every size, win included
(J4). A token of a fixed size outside the board glows only from `--glow-min-size`, 40 px: never
the mobile chips, the token of the status, the score, the rematch offer, the previews of a color.

**Spacing.** Every padding, margin and gap takes a `--space-*`, or a `calc()` of them. A spacing
of the screens off the scale takes the nearest step of 4 px, the upper one when halfway: 6 → 8,
10 → 12, 14 → 16, 18 → 20, 22 → 24, 26 → 28, and 2, 3 and 5 take `--space-1` (M7). The reference
mockups follow at their next drawing; until then, `tokens.json` prevails.

**Tokens the code owns.** The geometry of the board (`--board-*`, `--cell-*`, `--strip-*`,
`--column-band-*`), `--page-max-width` and the motion (`--motion-*`, `--ease-*`) are tokens of
`public/tokens.css` that `tokens.json` does not hold: they follow the code, not a mockup.

**Renamed on 2026-12-06.** `--color-surface-inset` becomes `--color-surface`;
`--color-surface-control` and `--color-surface-dialog` become `--color-surface-raised`;
`--color-surface-selected` and `--color-surface-icon` become `--color-surface-accent`;
`--shadow-card-active` goes.

### Type

Eight sizes, no other: `--text-xs` 12, `--text-sm` 14, `--text-md` 16, `--text-lg` 18,
`--text-xl` 22, `--text-2xl` 28, `--text-3xl` 40, `--text-4xl` 64. A size of the screens between
two of them takes the one given here.

| Use | Font | Size / weight | Example |
| --- | --- | --- | --- |
| Home title | display | `--text-3xl` / 700 up to 959 px wide, `--text-4xl` / 700 from 960 px (M8), line height 1.02, letter spacing -0.035em | « Aligne quatre jetons. Ici, ou à distance. » |
| Screen title, game status on desktop | display | `--text-3xl` / 700, -0.02em | « Au tour de jaune », « Karim a gagné » |
| Dialog title, status on mobile | display | `--text-2xl` / 700; the title of a bottom sheet `--text-xl` / 700 below 600 px (M11) | « Règles du jeu », « À toi de jouer » |
| Player name, card title | display | `--text-xl` / 700 (`--text-md` / 700 Inter in mobile chips) | « Jaune », « Moyen » |
| Mode title | display | `--text-lg` / 700 | « À distance » |
| Lead text | body | `--text-lg` / 400, line height 1.5, secondary color | |
| Body, buttons, inputs | body | `--text-md` / 600 (700 for primary buttons, 400 for text) | |
| Small text | body | `--text-sm` / 400, muted color | « 17 jetons » |
| Eyebrow, pill | body | `--text-xs` / 600, uppercase for an eyebrow, letter spacing 0.12em, muted | « COUP N° 8 » |
| Link, code | mono | `--text-md` / 500; code tiles `--text-2xl` / 700 | `7KQ4M2` |

### Fonts

The Content-Security-Policy of `public/_headers` only allows the site itself, so the fonts are
served from `public/fonts/`, never from Google Fonts. The files are the Latin subsets of
[Fontsource](https://fontsource.org/) 5.3.0, under the SIL Open Font License (the `OFL-*.txt`
files next to them): Inter 400, 500, 600 and 700, Space Grotesk 500 and 700, JetBrains Mono 500
and 700. Declare them with `@font-face` and `font-display: swap`, and preload Inter 400 and
Space Grotesk 700 from each page.

## Components

Each component is a set of CSS classes, built from the tokens, and a JavaScript module when it
needs a script. Every module sits at the root of `public/`, beside the entry module of each page,
with no folder: [`online-play.md`](../online-play.md#pages) gives this layout.

The page [`/design`](https://connect-four.issoufi.fr/design) of the site, outside its navigation,
shows each component below in its states, built by the modules and taken from the pages of
`public/`, never copied, each with the stylesheets of its page and the tokens it uses (step 11.1
of the [roadmap](roadmap.md)). Its tab says « Puissance 4 · Composants », and « Composants » is
its eyebrow and title. The names of the components, of their states and of their tokens stay in
English, the words that the design and the code share, each marked `lang="en"` so that a
screen reader speaks them in English (T18); the texts inside the components are those of the
game. Under the common header without an action, one section per component, in the order of
step 11.1: its name, its states side by side, each with its name under it in muted `--text-xs`,
then the tokens it uses in muted mono `--text-xs`. The board keeps its full width, 582 px, and
the dialog is drawn open in place, without its scrim (M15). The designer draws the screen of this
page from it.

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
- **Token**: the player's color, a light inner edge on top and a dark one below, the halo of
  [Tokens](#tokens), and its marker: a dot of 30 % for red, a ring of 50 % for yellow.
- **Column strip**: one 72 px button per column above the board, showing a dashed
  `--color-board-line` circle. On hover or focus of a playable column: the token of the player
  to play, `--color-column-band` behind that column of the board, and a ring of the player's
  color at `--alpha-dash`, dashed, in the cell where the token will land. A full column takes
  `--opacity-disabled`.
- **The whole column plays** (P1): the pointer on any cell of a column does what it does on its
  button of the strip, the token above, the band and the landing ring, and a click anywhere in
  the column plays. The cursor is a pointer on a playable column; nothing reacts on a full
  column, at the end of the game or when it is not your turn. The buttons of the strip stay the
  only stops of the keyboard and of screen readers: the cells take no focus.
- **Touch screens**, in the three modes (R2): a first tap anywhere in a column aims it, as a
  hover does, and a second tap on the same column plays. A tap on another column moves the aim.
- **Win**: the four tokens get a `--color-win-ring` outline of 5 % of the cell with an offset of
  7 %, and the halo at `--glow-ratio-win`; every other token drops to `--opacity-faded`.
- **Game over or not your turn**: the strip shows dark dashed circles and does nothing.
- **Opponent's aim (online)**: on your screen, while the opponent hovers a column, that column
  shows their token, band and landing ring, exactly as a local hover, and the status adds
  « Karim vise la colonne 3 ». The strip stays disabled for you.
- **Last move** ([`01`](screens/01-local-game-desktop.png),
  [`23`](screens/23-computer-game-mobile.png)): the token played last gets a 2 px dashed outline
  of `--color-text` at `--alpha-dash`, 8 % of the cell away from the token, until the next move.
  Against the computer and online, it is the move of the other side, never your own; in a local
  game, the last move whoever played it (J3). It goes at the end of the game, where the win rings
  take over (24). The optional line of the status block says where it went: « Rouge a joué en
  colonne 5. », « L’ordinateur a joué en colonne 5. », online « Karim a joué en colonne 5. ». The
  hidden line for screen readers stays as it is, so a screen reader hears the move once.

### Player card

One card in the three modes (M3). Desktop: 200 px wide, padding `--space-6`, `--radius-xl`,
`--color-surface`, a 1 px `--color-border` border. It shows a 44 px token, the name, then
« 17 jetons », and one of these states. The name is the nickname, else the color (« Rouge »,
« Jaune »); the computer is « Ordinateur ».

| State | Look | Screens |
| --- | --- | --- |
| Waiting | the default | 01 Rouge |
| To play | `--color-surface-raised`, the border, ring and lift of [Tints](#tokens), a pill « À toi » or « Son tour » | 01 Jaune, 11 Karim |
| Winner | the same, with the pill « Victoire » and a trophy icon | 03, 16 |
| Online | a line of presence under the tokens left: a 7 px `--color-online` dot and « En ligne » | 11 |
| Offline | while the game goes on only: a dashed `--color-border-strong` border, the token at `--opacity-faded` without its glow, « Hors ligne » in muted text, the dot of the chip muted (M14); it replaces the look of To play, as 13 draws it | 13 |
| Offline, game over | the result wins (M16): the card keeps the look of its result, even once its player has left the page. The winner keeps the ring, the pill « Victoire » and a full token with its glow; the loser keeps the card of a player who has finished. The absence shows on the presence line, « Hors ligne » with a muted dot, and on the presence pill of the header | none |
| You | « Toi · 17 jetons », online and against the computer; never « (toi) » | 09, 11, 22 |
| Computer | named « Ordinateur », a 24 px chip badge in `--color-surface-accent` at the bottom right of its token (16 px in the mobile chip), its level in the pill (« Moyen ») or in the line of small text (« Moyen · 17 jetons ») | 22, 23 |

On desktop, every mode shows a bar of the tokens left (6 px, `--radius-2xs`, the player's color,
over `--color-border`).
Mobile: two chips side by side, `--space-3` padding, `--radius-lg`, a 28 px token without halo,
the name in `--text-md` and one line of `--text-xs`. The chip of the online opponent always
shows the dot of their presence, 6 px, in `--color-online` and muted once they are offline, then
« 17 jetons », on one line: « ● 17 jetons » (M14). Their turn shows by the border, the ring and
the status, their absence by the muted dot, the status and the connection chip.

### Buttons and links

| Kind | Look | Use |
| --- | --- | --- |
| Primary | `--color-text` background, `--color-bg` text, 700, 48 px high, `--radius-lg` | one per screen: « Rejouer », « Créer une partie », « Rejoindre la partie » (C1) |
| Secondary | `--color-surface-raised`, a 1 px `--color-border-strong` border | « Nouvelle partie », « Annuler » |
| Ghost | no background, `--color-text-secondary`, an icon and a label | « Règles », « GitHub » in the header |
| Icon | 44 × 44, secondary look, an `aria-label` | mobile header |
| Danger | `--color-danger` at `--alpha-tint` as background, at `--alpha-line` as border, `--color-danger-text` | « Quitter » in its confirmation |
| Disabled | `--color-border-strong` background, muted text, `aria-disabled="true"` | « Rejoindre » before the code is complete |

**Danger** is kept for what loses something, such as quitting a game. Cancelling an action that
loses nothing is secondary, as « Cancel » in the API documentation (M12).

**Focus**, which the screens do not draw: every control gets `outline: 3px solid
var(--color-text); outline-offset: 2px` on `:focus-visible`, and the column buttons keep their
inner outline of today.

### Other pieces

- **Header** (M1): one header on every page, the page not found and the API documentation
  included. On the left, the logo (four tokens in a square, the SVG of the screens, without
  markers: J2) and « Puissance 4 » in display `--text-xl`, one link to the home page. On the
  right, in this order: the presence pill (online games only), « Règles », « GitHub », then the
  action of the page. Mobile: 28 px logo, `--text-lg` name, the same items as 44 px icon buttons.
  The page to type a code has no back arrow: its title is in the page.
- **Action of the header** (M2): « Nouvelle partie » in a local game and against the computer,
  their end included; « Annuler » on the host's invitation; « Quitter » in an online game and at
  its end, with the confirmation of 18 while the game goes on and without it after the end. No
  action on the home page, the code, the invitation received, the game unavailable, the page not
  found, the API documentation and `/design` (M15).
- **GitHub link**: the screens draw a placeholder icon. Use the official GitHub mark from
  <https://github.com/logos>, in `--color-text-secondary`, linking to the repository of the game,
  <https://github.com/AIssoufi/connect-four>, and named « GitHub, code source du jeu » for screen
  readers. It replaces « Réalisé par @aissoufi ».
- **Without JavaScript**: below the header, a warning banner in a `<noscript>` says that the game
  needs JavaScript.
- **Status block**: an eyebrow (« COUP N° 8 », « PARTIE TERMINÉE · 14 COUPS »), the status as an
  `h1` in an `aria-live="polite"` region with a 26 px token of the player before it, and an
  optional line below. Before the `h1`, a line hidden from view names the last move for screen
  readers (« Rouge a joué en colonne 4, ligne 6. », online « Karim a joué… » or « Tu as joué… »).
- **Pill**: `--radius-pill`, `--space-2` by `--space-3`, `--text-xs` / 600. Presence pill: a 7 px
  dot (« En direct », « Connecté en direct avec Issoufi »).
- **Score pill**: the two names with their color dots and the score in display `--text-xl`,
  `0 : 1`.
- **Banner** ([`05-error-messages`](screens/05-error-messages.png)): an icon, the message in `--text-md`,
  an optional button; the tone's color at `--alpha-tint` as background and `--alpha-line` as
  border. Warning
  (`--color-warning`) for a refused move, danger for a lost connection or a missing game, info
  for a move after the end. `role="status"`, or `role="alert"` for danger. It replaces the red
  text of `#game-message`.
- **Dialog** ([`13`](screens/13-opponent-disconnected.png), [`14`](screens/14-rules-desktop.png),
  [`18`](screens/18-quit-confirm.png)): `--color-scrim` with `backdrop-filter: blur(6px)` over the
  page, the dialog in `--color-surface-raised`, `--radius-3xl`, padding `--space-8`, `--shadow-dialog`.
  Use `<dialog>` with `showModal()`: it traps the focus and closes on Escape. A 64 px round icon
  in the tone's color at `--alpha-tint` heads the short dialogs. Below 600 px, a dialog becomes a
  bottom sheet, whose title takes `--text-xl` (M11): the rules, the computer setup and the quit
  confirmation.
- **Bottom sheet** ([`15`](screens/15-rules-mobile.png)): the mobile form of a dialog, anchored to
  the bottom, radius 28 on top, a 40 × 5 handle.
- **Input**: 52 px high, `--color-surface`, a `--color-border-strong` border, 16 px text (no zoom
  on iOS), a visible `<label>`. Placeholders use `--color-text-muted`: the mockups draw them in
  `#6B7494`, which reaches only 3.9:1.
- **Code tiles** ([`09`](screens/09-invite.png), [`19`](screens/19-join-by-code-mobile.png)): six
  tiles in mono 700. To type a code, use one `<input>` with `autocomplete="one-time-code"`,
  `inputmode="text"`, `maxlength="6"`, `autocapitalize="characters"`, drawn as the tiles; the
  current tile gets a 2 px `--color-text` border and a ring of `--ring-width` at `--alpha-ring`.
- **Kbd**: 24 px high, `--radius-xs`, the secondary control look, `--text-xs` / 600.
- **Mode list** ([`07`](screens/07-home.png)): one link per mode, in this order: « À distance »,
  « Contre l’ordinateur », « Sur cet écran » (T13). Each has a 44 px icon in a
  `--color-surface-accent` box, the title in display `--text-lg`, a line of `--text-sm` in the
  secondary color, and a chevron. The online mode is raised: `--color-surface-raised`, a border of
  `--color-text` at `--alpha-line` and `--shadow-card-lift`. No « Nouveau » badge (T14). Hover and
  keyboard focus: the two flat rows take `--color-surface-raised` and a `--color-border-strong`
  border; the online row keeps `--color-surface-raised` and its `--color-text` border goes from
  `--alpha-line` to `--alpha-dash`. On all three, the chevron slides `--space-1` to the right, not
  under reduced motion. The icon box stays `--color-surface-accent` in every state: that color
  never fills a row (M9, M10).
- **Level cards** ([`21`](screens/21-computer-setup.png)): three radio buttons drawn as cards,
  each with a strength icon of three bars, one, two or three of them lit, its name and a line.
  The checked card takes `--color-surface-accent`, a 2 px `--color-text` border, a ring of
  `--ring-width` in `--color-text` at `--alpha-ring` and a check. The bars of strength take
  `--radius-2xs`. They are real `<input type="radio">` in a `<fieldset>` with its `<legend>`
  (« Niveau »).
- **Segmented control** ([`21`](screens/21-computer-setup.png)): the same radio buttons in a
  row, in a `--color-bg` track; the checked one takes the look of the primary button. « Qui
  commence ? » uses it.
- **Page not found** ([`26`](screens/26-not-found.png)): « Erreur 404 », « Page introuvable », one
  sentence and « Retour à l’accueil », with a board beside them from 600 px wide. Below 600 px,
  the board hides, as on the home page (M13).
- **API documentation** ([`25`](screens/25-api-docs.png)): Swagger UI in a dark theme built from
  the tokens. Each HTTP method takes its color, for its pill (C9): GET `--color-info`, POST
  `--color-online`, PUT and PATCH `--color-warning`, DELETE `--color-danger`. What screen 25 does
  not draw takes the tokens of the pieces next to it: `--color-surface` and
  `--color-surface-raised` backgrounds, `--color-border` borders, `--text-sm` text, code in
  `--font-mono` on `--color-bg`, no syntax highlighting; « Execute » is the only primary button,
  « Try it out », « Cancel » and « Clear » are secondary (M12). Its texts are those of the
  OpenAPI document, `public/api/v1/openapi.yaml`, in English: the document holds them, screen 25
  only the look (T16).

## Screens

| # | Screen | Mode | What it shows |
| --- | --- | --- | --- |
| 01 | [Local game, desktop](screens/01-local-game-desktop.png) | local | Yellow to play, hovering column 5 |
| 02 | [Local game, mobile](screens/02-local-game-mobile.png) | local | The same game at 390 px |
| 03 | [Local win, desktop](screens/03-local-win-desktop.png) | local | A diagonal win, « Rejouer » |
| 04 | [Local draw, mobile](screens/04-local-draw-mobile.png) | local | A full board |
| 05 | [Error messages](screens/05-error-messages.png) | both | The four banners |
| 06 | [Board](screens/06-board-component.png) | both | The board alone |
| 07 | [Home](screens/07-home.png) | both | Three modes, nickname, code, rules |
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
| 21 | [Computer setup](screens/21-computer-setup.png) | computer | The level and who starts, over the home page |
| 22 | [Computer game, desktop](screens/22-computer-game-desktop.png) | computer | The computer thinks |
| 23 | [Computer game, mobile](screens/23-computer-game-mobile.png) | computer | Your turn, the computer's last move outlined |
| 24 | [Computer win, mobile](screens/24-computer-loss-mobile.png) | computer | The computer won, the score of the session |
| 25 | [API documentation](screens/25-api-docs.png) | both | Swagger UI in the dark theme, under the common header |
| 26 | [Page not found](screens/26-not-found.png) | both | « Page introuvable » and « Retour à l’accueil » |

Every page also works at the other width: the desktop pages are fluid down to 360 px, and the
mobile screens are the phone layout of the same pages. Down to 320 px, the pages keep the phone
layout: the six code tiles narrow to share the width of the form, and in every mode the board
follows the height of the screen down to 240 px wide, so that its bottom row stays in view
(M7).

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
| Rules, mobile (15) | Steps 2 and 3 reuse the boards and the texts of 14; « Suivant » becomes « C’est parti » on step 3 |
| Rules, first visit | Nothing opens by itself; « Règles » of the header opens them, on every page (R3) |
| API docs (07) | Below the mode list, the home page shows the link « Documentation de l’API », to `/api/v1/`, with a code icon, in the ghost look |
| « Proposer une revanche » (16) | The button becomes a disabled « En attente de Karim… » with an « Annuler » link. If Karim declines: an info banner « Karim a décliné la revanche. » |
| Rematch accepted (12, 16) | Both screens start the next game, colors swapped; the score stays |
| Quit, mobile (10) | The quit icon opens the confirmation of 18 as a bottom sheet |
| Opening a link (08) | « Connexion à la partie… » with the three dots, until the server answers |
| Connection lost on your side | The presence pill turns `--color-warning`: « Reconnexion… »; moves are disabled until it is back |
| « Nouvelle partie », local | Starts a new game at once, as today: both players are at the same screen |
| Computer setup (21) | A dialog on desktop, a bottom sheet on mobile. It opens on the last level and the last choice of who starts, kept in `localStorage`: « Moyen » and « Moi » the first time. Below 600 px, as in the quit sheet, its two buttons take the whole width of the sheet, one under the other, in the order of the keyboard: « Annuler », then « Lancer la partie » (M17) |
| « Qui commence ? » (21) | The line under it follows the choice: « Tu joueras les rouges. », « Tu joueras les jaunes. » or « Les couleurs seront tirées au sort. » |
| The computer's move (22) | Its token drops no sooner than 500 ms after the player's token has landed |
| End of a game against the computer (24) | « Tu as gagné », « L’ordinateur a gagné » or « Match nul », then « Rejouer », with the same level and the same choice of who starts (« Au hasard » draws again) (T6) |
| Score against the computer (24) | Per level, for the session, in `sessionStorage` |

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
text in its final words, and [`copy-guide.md`](copy-guide.md) gives the rules and the words that
every new text follows: « tu » to the player, `’`, a non-breaking space before `:`, `?` and `!`,
words that do not assume the opponent's gender, and one word for each thing (« Règles »,
« Rejouer », « Retour à l’accueil »…).

- The names of the players replace the colors in online games: « Au tour de Karim ». Local
  games keep « Au tour de jaune ». A game against the computer names its players « Toi » and
  « Ordinateur »: « À toi de jouer », « L’ordinateur réfléchit ».
- A nickname is optional, 1 to 20 characters, trimmed; without one, a player is named after
  their color (« Rouge », « Jaune »).
