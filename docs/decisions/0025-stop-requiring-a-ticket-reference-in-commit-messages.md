# 0025. Stop requiring a ticket reference in commit messages

- Date: 2026-12-08
- Status: Accepted; supersedes the ticket reference of
  [0009](0009-enforce-conventional-commits-with-a-ticket-reference.md)

## Context

[0009](0009-enforce-conventional-commits-with-a-ticket-reference.md) made commitlint require a
`Refs: C4-<n>` trailer in every commit, with a `ticket-reference` rule, locally and in the CI.

The designer, a Claude Cowork session, could not record its answers to the deviations in the
repository: such a commit belongs to no ticket, and the rule refused it. The owner asked to
remove the rule in [#243](https://github.com/AIssoufi/connect-four/issues/243).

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

- **Exempt the designer's commits from the rule**: commitlint reads the message, not its author,
  so the designer would have to mark each commit, the very step the owner wants gone.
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
