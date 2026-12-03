# Design

The owner designs the look of the game before a ticket codes it. The agents build what the
design shows, and keep the README that the owner set.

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
structure is the owner's:

- Until ticket 8 of the roadmap, [docs/design/readme-target.md](../design/readme-target.md) is the
  README to come. A ticket that changes what one of its sections describes updates that section,
  in the same pull request.
- From ticket 8 on, `README.md` keeps that structure: the order of its sections, their titles and
  their length. A ticket updates the content of a section: a figure, a line of the stack, a
  picture. It adds no section, and moves no detail into it: the details of the API, the
  development and the deployment go to `docs/api.md`, `docs/development.md` and
  `docs/deployment.md`.
- Its pictures come from the live site, taken again when a ticket changes what they show.
- A change of its structure is a ticket of its own, which the owner asks for.
