# Design

The owner designs the look of the game before a ticket codes it. The agents build what the
design shows, and keep the README and its two pages as the owner set them.

## The screens

The design lives in two Claude artifacts of the project, the source of truth for the look:

- **The design system** (`design-system`): the values, the components and their states, the
  motion, the rules of accessibility, and the texts, in its section **Copy**.
- **The mockups** (`maquettes`): every screen, built or not, each on its board.

Only the designer changes them, and the repository keeps no copy: a second one would drift from the
first. They are private, so a reader of this public repository cannot open them. That reader has the
site, its page `/design`, which shows each component in its states, and the
[approved captures](../../tests/visual/captures/) of its pages.

- A ticket session that changes what a visitor sees opens the boards of its ticket in the mockups,
  and reads its values and its components in the design system. It builds from the tokens: no
  color, font size, radius or spacing written out in a rule.
- Where a screen and the code disagree, the screen wins, unless it breaks a rule of accessibility
  of the design system, or the behavior of the game today: then the session keeps the rule or the
  behavior and notes a [deviation](ticket-lifecycle.md#deviations), an issue that the designer
  answers.
- A session that needs a screen that does not exist, or a state that the design system does not
  describe, does not invent one: it notes a deviation, and builds meanwhile with what exists
  already, the choice that is cheapest to undo.
- In its browser check, the session compares the page with the screens of the ticket, at 1440 px
  and 390 px wide, and its pull request says what differs.
- **A new design package** (a brief, `TICKETS.md`, captures, screens) is not copied into the
  repository. The designer writes it in `~/Design/connect-four/<YYYY-MM-DD>-<name>/`, then opens
  one issue « Paquet de design : <nom> », labelled `design-package`, that gives the folder, its
  files and what they replace: the only issue the designer opens. The designer puts the screens
  of the package in the mockups, and its values, components and texts in the design system, their
  only source; only what the tests read, `design/tokens.json` and `design/words-to-avoid.js`,
  enters the repository. The master starts a session on the issue like a ticket, which opens one
  issue per ticket of `TICKETS.md`, then closes the issue of the package.

### The number of a screen

The comments of the code, the docs and the decisions name a screen by its number, such as
« screen 16 ». The mockups name each board instead:

| Number | Screen | Board |
| --- | --- | --- |
| 01 | Local game, desktop | `Main` |
| 02 | Local game, mobile | `Mobile` |
| 03 | Local win, desktop | `Victoire` |
| 04 | Local draw, mobile | `Nul` |
| 05 | Error messages | `Erreurs` |
| 06 | Board, alone | `Board` |
| 07 | Home | `Accueil` |
| 08 | Join by link, mobile | `Rejoindre` |
| 09 | Invite | `Invitation` |
| 10 | Online game of the guest, mobile | `DistanceMobile` |
| 11 | Online game of the host, desktop | `Distance` |
| 12 | Online win and rematch, mobile | `Revanche` |
| 13 | Opponent disconnected | `Deconnexion` |
| 14 | Rules, desktop | `Regles` |
| 15 | Rules, mobile | `ReglesMobile` |
| 16 | Online loss, desktop | `Defaite` |
| 17 | Opponent left, mobile | `Abandon` |
| 18 | Quit confirmation | `QuitterConfirm` |
| 19 | Join by code, mobile | `Code` |
| 20 | Game unavailable, mobile | `Indisponible` |
| 21 | Computer setup | `OrdiChoix` |
| 22 | Computer game, desktop | `OrdiPartie` |
| 23 | Computer game, mobile | `OrdiMobile` |
| 24 | Computer win, mobile | `OrdiFin` |
| 25 | API documentation | `Api` |
| 26 | Page not found | `Introuvable` |

A code in brackets, such as « (M3) », « (T6) » or « (R2) », is a decision of the owner on the
design. What it decided is written beside it.

## Design and code stay the same

An audit of 2026-12-06 found 33 differences between the screens and the site: texts that changed
from one mode to the next, seven backgrounds for one blue, four headers, twenty font sizes. Each
came from a value, a component or a text that a ticket wrote on its own. These rules keep it from
happening again.

| Thing | Source of truth |
| --- | --- |
| Values: colors, sizes, radii, spacing, tints, halos | the design system, declared in `public/tokens.css` |
| Components and their states | the design system, then the page `/design` of the site |
| Texts | the section **Copy** of the design system |
| A screen, built or not | its board in the mockups |

The tests cannot open the design system, so they read two files of the repository, which follow it:
[`design/tokens.json`](../../design/tokens.json), its values, and
[`design/words-to-avoid.js`](../../design/words-to-avoid.js), the words that no text uses. Where one
of them disagrees with the design system, the design system wins.

- **Nothing new without the owner.** A value, a component or a state that the design system does
  not hold, a text that neither the mockups nor the section **Copy** give: the session notes it as a
  deviation, which the designer answers, and builds meanwhile with the nearest existing token,
  component or text. It never picks a value between two tokens, never adds a token, never makes a
  text of its own final.
- **Back into the sources.** The designer carries the `Décision :` of a deviation into the design
  system and onto the boards. The pull request that applies it changes the code, and
  `design/tokens.json` or `design/words-to-avoid.js` when the decision changes a value or a word to
  avoid.
- **One component, one place.** The header, the buttons, the player card, the board, the banner
  and the dialog are written once, in `public/`, and every page uses them. A page that needs
  another look of a component adds a state to it, described in the design system; it does not copy
  it.
- **The checks refuse the rest.** `pnpm test` and `pnpm run lint` fail on a break of these rules;
  a session never switches a check off or adds an exception that the owner did not ask for.

| Check | Refuses |
| --- | --- |
| stylelint | a color, font size, radius, spacing, opacity or shadow written out in a rule of `public/*.css` instead of a token |
| tokens test | a token of `design/tokens.json` missing from `public/tokens.css` or with another value, and a token of `public/tokens.css` that `tokens.json` does not hold, outside the tokens that the code owns |
| copy test | « vous » to the player, `'`, a plain space before `:` `?` `!` `;`, a word of `design/words-to-avoid.js` |
| header test | a page without the common header, or with its items in another order |
| [visual test](../development/visual-test.md#run-the-visual-test) | a page whose capture at 1440 and 390 px differs from the approved one of `tests/visual/captures/` |

- **A new capture is reported.** A ticket that changes the look updates the captures of the pages
  it changes, from the artifact `visual-differences` of CI, since the visual test runs only there
  ([Run the visual test](../development/visual-test.md#run-the-visual-test)), and merges on green
  without waiting for the owner. Before the merge, it notes the new captures in one deviation of its
  ticket that is not blocking: for each capture, the page, the width, 1440 or 390, and why it
  changed, with a link to its file in `tests/visual/captures/`. The owner and the designer read
  that issue on GitHub, and ask for a fix when a capture is wrong
  ([decision 0024](../decisions/0024-merge-a-new-capture-and-report-it-as-a-deviation.md)).

## The README

The README is the first page that a visitor of the repository reads, often a recruiter, so its
structure is the owner's, and so is the structure of its two pages:
[docs/features.md](../features.md) and [docs/architecture.md](../architecture.md).

- [#199](https://github.com/AIssoufi/connect-four/issues/199) gave
  [README.md](../../README.md), `docs/features.md` and `docs/architecture.md` the structure and
  the words of three targets that the owner wrote, then removed the targets.
  [#162](https://github.com/AIssoufi/connect-four/issues/162) had done the same with a first target
  of the README.
- The three pages keep that structure: the order of their sections, their titles and their
  length. A ticket updates the content of a section: a figure, a line of the stack, a picture. It
  adds no section.
- `README.md` stays short: a detail that needs more than a line goes to `docs/features.md` or
  `docs/architecture.md`, and the details of the API, the development and the deployment go to
  [docs/api.md](../api.md), [docs/development.md](../development.md) and
  [docs/deployment.md](../deployment.md).
- `docs/features.md` gives each feature a section: a picture or two, three lines at most.
- `docs/architecture.md` describes the system as it is, every name, path, route, message and
  figure as in the code, and links to the decisions for the why.
- Their pictures come from the live site, taken again when a ticket changes what they show, as
  [decision 0020](../decisions/0020-present-the-features-and-the-architecture-on-pages-of-their-own.md)
  took them.
- A change of their structure is a ticket of its own, which the owner asks for.
