# 0020. Present the features and the architecture on pages of their own

- Date: 2026-12-06
- Status: Accepted

## Context

Decision 0018 kept the README short, with pictures of the live site, but its sections had grown
with the game: the computer player, the online game and the design shared one list of features
and one section on how the site is built. The owner designed a new README on 2026-12-05, with
two pages of its own: `docs/features.md`, one section per feature with its pictures, and
`docs/architecture.md`, the system as it is
([#199](https://github.com/AIssoufi/connect-four/issues/199)). Its targets, in `docs/design/readme/`, named 13 pictures of the live site, at 2× for sharp
screens, each PNG under 400 KB, and a GIF of two windows of 1280 × 640 CSS px, at 15 frames a
second, under 12 seconds and 5 MB.

## Decision

- `README.md`, `docs/features.md` and `docs/architecture.md` take the structure and the words of
  their targets, with the real figures in place of the placeholders, and the targets go:
  `docs/ai-workflow/design.md` names the three pages as the structure to keep. Where a text of the
  targets did not match the game, the text follows the game.
- What leaves the README goes to the page of its subject: HTTPS to `docs/architecture.md`, and
  the license to `docs/development.md`. The pictures that no page shows any more go.
- The still pictures are taken as decision 0018 took them: a headless Chrome at a device scale
  of 2, Issoufi on a laptop of 1440 × 900, Karim on a phone of 390 × 844 with touch events, the
  same game of 20 moves. They are resized to twice the width that their page shows them at:
  1760 px for the hero, 1280 px for the laptop pictures of `docs/features.md`, which it shows
  640 px wide, and 520 px for every phone, and saved as PNG without loss. They show the dark
  page alone: no browser frame, no cursor.
- The GIF puts a laptop window and a phone side by side in 1280 × 640 px, each in a browser of
  its own:
  - the phone keeps its size, 390 × 592;
  - the laptop window is 1105 × 800 and shown at 0.74, in the 818 × 592 px left, so that its wide
    layout keeps the whole board in view, the end of the round included;
  - it records the end of the game: Issoufi aims and plays, then Karim aims and plays the winning
    move;
  - the mouse of Issoufi and the taps of Karim are drawn over the frames, which are sampled 15
    times a second on one clock;
  - the frames share one palette, which adds the colors of `public/tokens.css` to a median cut,
    and each one keeps only the pixels that changed.

## Alternatives considered

- **The GIF at 2×**, 2560 × 1280: the screencast of Chrome gives its frames in CSS px whatever
  the device scale, and screenshots at 2× come at fewer than 15 a second. At 1×, the README shows
  the GIF at 0.69, sharp enough.
- **The laptop window at 818 × 592 CSS px, shown at 1:1**: under 960 px wide, the page takes its
  medium layout, the cards above the board, and the bottom of the board leaves the window.
- **A laptop of 1440 × 900 and a phone of 390 × 844 at one scale**, 0.66: the two screens of
  the designs, but the README would show their text at less than half its size.
- **No pointer in the GIF**: what decision 0018 did, but an aim with no pointer looks like a token
  that moves by itself.
- **PNG with a palette**, to stay further under 400 KB: the hero takes 369 KB without loss, and a
  palette turns the glow of the tokens into rings, as decision 0018 found.

## Consequences

| Figure | Before (`bfd63f3`) | After |
| --- | --- | --- |
| `README.md` | 95 lines, 5,976 bytes | 115 lines, 5,126 bytes |
| Pages of the README | none | `docs/features.md`, `docs/architecture.md` |
| Pictures | 3,268,094 bytes: six PNG, one GIF, the logo | 3,119,947 bytes: 12 PNG, one GIF, the logo |
| Largest PNG | 498,405 bytes, `screens.png` | 369,251 bytes, `hero.png` |
| GIF | 1,822,304 bytes, 1422 × 808, 108 frames, 16 s | 610,880 bytes, 1280 × 640, 32 frames, 6.5 s |
| Tests | 2081, in 57 files | 2081, in 57 files |
| Uploaded bundle | unchanged | unchanged: `docs/` is not served |

- Each new set of pictures adds about 3 MB to the history of the repository.
- A ticket that changes what a picture shows takes it again on the live site, once deployed, at
  the size and with the method above.
- At 320 px wide, the page of a code scrolls sideways by 32 px, and the board of the game
  against the computer ends 23 px below a screen of 568 px: `docs/features.md` says 360 px, the
  width at which every page fits.
  [#201](https://github.com/AIssoufi/connect-four/issues/201) makes every page fit at 320 px.
