# The visual test

[Back to Development](../development.md)

## Run the visual test

`tests/visual/pages.visual.js` captures each page of the site with
[Playwright](https://playwright.dev/), at 1440 × 900 and at 390 × 844 with touch, once its data and
its fonts are loaded and with the motion off, and compares it with its approved capture of
`tests/visual/captures/` ([#210](https://github.com/AIssoufi/connect-four/issues/210),
[decision 0023](../decisions/0023-compare-each-page-with-its-approved-capture-in-ci.md)):

- the home page, the game on one screen, the game against the computer, the page of a code,
  `/design`, the privacy page, the legal notice, the API docs and the page not found, as each one
  loads;
- the online page as it invites, as it is joined, in a game between Issoufi and Karim, and for a
  code that no game has. The tiles and the link of the code of a new game are masked.

A page that requests its data after it loads, such as the game of `/local`, needs a `readySelector`
in the list `PAGES`: what it shows only once they arrived. The capture waits for it, and fails when
it never comes. Another test holds these requests, and checks that the selector then matches
nothing.

One test compares no capture: at both widths, it gives the invitation a link as long as the one of
the site, and fails when its code is cut, when the page scrolls sideways, or when a click on the
link does not select the whole of it.

`playwright.config.js` starts its own `wrangler dev` on port 8799. Fonts render a little
differently on each system, so the test runs in the Docker image of Playwright, in CI as on a
computer, with Docker running:

```sh
pnpm test:visual:docker                     # compares each page with its approved capture
pnpm test:visual:docker --update-snapshots  # writes the captures of what changed
```

The dependencies for Linux go into two Docker volumes, `connect-four-visual-modules` and
`connect-four-visual-store`, apart from the `node_modules` of the computer. A capture that
differs leaves, in `test-results/visual/`, the approved one, the new one and their difference.
Outside CI, `playwright.config.js` gives Playwright one worker.

The Claude sessions of the server never run the visual test: Docker is not available to them, so
for them it runs only in CI. When a change alters the look of a page, the `Visual test` check of
its pull request fails, and the artifact `visual-differences` of that run holds the new capture
of each page that differs, such as
`visual/pages.visual.js-the-page-computer-390/computer-actual.png`. The session downloads it
with `gh run download <run> -n visual-differences`, looks at each new capture, copies it over its
approved one, here `tests/visual/captures/computer-390.png`, and pushes it.

A pull request that changes the look of a page updates its captures, with `--update-snapshots` on
a computer, or from the artifact of CI on the server. The ticket session merges it once every
check is green, and notes the new captures, each with its page, its width and why it changed, in
a deviation issue that is not blocking: the owner reads it on GitHub after the merge
([decision 0024](../decisions/0024-merge-a-new-capture-and-report-it-as-a-deviation.md),
[Design](../ai-workflow/design.md#design-and-code-stay-the-same)).

`tests/visual/image.test.js`, one of the Vitest tests, keeps `@playwright/test`, the image of the
CI and the image of `tests/visual/run-in-docker.sh` on one version: a new version of Playwright
changes the three together, and may change the captures.
