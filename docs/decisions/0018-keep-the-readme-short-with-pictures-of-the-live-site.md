# 0018. Keep the README short, with pictures of the live site

- Date: 2026-12-04
- Status: Accepted; the README and its pictures are redesigned by
  [0020](0020-present-the-features-and-the-architecture-on-pages-of-their-own.md)

## Context

The README had grown with the game to 425 lines: how to play, online play, the stack, the two
APIs, the architecture, local runs, deployment, tests, lint, CI and commit messages, under one
screenshot of the local game. The owner wrote the README to come in
`docs/design/readme-target.md`: a short page for a visitor of the repository, with a hero, four
pictures of the online game, an overview of the screens and a GIF of two screens playing the
same game ([#162](https://github.com/AIssoufi/connect-four/issues/162)). Its pictures come from
the live site, at twice the width that the README shows them at, and the GIF stays under 5 MB.

## Decision

- `README.md` takes the structure and the words of the target, with the real number of tests,
  1598, and the target goes: `docs/ai-workflow/design.md` names `README.md` as the structure to
  keep. The license, which the target did not know, takes one line under the author.
- The sections that leave the README move as they were, their links made relative to `docs/`:
  the two APIs and their docs to `docs/api.md`, the deployment and the Previews to
  `docs/deployment.md`, and the rest to `docs/development.md`, how the game behaves included.
- The pictures are taken on `connect-four.issoufi.fr` in a headless Chrome at a device scale of
  2: Issoufi hosts on a laptop of 1440 px, Karim joins on a phone of 390 px with touch events,
  and Karim wins a game of 20 moves with a diagonal. They are resized to twice their width in
  the README (1760 px for the hero and the overview, 1120 px for the laptop pictures of the
  table, 520 px for its phone pictures), and saved as PNG without loss.
- The GIF puts the laptop and the phone side by side. Each one runs in a browser of its own,
  so that both pages stay in the foreground, and its screencast records each frame with its
  time. The frames are sampled every 40 ms on that clock, and a frame equal to the one before
  only lengthens it. All the frames share one palette, which adds the colors of
  `public/tokens.css` to a median cut of the frames, and each one keeps only the pixels that
  changed, the others transparent.
- `docs/screenshot.png`, which only the README showed, goes.

## Alternatives considered

- **PNG with a palette of 256 colors**: 571,839 bytes for the six pictures, against 1,431,814,
  but the glow of each token turns into rings, and a median cut drops the green of « En ligne »,
  which covers few pixels. The glowing tokens are what the README calls the look of the game.
- **WebP without loss**: 917,604 bytes for the six pictures, but the target names PNG files,
  and a PNG opens in any tool that someone uses to check or crop it.
- **A fourth file for how the game behaves**, such as `docs/game.md`: the ticket names three
  files, and the behavior is what a developer checks before changing the pages.
- **Keep `readme-target.md`**: it would keep the words of the owner apart, but two copies of the
  README would drift, and the history of git keeps them.
- **Both pages of the GIF in one browser**: the page in the background pauses its animations, so
  the token would drop on one screen only.
- **Commit the scripts that took the pictures**: they would make the next pictures easy to take
  again, but they need a Chrome and Pillow, which neither the CI nor `pnpm install` provide.

## Consequences

| Figure | Before (`5b106b5`) | After |
| --- | --- | --- |
| `README.md` | 425 lines, 26,423 bytes | 93 lines, 5,508 bytes |
| Pictures of the README | 136,831 bytes, one PNG | 3,254,392 bytes: six PNG, one GIF, the logo |
| GIF | none | 1,822,304 bytes, 1422 × 808, 108 frames, 16 s |
| Tests | 1598, in 47 files | 1598, in 47 files |
| Uploaded bundle | unchanged | unchanged: `docs/` is not served |

- The pictures weigh 3.3 MB in the repository, and each new set adds as much to its history.
- A ticket that changes what a picture shows takes it again on the live site, once deployed.
- The README links to `docs/development.md`, `docs/deployment.md` and `docs/api.md` for the
  details, which the agents keep in step with the code.
