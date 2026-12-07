# 0024. Merge a new capture and report it as a deviation

- Date: 2026-12-08
- Status: Accepted; amends the approval of a new capture in
  [0023](0023-compare-each-page-with-its-approved-capture-in-ci.md)

## Context

[0023](0023-compare-each-page-with-its-approved-capture-in-ci.md) compares each page of the site
with its approved capture of `tests/visual/captures/` in the job « Visual test », and says that a
pull request that changes the look updates the captures it changes and that the owner approves
them in it.

Since 2026-12-07, a ticket session merges its own pull request once every check is green
([Checks](../ai-workflow/checks.md), [Life of a ticket](../ai-workflow/ticket-lifecycle.md)), and
the owner does not read the pull requests: nothing waits for that approval. Deviation C4-231-E2
([`docs/deviations/C4-231.md`](../deviations/C4-231.md), found in
[#231](https://github.com/AIssoufi/connect-four/issues/231)) asked whether such a pull request
should wait for the owner. The owner answered on 2026-12-08, in
[#233](https://github.com/AIssoufi/connect-four/issues/233): the session merges it on its own,
and reports each new capture in its deviations.

## Decision

- A pull request that changes the look updates the captures of the pages it changes, with
  `pnpm test:visual:docker --update-snapshots`, as 0023 says.
- The ticket session merges it once every check is green, « Visual test » included, without
  waiting for the owner.
- In the same pull request, it notes the new captures in `docs/deviations/C4-<n>.md` as one
  deviation that is not blocking: for each capture, the page, the width, 1440 or 390, and why it
  changed, with a link to its file in `tests/visual/captures/`. The owner and the designer read
  it on `master`, and ask for a fix when a capture is wrong.
- The rest of 0023 stands: the pages captured, the threshold, the image of Playwright and the
  job.

## Alternatives considered

- **A blocking deviation for each new capture**: the owner approves before the merge, as 0023
  said, but every pull request that changes the look waits for the owner, while the other
  tickets merge on their own.
- **No report**: the job stays green once the captures are updated, so a change of look would
  reach `master` with nobody told, which the visual test is there to prevent.

## Consequences

- A pull request that changes the look merges as fast as any other.
- A wrong capture can reach `master` and the site until the owner or the designer reads its
  deviation; the fix is a ticket, which brings back the right look and its captures.
- The deviations of a ticket list every change of look it made, page by page, which the owner
  reads after the merge rather than in each pull request.
