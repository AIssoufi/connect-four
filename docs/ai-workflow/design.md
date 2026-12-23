# Design

The owner designs the look of the game before a ticket codes it. The agents build what the
design shows, and keep the README and its two pages as the owner set them.

## The screens

[docs/design/](../design/README.md) is the source of truth for the look:

- A ticket session that changes what a visitor sees opens the screens of its ticket in
  `docs/design/screens/`, and reads its values in `docs/design/reference/` and in the tokens of
  `design/tokens.json`. It builds from the tokens: no color, font size, radius or spacing
  written out in a rule.
- Where a screen and the code disagree, the screen wins, unless it breaks a rule of accessibility
  of `docs/design/README.md`, or the behavior of the game today: then the session keeps the rule or
  the behavior and notes a [deviation](ticket-lifecycle.md#deviations), an issue that the designer
  answers.
- A session that needs a screen that does not exist, or a state that `docs/design/README.md` does
  not describe, does not invent one: it notes a deviation, and builds meanwhile with what exists
  already, the choice that is cheapest to undo.
- In its browser check, the session compares the page with the screens of the ticket, at 1440 px
  and 390 px wide, and its pull request says what differs.
- [docs/design/roadmap.md](../design/roadmap.md) lists the tickets of the redesign, in order, each
  one an issue.
- **A new design package** (a brief, `TICKETS.md`, captures, screens) is not copied into the
  repository. The designer writes it in `~/Design/connect-four/<YYYY-MM-DD>-<name>/`, then opens
  one issue « Paquet de design : <nom> », labelled `design-package`, that gives the folder, its
  files and what they replace: the only issue the designer opens. The designer puts the screens
  of the package in the design artifact of the project, their only source; only the tokens, the
  rules and the component sheets that the code reads enter the repository. The master starts a
  session on the issue like a ticket, which opens one issue per ticket of `TICKETS.md`, then
  closes the issue of the package.

## Design and code stay the same

An audit of 2026-12-06 found 33 differences between the screens and the site: texts that changed
from one mode to the next, seven backgrounds for one blue, four headers, twenty font sizes. Each
came from a value, a component or a text that a ticket wrote on its own. These rules keep it from
happening again.

| Thing | Source of truth |
| --- | --- |
| Values: colors, sizes, radii, spacing, tints, halos | [`design/tokens.json`](../../design/tokens.json), copy of the design system [Puissance 4](https://claude.ai/artifact/NRmpf8MnXsuM9ZbL171WKj), declared in `public/tokens.css` |
| Components and their states | `docs/design/README.md`, then the page `/design` of the site |
| Texts | [`docs/design/copy-guide.md`](../design/copy-guide.md), and [`design/words-to-avoid.js`](../../design/words-to-avoid.js) for the words that no text uses |
| A screen not yet built | its PNG in `docs/design/screens/` |
| A screen already built | the site and its page `/design`; the owner draws a new screen from them |

- **Nothing new without the owner.** A value that `tokens.json` does not hold, a component or a
  state that `docs/design/README.md` does not describe, a text that the screens and the copy guide
  do not give: the session notes it as a deviation, which the designer answers, and builds meanwhile
  with the nearest existing token, component or text. It never picks a value between two tokens,
  never adds a token, never makes a text of its own final.
- **Back into the sources.** The `Décision :` of a deviation goes into `docs/design/README.md`,
  `docs/design/copy-guide.md`, `design/tokens.json` or `design/words-to-avoid.js`, in the pull
  request of its ticket or in the one that applies it later, and the owner carries it into the
  design system on claude.ai.
- **One component, one place.** The header, the buttons, the player card, the board, the banner
  and the dialog are written once, in `public/`, and every page uses them. A page that needs
  another look of a component adds a state to it, described in `docs/design/README.md`; it does
  not copy it.
- **The checks refuse the rest.** `pnpm test` and `pnpm run lint` fail on a break of these rules;
  a session never switches a check off or adds an exception that the owner did not ask for.

| Check | Refuses |
| --- | --- |
| stylelint | a color, font size, radius, spacing, opacity or shadow written out in a rule of `public/*.css` instead of a token |
| tokens test | a token of `design/tokens.json` missing from `public/tokens.css` or with another value, and a token of `public/tokens.css` that `tokens.json` does not hold, outside the tokens that the code owns |
| copy test | « vous » to the player, `'`, a plain space before `:` `?` `!` `;`, a word of `design/words-to-avoid.js` |
| header test | a page without the common header, or with its items in another order |
| [visual test](../development.md#run-the-visual-test) | a page whose capture at 1440 and 390 px differs from the approved one of `tests/visual/captures/` |

- **A new capture is reported.** A ticket that changes the look updates the captures of the pages
  it changes, from the artifact `visual-differences` of CI, since the visual test runs only there
  ([Run the visual test](../development.md#run-the-visual-test)), and merges on green without
  waiting for the owner. Before the merge, it notes the new captures in one deviation of its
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
  the words of `README.target.md`, `features.target.md` and `architecture.target.md`, which the
  owner wrote in `docs/design/readme/`, then removed that folder. Ticket 8 of the roadmap had done
  the same with `docs/design/readme-target.md`.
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
