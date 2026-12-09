# 0025. Stop requiring a ticket reference in commit messages

- Date: 2026-12-08
- Status: Accepted; supersedes the ticket reference of
  [0009](0009-enforce-conventional-commits-with-a-ticket-reference.md). What it says about the
  designer was corrected on 2026-12-09 in
  [#250](https://github.com/AIssoufi/connect-four/issues/250) and
  [#252](https://github.com/AIssoufi/connect-four/issues/252).

## Context

[0009](0009-enforce-conventional-commits-with-a-ticket-reference.md) made commitlint require a
`Refs: C4-<n>` trailer in every commit, with a `ticket-reference` rule, locally and in the CI.

The rule refused every commit that belongs to no ticket. The owner asked to remove it in
[#243](https://github.com/AIssoufi/connect-four/issues/243).

The designer, a Claude Cowork session, commits nothing and touches no file of the repository: each
of its decisions arrives as one comment on an issue labelled `deviation`, whose first line starts
with `Décision :` and whose last line is the signature `_Décision du designer._`, and the ticket
session that applies a deviation updates the design source in its own pull request. A new design
package arrives as an issue labelled `design-package`, and the session that copies it into
`docs/design/` commits it ([the designer's guide](../deviations/README.md), in French).

## Decision

- `commitlint.config.js` keeps `@commitlint/config-conventional` and still ignores the commits
  of Dependabot and release-please, but drops the `ticket-reference` rule: a `Refs:` trailer is
  allowed, not required.
- The CI checks the title of a pull request with the same configuration:
  `commitlint.pr-title.config.js`, which only turned the rule off, is gone.
- The `prepare-commit-msg` hook still adds `Refs: C4-<n>` on a branch named after a ticket, so
  the commits of a ticket keep their link to its issue. Whether to keep it is asked in
  [C4-244](https://github.com/AIssoufi/connect-four/issues/244).

## Alternatives considered

- **Exempt the commits that belong to no ticket from the rule**: commitlint reads the message,
  not its author nor its branch, so each such commit would have to carry a mark, the very step
  the owner wants gone.
- **Remove the `prepare-commit-msg` hook too**: the commits of a ticket would lose their link to
  its issue, for no gain, since the hook refuses no commit.

## Consequences

| Figure | Before (`30a4e2e`) | After |
| --- | --- | --- |
| A Conventional Commit without `Refs: C4-<n>` | refused | accepted |
| commitlint configurations | 2, for the commits and for the titles | 1 |
| Tests | 2470, in 70 files | 2464, in 70 files |

The tests come from `pnpm vitest run` on Node.js 26.14.0.

- A commit such as `docs: fix a typo` passes the `commit-msg` hook and the CI; a commit that
  breaks Conventional Commits is still refused.
- A commit made outside a ticket branch names no ticket, so `git log --grep 'Refs: C4-<n>'` may
  miss the commits of a ticket made elsewhere: its pull request lists them all.
