# 0011. Drop the release age of pnpm

- Date: 2026-12-03
- Status: Accepted

## Context

[0004](0004-install-the-dependencies-with-pnpm.md) set `minimumReleaseAge` to 7 days in
`pnpm-workspace.yaml`: pnpm installed no version published less than 7 days earlier, so that a
compromised release would be found and pulled before it reached the lockfile.

On 2026-12-01, GitHub published a critical advisory against `cross-spawn` 7.0.6, which eslint
installs: [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m). Its fix,
7.1.0, came out on 2026-11-28, so the release age kept it out of the lockfile until 2026-12-05.
Until then `pnpm audit --audit-level moderate` failed `Lint and test`, a required check of
`master`, and no pull request could be merged
([#139](https://github.com/AIssoufi/connect-four/issues/139)). The fix of `ws` that the same
pull request takes waited the same way for a wrangler that ships it.

## Decision

The owner drops the release age: `minimumReleaseAge` and its exclusions leave
`pnpm-workspace.yaml`, and `pnpm update cross-spawn` takes 7.1.2.

- Dependabot keeps its own cooldown of 7 days (`.github/dependabot.yml`): the releases that it
  proposes each week are still a week old.
- The audit stays in the CI at the same level, and still fails a pull request on a known
  advisory.
- pnpm still runs no install script of a dependency (`allowBuilds`).

## Alternatives considered

- **An exclusion for each fix** (`minimumReleaseAgeExclude: [cross-spawn]`), removed once the
  fix is 7 days old: it keeps the protection, but each advisory then takes a pull request to add
  the exclusion and another to remove it, and blocks the merges until the first one lands.
- **A shorter release age**, such as 2 days: it shortens the wait without removing it, and a fix
  published the day before an advisory still blocks the merges.
- **Waiting until 2026-12-05**: no change of policy, but 2 more days without a merge.

## Consequences

| Figure | Before (`f5e3edb`) | After |
| --- | --- | --- |
| Wait before a new release can be installed | 7 days | none |
| Advisories of `pnpm audit` | 1 critical (`cross-spawn`) | 0 |

- A fix can be installed as soon as it is published, so an advisory blocks the merges only
  until a pull request takes its fix.
- A compromised release can reach the lockfile in its first days, when a person or an agent
  adds or updates a package by hand: read the new entries of `pnpm-lock.yaml` and run
  `pnpm audit` before such a commit.
