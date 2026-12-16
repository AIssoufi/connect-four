# Checks

[Checks and quality][reviews-and-quality] describes the checks of a ticket session and what blocks
a merge. In this repository:

- **In the browser**: the session runs the game with `pnpm dev` (`wrangler dev`) in the
  background, and opens the URL that its `Ready on` line prints with `playwright-cli`, a headless
  Chromium of the server: <http://localhost:8787>, or another free port when another worktree
  holds 8787. It checks each acceptance criterion on the page and the API docs, and compares the
  page with the screens of the ticket at 1440 and 390 px. A change that cannot alter what a
  visitor sees, such as docs, CI or tests alone, runs the real thing instead.
- **Tests**: what it checked becomes tests. It then runs the checks of what its change touches,
  and leaves the full run to CI: see
  [Targeted locally, in full in CI](#targeted-locally-in-full-in-ci).
- **No check switched off**: a session never switches a check off, or adds an exception to
  stylelint or to the tests, that the owner did not ask for: see
  [Design and code stay the same](design.md#design-and-code-stay-the-same).
- **The merge** waits for every check of the pull request to be green, the required ones below and
  the others, and for an answer to any deviation of its ticket labelled `blocks-merge`. The
  session waits for the checks with `gh pr checks <pr> --watch --fail-fast` run in the
  background, never with a loop in the foreground. Until 2026-12-07, two reviewer sub-agents
  checked each change, and the master merged.

## Targeted locally, in full in CI

The sessions share one small server, 4 threads and 15 GB for the whole fleet, and CI runs every
check again on each push. So, since 2026-12-16, a session runs on the server only what its change
touches, and CI runs everything: the audit, the whole lint, the whole of Vitest on Node.js 22, 24
and 26, and the visual test. Locally, that means:

- **Lint** of the changed files: `pnpm exec eslint --max-warnings 0 <files>` for the JavaScript,
  whose layout ESLint Stylistic checks, as no formatter runs here;
  `pnpm exec stylelint --max-warnings 0 <files>` for a style sheet of `public/`; `pnpm lint:api`
  when `public/api/v1/openapi.yaml` changes.
- **No typecheck**: the code is JavaScript, with no TypeScript to check.
- **The tests related to the change**, its new ones included:
  `pnpm vitest related --run <changed files>`. Outside CI, `vitest.config.mjs` gives Vitest 2
  workers at most. Vitest relates `package.json` and `vitest.config.mjs` to every test, so
  naming either one runs the whole suite: leave them out of the list, and that run to CI.
- **No Playwright test**: the only one is the visual test, which runs only in CI. Docker is not
  available to the sessions on the server, and the captures match only in the Docker image of
  Playwright. A page whose look changes takes its new capture from CI (see
  [Run the visual test](../development.md#run-the-visual-test)). Outside CI,
  `playwright.config.js` gives Playwright one worker.
- **No build**: the site is served as it is, with no build step. `index.test.js` runs the whole
  Worker in the local Workers runtime, and runs among the related tests when the Worker changes.

A heavy command, such as the whole suite, goes through
`~/.claude/skills/verify-and-merge/scripts/heavy.sh <command>`, which lets only 2 of them run at
once on the whole server. A session runs the whole suite only when CI cannot help, such as a
failure of CI that the related tests do not reproduce.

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
