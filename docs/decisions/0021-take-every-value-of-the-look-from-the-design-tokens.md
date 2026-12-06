# 0021. Take every value of the look from the design tokens

- Date: 2026-12-06
- Status: Accepted

## Context

The design system of the game, [Puissance 4](https://claude.ai/artifact/NRmpf8MnXsuM9ZbL171WKj),
holds the values of the look, and `docs/design/tokens.json` is its copy in the repository
([#203](https://github.com/AIssoufi/connect-four/pull/203)). `public/tokens.css` declared 70
custom properties, of which five surfaces and `--shadow-card-active` that the design system had
renamed or removed, and lacked 28 of its tokens. The style sheets of `public/` wrote 422 values
out: 20 font sizes where the design system has eight, tints at 13 strengths where it has four,
spacings of 6, 10 or 14 px off its scale of 4 px, radii of 2, 8 and 16 px. Nothing told a new
value from a token, so each screen drifted a little further from the others.

The audit of 2026-12-06 settled the values (C2, C3, J1, M5, M6 in [the decision
document](https://claude.ai/artifact/KFf1Ba4ZzTVVKK7iVKg4Xk)), and the owner settled the rest in
[the questions document](https://claude.ai/artifact/H2r7GBCMk1oKy19bJ52ypM): the opacities (C5, C7),
no glow on the dots of presence (C6), the spacings off the scale (M7), the home title (M8), the
titles of the bottom sheets (M11), and what the check accepts and leaves to the code (S1, S2,
S3). Both documents are in French.

## Decision

- **One source.** `docs/design/tokens.json` stays identical to the design system.
  `public/tokens.css` declares each of its tokens under the same name and with the same value,
  then the tokens that the code owns: the geometry of the board (`--board-*`, `--cell-*`,
  `--strip-*`, `--column-band-*`), `--page-max-width` and the motion (`--motion-*`, `--ease-*`).
- **A test keeps the two in step.** `public/tokens.test.js` reads both files and fails on a token
  of `tokens.json` missing from `tokens.css` or with another value, compared without spaces, quotes
  or case, and on a token of `tokens.css` that `tokens.json` does not hold, outside the tokens that
  the code owns.
- **stylelint keeps the rules on the tokens**, in `pnpm lint` and so in the CI, with one rule of
  the project, `connect-four/design-tokens` (`scripts/stylelint/design-tokens.mjs`). In
  `public/*.css`, outside `public/tokens.css`, a color, background, border color, outline color,
  fill, stroke, shadow, font size, radius, gap, padding, margin or opacity takes a `var()`, `0`,
  `inherit`, `currentColor`, `transparent`, `auto`, `none`, or a `calc()`, `min()`, `max()` or
  `clamp()` of tokens and unitless numbers; a tint is a `color-mix()` of tokens. `50%` goes in a
  radius only, `inset` in a shadow only, and `opacity` also takes 0 and 1. The block
  `@media (forced-colors: active)` keeps the colors that the system forces.
- The rule reads each value with `postcss-value-parser`, which stylelint already installs, now a
  development dependency of its own.

## Alternatives considered

- **`stylelint-declaration-strict-value`**, which the roadmap named: it checks a value as a whole,
  and accepts either every function, `rgba()` included, or none, `calc()` of tokens and
  `color-mix()` included. A value that mixes a token and a length, such as
  `0 0 0 var(--ring-width) color-mix(…)`, and the exceptions that depend on the property (`50%`)
  or on the block (forced colors) need the parts of the value read one by one, which a rule of
  170 lines does, with its tests.
- **A Vitest test that searches the style sheets with regular expressions**: it would parse CSS
  by hand, where stylelint parses it with PostCSS, and give no feedback in the editor.
- **Generate `public/tokens.css` from `tokens.json`**: the site has no build step, and a test keeps
  the file readable as it is served.
- **Check only the colors of a shadow** (S2): the owner chose to check its lengths too, which the
  two tokens of the `ring` family hold.

## Consequences

| Figure | Before (`9e78f04`) | After |
| --- | --- | --- |
| Custom properties of `:root` | 70 | 98: the 77 tokens of `tokens.json`, 21 of the code |
| Values written out in the style sheets | 422 | 0 |
| Font sizes | 20 | 8 |
| Strengths of a tint | 13 | 4 |

- A new value of the look starts in the design system, then `tokens.json` and `tokens.css` in one
  pull request: the test fails until both carry it.
- The rule leaves out the custom properties of a rule, such as `--token-size: 22px`: they hold the
  geometry of a component, which its own rule reads through `var()`.
- The reference mockups still draw the spacings of before M7; `tokens.json` prevails until their
  next drawing.
