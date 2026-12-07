# 0023. Compare each page with its approved capture in CI

- Date: 2026-12-06
- Status: Accepted; the approval of a new capture is amended by
  [0024](0024-merge-a-new-capture-and-report-it-as-a-deviation.md)

## Context

An audit of 2026-12-06 found 33 differences between the screens and the site, each written by a
ticket on its own
([`docs/ai-workflow/design.md`](../ai-workflow/design.md#design-and-code-stay-the-same)).
The owner's decisions on that audit keep design and code the same with two tickets: the page
`/design`, which shows each component in its states
([#209](https://github.com/AIssoufi/connect-four/issues/209)), and a visual test that catches a
change of look that nobody approved
([#210](https://github.com/AIssoufi/connect-four/issues/210), step 11.2 of
[the design roadmap](../design/roadmap.md)). The Vitest tests run in jsdom, which lays nothing
out: they check classes, texts and the rules of the style sheets, never what a page looks like.

## Decision

- [Playwright](https://playwright.dev/) Test, `@playwright/test` pinned to one version, captures
  each page of the site with Chromium and compares it with `toHaveScreenshot`: the home page, the
  game on one screen, the game against the computer, the page of a code, `/design`, the API docs,
  the page not found, and the online page as it invites, as it is joined, in a game between two
  players and for a code that no game has. That makes 11 pages, at 1440 × 900 and at 390 × 844
  with touch, so 22 captures in `tests/visual/captures/`, 2.7 MB in all.
- Each capture takes the whole page once its fonts are loaded, with reduced motion and the
  animations stopped. The tiles and the link of the code of a new online game are masked, since
  each game draws its own code. Each pixel counts: no share of pixels may differ, and the
  threshold of color, 0.004 in the YIQ space of pixelmatch, lets only the rendering noise of one
  processor against another pass, one level on each channel. A color fails once it moves by two
  levels on its three channels or on red or green, or by four on blue. The comparison of
  Playwright leaves out the pixels that smooth an edge.
- It runs in the Docker image of Playwright, `mcr.microsoft.com/playwright`, of the same version
  as `@playwright/test`, which brings its Chromium and the fonts of its Ubuntu: the job
  « Visual test » of the CI runs in it, and `pnpm test:visual:docker` runs it on a computer, so
  that a capture made on a computer matches the one of the CI. `tests/visual/image.test.js`
  keeps the three versions the same.
- A capture that differs fails the job, which attaches the approved capture, the new one, their
  difference and the report of Playwright. A pull request that changes the look updates the
  captures it changes, with `pnpm test:visual:docker --update-snapshots`, and shows them: the
  owner approves them in it. Amended on 2026-12-08 by
  [0024](0024-merge-a-new-capture-and-report-it-as-a-deviation.md): the ticket session merges the
  new captures without that approval, and lists them in a deviation that the owner reads after
  the merge.

## Alternatives considered

- **The scripts of Chrome DevTools Protocol** that take the pictures of the README and of the
  pull requests: they capture, but compare nothing, report nothing, and would need their own
  runner.
- **A hosted service**, such as Percy, Chromatic or Argos: a review page for each change, but an
  account, a token in the CI, pages sent to a third party, and a cost past a free quota.
- **Vitest in browser mode**, with its `toMatchScreenshot`: one test runner for the project, but
  its browser mode needs a provider, Playwright itself, and serves the modules through Vite,
  while the site needs the Worker for its online pages and its API docs.
- **Playwright on the runner of GitHub**, after `playwright install --with-deps chromium`: no
  image to pull, but its fonts and its libraries are not those of a computer, so the captures
  could only be made in CI.
- **The threshold of color of Playwright, 0.2**: it lets a color move by several levels unseen.
  With it, the cards and the inputs passed from `#111729` to `#161C2E`, the drift of one blue
  into several that the audit found. With 0.004, the same change fails 14 of the 18 tests, and
  so does a move to `#13192B`, two levels.
- **A threshold of 0**: the captures made on an arm64 computer failed in CI, on amd64, on 10 of
  the 22, up to 112,913 pixels of `/design`, every one by one level on one channel or more: the
  shadows, the glows and the blurs round differently from one processor to another.
- **A share of pixels that may differ**, such as 1 %: it would absorb a difference of rendering
  between two systems, and also a small change of look, such as a border or a token that moves
  by a pixel, which is what the test is for.

## Consequences

- The job « Visual test » took 56 seconds on its first run, in
  [#222](https://github.com/AIssoufi/connect-four/pull/222): 25 to pull the image, 11 to set up
  pnpm and Node.js and to install, 11 to compare the 22 captures, and the rest to start and
  stop. It runs beside the other jobs, so a pull request waits 7 seconds more than for
  « Lint and test », 49 seconds, the longest job before it. On a computer, once the image is
  pulled, `pnpm test:visual:docker` takes about 50 seconds the first time, which installs the
  dependencies for Linux, then 14.
- It does not catch:
  - what a page shows once played: a win, a draw, a rematch, an opponent away, the rules dialog,
    a message. `/design` shows those components in their states, but no capture follows a game;
  - the hover, the focus and the press of a control, and the animations, which are off;
  - the other widths, such as the medium layout from 600 px or a phone held sideways, and
    the other browsers, Safari and Firefox;
  - the fonts of the devices of the players: the captures render in Linux, not in macOS, iOS
    or Android;
  - the contrast and the accessibility of a page, which other checks cover.
- The API docs load Swagger UI from jsDelivr: the job needs the network, and fails when jsDelivr
  does not answer.
- A new version of Playwright changes the three versions together, and may change every capture.
