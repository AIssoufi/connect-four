# Design

The owner designs the look of the game before a ticket codes it. The agents build what the
design shows, and keep the README and its two pages as the owner set them.

## The screens

[docs/design/](../design/README.md) is the source of truth for the look:

- A worker that changes what a visitor sees opens the screens of its ticket in
  `docs/design/screens/`, and reads its values in `docs/design/reference/` and in the tokens of
  `public/tokens.css`. It builds from the tokens: no color, font or radius written out in a rule.
- Where a screen and the code disagree, the screen wins, unless it breaks a rule of accessibility
  of `docs/design/README.md`, or the behavior of the game today: then the worker reports it to the
  master, which asks the owner.
- A worker that needs a screen that does not exist, or a state that `docs/design/README.md` does
  not describe, does not invent one: it reports it to the master, which asks the owner.
- The **visual tester** compares the page with the screens of the ticket, at 1440 px and 390 px
  wide, and says what differs in its verdict, along with its four widths.
- [docs/design/roadmap.md](../design/roadmap.md) lists the tickets of the redesign, in order;
  the master creates them from it.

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
