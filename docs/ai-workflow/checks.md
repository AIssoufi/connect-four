# Checks

[Checks and quality][reviews-and-quality] describes the checks of a ticket session and what blocks
a merge. In this repository:

- **In the browser**: the session runs the game with `pnpm dev` (`wrangler dev`) and opens the URL
  that its `Ready on` line prints in a cmux browser split: <http://localhost:8787>, or another free
  port when another worktree holds 8787. It checks each acceptance criterion on the page and the
  API docs, and compares the page with the screens of the ticket at 1440 and 390 px. A change that
  cannot alter what a visitor sees, such as docs, CI or tests alone, runs the real thing instead.
- **Tests**: what it checked becomes tests, then it runs `pnpm run lint` and `pnpm test`.
- **No check switched off**: a session never switches a check off, or adds an exception to
  stylelint or to the tests, that the owner did not ask for: see
  [Design and code stay the same](design.md#design-and-code-stay-the-same).
- **The merge** waits for every check of the pull request to be green, the required ones below and
  the others, and for an answer to any deviation of its ticket labelled `blocks-merge`. Until
  2026-12-07, two reviewer sub-agents checked each change, and the master merged.

## Guardrails in the repository

A convention that matters is also checked by the repository, so a miss fails the CI rather than
slipping through:

| Check | Where | Required |
| --- | --- | --- |
| ESLint 10, any warning an error (`pnpm lint:js`) | `Lint and test` | yes |
| stylelint on the style sheets, every value from a token (`pnpm lint:css`) | `Lint and test` | yes |
| Redocly CLI on the OpenAPI document (`pnpm lint:api`) | `Lint and test` | yes |
| Vitest: engine, routes, storage, page, the whole Worker, hooks | `Lint and test` | yes |
| `pnpm audit --audit-level moderate`, also every Monday on `master` | `Lint and test` | yes |
| The same tests on the other LTS lines that `engines` accepts | `Test on Node.js 22`, `24` | yes |
| Playwright: each page at 1440 and 390 px against its approved capture (`pnpm test:visual`) | `Visual test` | no |
| commitlint on each commit and on the title | `Check the commit messages…` | no |
| commitlint on each new commit, before it is written | the `commit-msg` hook | |

The required checks come from the `Protect master` ruleset, which also wants the branch up to date
with `master` before the merge. The full name of the commitlint check is `Check the commit
messages and the title`.

The security alerts of Dependabot also reach the repository: GitHub's dependency graph reads the
whole pnpm 12 lockfile, as alert 80 on `minimatch` showed in December 2026. They watch `master`
and list the low advisories too, which the audit lets pass, under Security > Dependabot.

[reviews-and-quality]: https://github.com/AIssoufi/AIssoufi/blob/main/docs/agentic-architecture/reviews-and-quality.md
