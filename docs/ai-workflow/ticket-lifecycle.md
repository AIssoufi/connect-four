# Life of a ticket

[Life of a ticket][ticket-lifecycle] gives the steps shared by every repository. In this
repository, a ticket goes through these steps.

1. **Issue.** A GitHub issue in English, in Project 12, with a *Priority* from P0 to P3. The
   master session takes the open issues by priority, the oldest first within one.
2. **Start.** The worktree is named `connect-four.C4-<n>`, on the branch `C4-<n>` taken from
   `origin/master`. The `pre-start` hook of `.config/wt.toml` installs the dependencies with
   `pnpm install --frozen-lockfile`, which also sets up the Git hooks before the first commit
   (see [Tooling](tooling.md#worktrunk-project-hooks)). A ticket session starts there in its own
   window of the tmux session `fleet`, named `C4-<n>`, with the single instruction
   `Traite le ticket C4-<n>.`
3. **Commits.** Conventional Commits. On a branch named after a ticket, the `prepare-commit-msg`
   hook adds a `Refs: C4-<n>` trailer to the last paragraph of each; commitlint does not require
   it. On every branch, the `commit-msg` hook runs commitlint (see *Commit messages* in
   [docs/development.md](../development.md#commit-messages)). The session rebases on
   `origin/master` rather than merging it.
4. **Browser check and tests** before the pull request, with `playwright-cli`: see
   [Checks](checks.md). Locally, the session runs only the checks of what its change touches;
   CI runs them all. What the session decides alone becomes a [deviation](#deviations), and the
   work goes on.
5. **Pull request** against `master`, with the list of its deviations and `Closes #<n>`. Its
   title is a Conventional Commit too, which commitlint checks.
6. **Checks.** GitHub Actions runs `Lint and test`, `Test on Node.js 22`, `Test on Node.js 24`,
   `Visual test` and `Check the commit messages and the title`: the whole lint, every test and
   the visual test, which run in full only there. The session waits for them with
   `gh pr checks --watch` in the background, never with a loop in the foreground. No preview is
   deployed for a pull request ([#35](https://github.com/AIssoufi/connect-four/issues/35)).
7. **Merge.** Once the checks are green and no deviation labelled `blocks-merge` waits for an
   answer, the ticket session merges its own pull request with a merge commit whose body is
   `Closes #<n>`, tells the master `DONE:` with `SendMessage`, and the master closes its window
   and removes the worktree. A pull request it cannot merge stays open, and it tells the master
   `WAITING:` with the reason. The `Protect master` ruleset requires the first three checks to
   pass on a branch up to date with `master`, and refuses force pushes and the deletion of
   `master`.
8. **Deployment.** Workers Builds deploys the new `master` to <https://connect-four.issoufi.fr>
   at once: a merge is a release.

## Deviations

A ticket session never stops to ask. When the ticket, the screens or the docs leave a point open,
it takes the choice that is cheapest to undo, opens it as a deviation, and goes on: a choice
nobody made yet, a ticket that is unclear or contradicts a source, a step that needs the owner, a
bug found outside the ticket, a part of the ticket left undone.

- **One issue per deviation**, labelled `deviation` and a sub-issue of its ticket, in French for
  the designer and the owner. The `ticket-deviations` skill opens it with
  `deviations.pl add C4-<n>`: what the session found, its provisional choice, and one question.
- **Its labels carry its state**, so no script reads the comments:

  | Label | Meaning |
  | --- | --- |
  | `deviation` | Every deviation, open or closed: `is:issue label:deviation` lists every choice made alone |
  | `needs-designer` | Waits for the designer |
  | `needs-owner` | Waits for the owner: a secret, an account, a permission, a product decision |
  | `blocks-merge` | No choice is safe to merge without the answer: the pull request of its ticket waits for it |

- **The answer** is one comment on the issue of the deviation, whose first line starts with
  `Décision :` and applies as written: values, tokens, exact texts. The designer signs it on its
  last line `_Décision du designer._`, or `_Décision du designer, transmise par le propriétaire._`
  when the owner posts the designer's answer. An answer that the owner gives in a chat, a session
  writes on the issue, starting with `Décision (donnée par le propriétaire) :`. When the
  provisional choice stays, they close the issue. When a change is wanted, they remove its
  `needs-*` label and leave it open: the session of its ticket applies it while its ticket is
  open, or else the master starts a session on the deviation as a ticket of its own; the pull
  request that applies it closes it (`Closes #<n>`). When only the owner can settle it, the
  designer asks in that same comment and replaces `needs-designer` with `needs-owner`.
- **The designer** opens no issue, save the one of a new [design package](design.md#the-screens),
  edits neither the body of a deviation nor any file, and writes no code: when a decision changes
  a design source, it says what changes, precisely enough to apply as written, and the pull
  request that applies the deviation updates the source, citing the issue.
- **The designer's guide** is [docs/deviations/README.md](../deviations/README.md), in French: a
  copy of the guide of the `ticket-deviations` skill, recopied when that guide changes. The
  `C4-<n>.md` files next to it are the deviations written before December 2026, kept as an
  archive: no session writes there any more, and their entries that nobody had answered are
  issues now.

[ticket-lifecycle]: https://github.com/AIssoufi/AIssoufi/blob/main/docs/agentic-architecture/ticket-lifecycle.md
