# Roles

[Roles][roles] and [Overview][overview] describe the roles and their messages. In this repository:

| Role | Name | Here |
| --- | --- | --- |
| Owner | | Sets the priorities, designs the look, decides what needs the owner |
| Designer | | Answers the deviations in `docs/deviations/`, read from `master` |
| Master session | `connect-four master` | Works in the main checkout on `master`: starts the ticket sessions, relays the answers, removes the finished worktrees; never writes code, never merges |
| Ticket session | `C4-<n>` | Works in its own worktree on the branch `C4-<n>`, checks, tests and merges its own pull request |
| Dependabot | `app/dependabot` | Not an agent: weekly pull requests for npm and GitHub Actions |

- A ticket session merges only once every check of its pull request is green and no blocking
  deviation waits for an answer: the `Protect master` ruleset enforces the required checks on
  GitHub.
- A ticket session that finds something outside its ticket notes it as a deviation, never as a fix
  on the way; it becomes an issue of its own.
- Dependabot proposes no major npm update (`.github/dependabot.yml`): each one goes through its own
  ticket, as ESLint 10 did.

[roles]: https://github.com/AIssoufi/AIssoufi/blob/main/docs/agentic-architecture/roles.md
[overview]: https://github.com/AIssoufi/AIssoufi/blob/main/docs/agentic-architecture/overview.md
