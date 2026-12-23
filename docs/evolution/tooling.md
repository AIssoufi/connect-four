# Evolution of the tooling

[Back to Evolution](../evolution.md)

## 2019: ESLint 6 with the Airbnb base rules

Nothing checked the code. ESLint 6 now lints it with the Airbnb base rules, run by hand with
`npx eslint .`: no script and no CI run it, and it never passes, since the page script is linted
as Node.js code.

| Figure | Before | After (`db8bcc4`) |
| --- | --- | --- |
| Problems of `npx eslint .` | no linter; 74 (69 errors, 5 warnings) on `a297a41`, which adds it | 43 (40 errors, 3 warnings) |
| Development packages in `package-lock.json` | 0 (`858fa2b`) | 176 |
| Vulnerabilities of `npm audit` | 8 (3 low, 4 high, 1 critical) | 33 (6 low, 6 moderate, 18 high, 3 critical) |
| Lint time | not measured | not measured |

How it was measured: `npx eslint .` after `npm ci --ignore-scripts` on Node.js 24.22.0, the
packages counted in `package-lock.json`, and `npm audit --package-lock-only`.

Decision: [0006. Lint with ESLint 6 and the Airbnb base rules](../decisions/0006-lint-with-eslint-6-and-the-airbnb-base-rules.md)

## 2026: tests with Vitest

No test existed, and the game could not be won: every move threw an error after placing its
token. The engine is fixed, and Vitest tests the engine and the routes.

| Figure | Before (`624de1d`) | After (`4ff74d5`) |
| --- | --- | --- |
| Tests | 0 | 105, in 5 files |
| Vulnerabilities of `npm audit` | 36 (6 low, 10 moderate, 18 high, 2 critical) | 36 (6 low, 9 moderate, 19 high, 2 critical) |

How it was measured: `npx vitest run` after `npm ci --ignore-scripts`, and
`npm audit --package-lock-only`.

Decision: [0008. Test with Vitest](../decisions/0008-test-with-vitest.md)

## 2026: lint and tests on every pull request

The project had tests but no CI, and its lint failed. GitHub Actions now lints and tests every
pull request, on the Node.js version of `.nvmrc`, on the oldest one that `engines` accepts and
on the newest one released.

| Figure | Before | After |
| --- | --- | --- |
| Checks on a pull request | none | lint, and 105 tests on Node.js 24, 22 and 26 |
| Problems of `npx eslint .` | 42 (39 errors, 3 warnings) | 0 |
| Duration of the CI on a pull request, warm npm cache | no CI | 20 s |

How it was measured: `npx eslint .` on the base commit and on the branch, and the duration of
one CI run, from its creation to its last update (`gh run view <id> --json createdAt,updatedAt`).

Decision: [0001. Check every pull request in GitHub Actions](../decisions/0001-check-pull-requests-in-github-actions.md)

## 2026: checked commit messages

Nothing checked the commit messages, and nothing tied a commit to its ticket. commitlint now
requires a Conventional Commit with a `Refs: C4-<n>` trailer, in a Git hook and in the CI, which
also checks the title of each pull request. The trailer stopped being required in
[2026: commits without a ticket](#2026-commits-without-a-ticket).

| Figure | Before (`21b9efb`) | After (`7c8630d`) |
| --- | --- | --- |
| Checks of a commit message | none | commitlint, in the `commit-msg` hook and in the CI |
| Tests | 105, in 5 files | 210, in 8 files |

How it was measured: `npx vitest run` after `npm ci --ignore-scripts`.

Decision: [0009. Enforce Conventional Commits with a ticket reference](../decisions/0009-enforce-conventional-commits-with-a-ticket-reference.md)

## 2026: ESLint 10 with a flat configuration

ESLint 6, from 2020, linted the code with the Airbnb base rules, and its dependencies caused
every vulnerability that `npm audit` found. ESLint 10 now lints it, with a flat configuration
that keeps the rules of Airbnb base, its layout rules coming from ESLint Stylistic.

| Figure | Before | After |
| --- | --- | --- |
| ESLint | 6.8.0, deprecated | 10.12.0 |
| Active rules on `index.js` | 222 | 207 |
| Vulnerabilities of `npm audit` | 17 (2 low, 4 moderate, 11 high) | 0 |
| Packages that `npm ci` installs | 462 | 301 |
| `npm ci`, warm npm cache | 3.14 s | 2.34 s |
| `npm run lint` | 0.98 s | 0.97 s |

How it was measured: each time is the median of 3 runs on the same machine, and the active rules
come from `npx eslint --print-config index.js`, as the decision details.

Decision: [0003. Lint with ESLint 10 and a flat configuration](../decisions/0003-lint-with-eslint-10-and-a-flat-configuration.md)

## 2026: pnpm

npm installed the dependencies, ran their install scripts and took a release as soon as it was
published. pnpm 12 now installs them from `pnpm-lock.yaml`, runs no install script, and only
takes releases published at least 7 days earlier.

| Figure | Before | After |
| --- | --- | --- |
| Package manager | npm 12.2.0 | pnpm 12.14.0 |
| Install, warm cache, no `node_modules` | 2.33 s | 0.71 s |
| Packages installed, as each tool counts them | 301 | 293 |
| Install scripts of dependencies run | 2 | 0 |
| Lint | 1.02 s | 0.82 s |
| Vulnerabilities of the audit | 0 | 0 |

How it was measured: each install time is the median of 3 runs of `/usr/bin/time -p` and each
lint time the median of 5, alternating both tools, as the decision details.

Decision: [0004. Install the dependencies with pnpm](../decisions/0004-install-the-dependencies-with-pnpm.md)

## 2026: commits without a ticket

commitlint required a `Refs: C4-<n>` trailer in every commit, so it refused every commit that
belongs to no ticket. It now checks Conventional Commits only, with one
configuration for the commits and the titles of pull requests
([#243](https://github.com/AIssoufi/connect-four/issues/243)). On a ticket branch, the
`prepare-commit-msg` hook still adds the trailer.

| Figure | Before (`30a4e2e`) | After |
| --- | --- | --- |
| A Conventional Commit without `Refs: C4-<n>` | refused | accepted |
| commitlint configurations | 2 | 1 |
| Tests | 2470, in 70 files | 2464, in 70 files |

How it was measured: `pnpm vitest run` on Node.js 26.14.0.

Decision: [0025. Stop requiring a ticket reference in commit messages](../decisions/0025-stop-requiring-a-ticket-reference-in-commit-messages.md)
