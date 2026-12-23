# Tooling

[Tooling][tooling] gives the tools shared by every repository, their versions on the machine and
how they hand over to each other. This page gives what this repository adds.

| Tool | In this repository |
| --- | --- |
| [Claude Code][claude-code] | Runs the master session, the `C4-<n>` ticket sessions and the designer, each with Remote Control, so that the owner follows them from a phone |
| [tmux][tmux], the fleet | The tmux session `fleet` on the owner's server: one window per session, named after it, `connect-four` for the master and `C4-<n>` for a ticket, beside `designer` and the super master `super`. The sessions send each other messages by that name, with the `SendMessage` tool of Claude Code |
| [playwright-cli][playwright-cli] | The headless Chromium in which a ticket session checks its change on the server (see [Checks](checks.md)) |
| [Worktrunk][worktrunk] | A worktree per ticket from `origin/master`, set up by `.config/wt.toml` |
| [GitHub][github] | The `C4-` autolink, Project 12 and the `Protect master` ruleset |
| commitlint 21, Husky 9 | Conventional Commits, and the `Refs: C4-<n>` trailer added on a ticket branch |
| GitHub Actions | `ci.yml` (lint, tests), `commit-messages.yml` (commitlint) and `live-check.yml` (hourly and daily checks of the live site) |
| Better Stack Uptime | Two monitors of the live site, every 3 minutes, and its public status page (see [Uptime monitor](../development/live-site.md#uptime-monitor)) |
| Dependabot | Weekly pull requests for npm and GitHub Actions, of releases at least 7 days old |
| pnpm 12, Node.js 26 | Install from the frozen lockfile, pnpm pinned by `packageManager` and Node.js by `.nvmrc` |
| Vitest 5, ESLint 10 | Tests, with 2 workers at most outside CI (`vitest.config.mjs`), and lint of the code |
| Playwright 1 | The visual test, in the Docker image of Playwright, only in CI: Docker is not available to the sessions on the server |
| Redocly CLI 2 | Lint of the OpenAPI document |
| Wrangler 4, Workers Builds | `pnpm dev` locally, and the deployment of `master` |

The table gives major versions only: Dependabot bumps the others every week. The exact ones are in
`package.json` and `pnpm-lock.yaml`.

## Worktrunk project hooks

`.config/wt.toml` holds one hook, `pre-start`, which runs when `wt switch --create` makes a
worktree, before any later step:

- **`install`** runs `pnpm install --frozen-lockfile`. Its `prepare` script sets up the Husky
  hooks, so the first commit of the worktree already gets the `Refs: C4-<n>` trailer and the
  commitlint check. The frozen lockfile installs the versions it records, and fails rather than
  change them.

Worktrunk asks once to approve a project command, and again whenever it changes: `--yes` skips the
question, and `wt hook pre-start` runs the hook again in an existing worktree.

No port is assigned per worktree: `pnpm dev` serves on 8787, and when 8787 is taken, `wrangler dev`
serves on another free port (8788 for the second server), so several worktrees run it at once. The
skill [`run-connect-four`](../../.claude/skills/run-connect-four/SKILL.md#2-start) says how to
choose the port instead.

## Commit hooks and the ticket reference

- `.husky/prepare-commit-msg` runs `scripts/commit-message/prepare-commit-msg.js`: on a branch
  named after a ticket, it adds `Refs: C4-<n>` to a message that has none.
- `.husky/commit-msg` runs commitlint with `commitlint.config.js`, the conventional config, which
  requires no trailer: a commit outside a ticket passes without one. The CI checks each commit of
  a pull request, and its title, with the same configuration.
- Merge commits and the commits of Dependabot and release-please are not checked.

## Cloudflare

`wrangler.jsonc` describes the Worker, its files, its Durable Objects and the custom domain
`connect-four.issoufi.fr`. Workers Builds deploys each new commit of `master` and reports a
`Workers Builds: connect-four` check on it. [docs/deployment.md](../deployment.md) gives the
manual deployment.

[tooling]: https://github.com/AIssoufi/AIssoufi/blob/main/docs/agentic-architecture/tooling.md
[claude-code]: https://github.com/AIssoufi/AIssoufi/blob/main/docs/agentic-architecture/tooling-claude-code.md
[tmux]: https://github.com/tmux/tmux
[playwright-cli]: https://github.com/microsoft/playwright-cli
[worktrunk]: https://github.com/AIssoufi/AIssoufi/blob/main/docs/agentic-architecture/tooling-worktrunk.md
[github]: https://github.com/AIssoufi/AIssoufi/blob/main/docs/agentic-architecture/tooling-github.md
