import { describe, it, expect } from 'vitest';
import stylelint from 'stylelint';
import plugin, { RULE_NAME, findWrittenOutParts } from './design-tokens.mjs';

/**
 * Lints a style sheet with the rule alone.
 * @param {string} code - The style sheet.
 * @param {unknown} [option] - The option of the rule, true to turn it on.
 * @returns {Promise<{ parts: string[], invalidOptions: number }>} The parts that the rule
 *   refuses, read from its messages in their order, and the number of invalid option warnings.
 */
const lint = async (code, option = true) => {
  const { results: [result] } = await stylelint.lint({
    code,
    config: { plugins: [plugin], rules: { [RULE_NAME]: option } },
  });
  return {
    parts: result.warnings.map(({ text }) => text.match(/instead of "(.*)" in/)?.[1]),
    invalidOptions: result.invalidOptionWarnings.length,
  };
};

describe('the rule design-tokens', () => {
  it('accepts the values built on tokens', async () => {
    const { parts } = await lint(`.a {
      color: var(--color-text);
      background: var(--color-surface);
      padding: var(--space-2) var(--space-4);
      font-size: var(--text-sm);
      border-radius: var(--radius-lg);
      box-shadow: 0 0 0 var(--ring-width) color-mix(in srgb, var(--color-text) var(--alpha-ring), transparent), var(--shadow-card-lift);
      opacity: var(--opacity-faded);
    }`);
    expect(parts).toEqual([]);
  });

  it('accepts 0 and the keywords that carry no value, in any case', async () => {
    const { parts } = await lint(`.a {
      margin: 0 auto;
      padding: 0;
      color: inherit;
      fill: currentColor;
      stroke: CURRENTCOLOR;
      background: transparent;
      box-shadow: none;
      border-color: Transparent;
      margin-top: AUTO;
    }`);
    expect(parts).toEqual([]);
  });

  it('accepts a computation of tokens and unitless numbers', async () => {
    const { parts } = await lint(`.a {
      margin-left: calc(var(--space-2) * -1);
      padding-bottom: calc(var(--space-12) * 2);
      padding-right: calc(var(--space-10) + var(--space-1) - var(--growth));
      border-radius: calc(var(--badge-size) / 3);
      gap: min(var(--space-4), max(var(--space-2), clamp(var(--space-1), var(--x) * 0.5, var(--space-6))));
    }`);
    expect(parts).toEqual([]);
  });

  it('refuses a length, even inside a computation', async () => {
    const { parts } = await lint(`.a {
      padding: 4px 10px;
      margin-left: -6px;
      font-size: 13px;
      gap: 1rem;
      padding-top: calc(var(--board-inset) - 1px);
      row-gap: 2em;
    }`);
    expect(parts).toEqual(['4px', '10px', '-6px', '13px', '1rem', '1px', '2em']);
  });

  it('refuses a color written out, or a strength of a tint other than a token', async () => {
    const { parts } = await lint(`.a {
      color: #fff;
      background-color: rgba(0, 0, 0, 0.5);
      border-color: red;
      outline-color: hsl(0 0% 100%);
      background: color-mix(in srgb, var(--color-text) 10%, transparent);
    }`);
    expect(parts).toEqual(['#fff', 'rgba(0, 0, 0, 0.5)', 'red', 'hsl(0 0% 100%)', '10%']);
  });

  it('refuses a function other than var, calc, min, max, clamp and color-mix', async () => {
    const { parts } = await lint(`.a {
      background: linear-gradient(var(--color-bg), var(--color-surface));
      background-color: url(dot.png);
    }`);
    expect(parts).toEqual(['linear-gradient(var(--color-bg), var(--color-surface))', 'url(dot.png)']);
  });

  it('accepts 50% in a radius alone', async () => {
    const accepted = await lint('.a { border-radius: 50%; border-top-left-radius: 50%; }');
    expect(accepted.parts).toEqual([]);
    const refused = await lint('.a { padding: 50%; opacity: 50%; border-radius: 40%; }');
    expect(refused.parts).toEqual(['50%', '50%', '40%']);
  });

  it('accepts the opacities 0 and 1 alone', async () => {
    const accepted = await lint('.a { opacity: 0; } .b { opacity: 1; }');
    expect(accepted.parts).toEqual([]);
    const refused = await lint('.a { opacity: 0.4; } .b { opacity: .28; }');
    expect(refused.parts).toEqual(['0.4', '.28']);
  });

  it('checks the lengths of a shadow as its colors, and accepts inset there alone', async () => {
    const shadows = await lint(`.a {
      box-shadow: inset 0 var(--x) 0 var(--token-shade), 0 0 8px color-mix(in srgb, currentColor 70%, transparent);
    }`);
    expect(shadows.parts).toEqual(['8px', '70%']);
    const insetElsewhere = await lint('.a { padding: inset; }');
    expect(insetElsewhere.parts).toEqual(['inset']);
  });

  it('checks the longhands of the properties, written in any case', async () => {
    const { parts } = await lint(`.a {
      border-left-color: red;
      border-block-start-color: red;
      margin-inline: 2px;
      padding-block-end: 2px;
      column-gap: 2px;
      PADDING: 2px;
    }`);
    expect(parts).toEqual(['red', 'red', '2px', '2px', '2px', '2px']);
  });

  it('leaves the other properties and the custom properties', async () => {
    const { parts } = await lint(`.a {
      --token-size: 22px;
      width: 10px;
      border: 1px solid var(--color-border);
      outline: 2px solid var(--color-info);
      line-height: 1.5;
    }`);
    expect(parts).toEqual([]);
  });

  it('leaves the colors that the system forces, and only there', async () => {
    const { parts } = await lint(`
      @media (forced-colors: active) {
        .a { color: CanvasText; background: Canvas; }
      }
      @media (min-width: 600px) {
        @media (FORCED-COLORS:active) {
          .b { border-color: ButtonText; }
        }
        .c { color: Canvas; }
      }
      @supports (display: grid) {
        .d { color: GrayText; }
      }
    `);
    expect(parts).toEqual(['Canvas', 'GrayText']);
  });

  it('warns about an option other than true, and checks nothing then', async () => {
    const { parts, invalidOptions } = await lint('.a { padding: 4px; }', 'yes');
    expect(invalidOptions).toBe(1);
    expect(parts).toEqual([]);
  });
});

describe('findWrittenOutParts', () => {
  it('finds nothing in an empty or missing value', () => {
    expect(findWrittenOutParts({ value: '', property: 'padding' })).toEqual([]);
    expect(findWrittenOutParts({ value: undefined, property: 'padding' })).toEqual([]);
    expect(findWrittenOutParts({ value: null, property: 'color' })).toEqual([]);
  });

  it('does not look inside var(), whose fallback the token owns', () => {
    expect(findWrittenOutParts({ value: 'var(--player-color, #fff)', property: 'color' })).toEqual([]);
  });

  it('lists the parts in their order', () => {
    expect(findWrittenOutParts({ value: '4px var(--space-2) 10px 0', property: 'padding' }))
      .toEqual(['4px', '10px']);
  });
});
