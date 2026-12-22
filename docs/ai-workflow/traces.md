# Traces

[Traceability][traceability] describes the traces shared by every repository, and [Continuous
improvement][continuous-improvement] how a mistake becomes a prevention. The repository keeps its
own record of the work.

## In Git and on GitHub

- **The ticket in every name**: the branch `C4-<n>`, the `Refs: C4-<n>` trailer that the
  `prepare-commit-msg` hook adds to each commit of that branch, and `Closes #<n>` in the pull
  request. A commit outside a ticket names none. The `C4-` autolink turns `C4-<n>` in a commit
  message, an issue or a pull request into a link to the issue.
- **One merge commit per pull request** on `master`, whose body is `Closes #<n>` (`Refs #<n>` for
  a follow-up, free text for Dependabot), so `git log --merges --reverse` lists the pull requests
  in the order they shipped.
- **Project 12** keeps the priority of each ticket.
- **The deviations**: an issue labelled `deviation`, a sub-issue of its ticket, holds each choice
  that a ticket session made alone: what it found, its provisional choice, the `Décision :` of the
  designer or the owner, and the pull request that applied it. The label stays on the closed
  issues, so `is:issue label:deviation` lists them all (see
  [Deviations](ticket-lifecycle.md#deviations)). C4-231-E2, answered before the deviations were
  issues, is in [#233](https://github.com/AIssoufi/connect-four/issues/233).

## In the docs

- [docs/decisions/](../decisions/) holds one numbered record per decision: its context, the
  decision, the alternatives considered and the consequences. A decision taken before the
  agents, such as Express 4 in 2019, has a record written afterwards from the history.
- [docs/evolution.md](../evolution.md) tells how the stack changed since the first commit, one
  step per change, with figures measured before and after.
- A change of tool or of architecture adds its record and its step in the same pull request,
  as the move to pnpm did. A change of practice, such as these pages, changes no tool and has no
  record.

[traceability]: https://github.com/AIssoufi/AIssoufi/blob/main/docs/agentic-architecture/traceability.md
[continuous-improvement]: https://github.com/AIssoufi/AIssoufi/blob/main/docs/agentic-architecture/continuous-improvement.md
