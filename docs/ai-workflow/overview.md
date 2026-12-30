# How agents work on this repository

Since October 2026, Claude Code agents maintain this repository. Since 2026-12-07, a master session
starts one ticket session per issue, which implements it, checks it in a browser, writes the tests
and merges its own pull request; what it decides alone becomes a deviation, a GitHub issue that
the designer or the owner answers, so no session waits. The setup is shared with the other
repositories of the owner, and the [agentic architecture docs][agentic-architecture] of the GitHub
profile describe it. These pages give only what is specific to this repository.

## This repository at a glance

| Item | Value |
| --- | --- |
| Ticket key | `C4-`, an autolink: `C4-18` in a commit links to issue 18 |
| Base branch | `master`, with no `develop`: every pull request targets it |
| Deployment | Workers Builds deploys `master` to <https://connect-four.issoufi.fr> on each merge |
| Board | GitHub Project 12, *connect-four roadmap*, with a *Status* and a *Priority* field |
| Sessions | windows of the tmux session `fleet` on the owner's server: the master `connect-four`, and one session per ticket, named after it, such as `C4-18` |
| Deviations | issues labelled `deviation`, each a sub-issue of its ticket, answered on GitHub: see [Deviations](ticket-lifecycle.md#deviations) |
| Instructions | [AGENTS.md](../../AGENTS.md), which each session loads at its start, Claude Code through the import of [CLAUDE.md](../../CLAUDE.md), and the skill [`run-connect-four`](../../.claude/skills/run-connect-four/SKILL.md), which gives the commands |
| Records | [docs/decisions/](../decisions/) and [docs/evolution.md](../evolution.md) |

## Pages

- [Roles](roles.md): who does what here.
- [Life of a ticket](ticket-lifecycle.md): from an issue to a deployed merge, and the deviations
  noted on the way.
- [Checks](checks.md): the checks of a ticket session, and those that the repository enforces
  itself.
- [Traces](traces.md): where the history of the work is recorded.
- [Tooling](tooling.md): the tools and their versions in this repository.
- [Design](design.md): the screens to match, and the README and its two pages, which stay as the
  owner set them.

[agentic-architecture]: https://github.com/AIssoufi/AIssoufi/blob/main/docs/agentic-architecture/README.md
