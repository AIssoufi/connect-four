/**
 * stylelint configuration: one rule of the project, connect-four/design-tokens, which keeps every
 * color, font size, radius, spacing, opacity and shadow of the style sheets on the tokens of
 * `public/tokens.css`. That file declares the tokens, so the rule leaves it out. See
 * `docs/decisions/0021-take-every-value-of-the-look-from-the-design-tokens.md`.
 */
export default {
  plugins: ['./scripts/stylelint/design-tokens.mjs'],
  ignoreFiles: ['public/tokens.css'],
  rules: {
    'connect-four/design-tokens': true,
  },
};
