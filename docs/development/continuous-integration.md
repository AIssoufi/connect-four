# Continuous integration

[Back to Development](../development.md)

## Continuous integration

GitHub Actions runs `.github/workflows/ci.yml` on every pull request, every push to `master`,
and on `master` every Monday at 05:23 UTC:

- `pnpm install --frozen-lockfile`, `pnpm audit --audit-level moderate`, `pnpm lint` and
  `pnpm test` on the Node.js version of `.nvmrc`;
- `pnpm test:visual` in the Docker image of Playwright, the [visual test](visual-test.md#run-the-visual-test):
  a capture that differs fails the job, which attaches the approved capture, the new one, their
  difference and the report of Playwright as the artifact `visual-differences`.

The audit fails the run on any advisory at or above moderate:

- it stops a pull request that brings a vulnerable version, while the security alerts of
  Dependabot watch `master` only. Those alerts come from GitHub's dependency graph, which reads
  the whole of `pnpm-lock.yaml`, and they list the low advisories too, which the audit lets pass;
- the weekly run catches a new advisory, or a drift of the tools, without waiting for a pull
  request;
- like the [live check](live-site.md#live-check), a failed weekly run is e-mailed to the user who last changed the
  `cron`, and GitHub turns the schedule off after 60 days without activity: turn it back on with
  "Enable workflow" in the Actions tab.

Each job sets pnpm up with `pnpm/action-setup`, which reads the `packageManager` field. It is
pinned to a commit rather than its `v6` tag, which lagged behind v6.1.0, the first release that
starts from pnpm 12 instead of 11.

`.github/workflows/commit-messages.yml` checks the commit messages of every pull request, and
its title unless a bot opened it, with commitlint (see [Commit messages](commit-messages.md#commit-messages)).

Dependabot checks the npm packages and GitHub Actions every week, for releases at least a week old
(`.github/dependabot.yml`): one pull request for the npm minor and patch updates, one for the
GitHub Actions updates, and one alone for `swagger-ui-dist` (see [API docs](../api.md#api-docs)). It
proposes no npm major update: each one goes through its own ticket.
