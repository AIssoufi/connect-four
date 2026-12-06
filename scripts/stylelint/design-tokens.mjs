import stylelint from 'stylelint';
import valueParser from 'postcss-value-parser';

const {
  createPlugin,
  utils: { report, ruleMessages, validateOptions },
} = stylelint;

/** The name of the rule, under the namespace of the project. */
export const RULE_NAME = 'connect-four/design-tokens';

/**
 * The properties whose values come from the tokens, as step 10.1 of `docs/design/roadmap.md`
 * lists them, with their longhands, and `opacity` (decision C5).
 */
const CHECKED_PROPERTY_PATTERN = new RegExp([
  '^(color',
  'background(-color)?',
  'border(-(top|right|bottom|left|block|inline)(-(start|end))?)?-color',
  'outline-color',
  'fill',
  'stroke',
  'box-shadow',
  'font-size',
  'border(-[a-z]+)*-radius',
  '(row-|column-)?gap',
  'padding(-[a-z]+)*',
  'margin(-[a-z]+)*',
  'opacity)$',
].join('|'));

/**
 * The keywords that carry no value of the design: the four of the roadmap, and `auto` and `none`
 * (decision S1). Compared in lower case, as CSS ignores the case of keywords.
 */
const ALLOWED_KEYWORDS = ['inherit', 'currentcolor', 'transparent', 'auto', 'none'];

/** The words of the syntax of `color-mix()`, which name its color space. */
const COLOR_MIX_KEYWORDS = ['in', 'srgb'];

/** The keyword of `box-shadow` that draws the shadow inside the box. */
const INSET_KEYWORD = 'inset';

/** The operators of a math function, which `postcss-value-parser` reads as words. */
const MATH_OPERATORS = ['*', '/', '+', '-'];

/** The functions that compute a value from tokens, in which unitless numbers may scale them. */
const MATH_FUNCTIONS = ['calc', 'min', 'max', 'clamp'];

/** The function that mixes a color of the tokens with transparent, at a strength of the tokens. */
const COLOR_MIX_FUNCTION = 'color-mix';

/** The function that reads a token. */
const VAR_FUNCTION = 'var';

/** The radius of a circle, allowed in `border-radius` alone (decision S1). */
const CIRCLE_RADIUS = '50%';

/** The opacities that need no token: fully see-through and fully opaque (decision C5). */
const PLAIN_OPACITIES = ['0', '1'];

/** The condition of the block whose colors are those that the system forces (decision S1). */
const FORCED_COLORS_PATTERN = /forced-colors\s*:\s*active/i;

export const messages = ruleMessages(RULE_NAME, {
  rejected: (property, part) => `Expected a token instead of "${part}" in "${property}"`,
});

/**
 * Tells whether a node sits inside the block of forced colors, whose colors are those that the
 * system forces, such as `Canvas` and `CanvasText`.
 * @param {import('postcss').Node} node - A declaration, or a rule or an at-rule around it.
 * @returns {boolean} True when an enclosing `@media` asks for forced colors.
 */
const isInForcedColors = (node) => {
  const { parent } = node;
  if (!parent) return false;
  const isForcedColorsMedia = parent.type === 'atrule'
    && parent.name.toLowerCase() === 'media'
    && FORCED_COLORS_PATTERN.test(parent.params);
  return isForcedColorsMedia || isInForcedColors(parent);
};

/**
 * Tells whether a word of a value is allowed where it stands.
 * @param {object} params
 * @param {string} params.word - The word, such as `0`, `auto`, `50%` or `4px`.
 * @param {string} params.property - The property, in lower case, such as `border-radius`.
 * @param {boolean} params.isInMath - True inside `calc()`, `min()`, `max()` or `clamp()`.
 * @param {boolean} params.isInColorMix - True inside `color-mix()`.
 * @returns {boolean} True for a word that carries no value of the design.
 */
const isAllowedWord = ({
  word, property, isInMath, isInColorMix,
}) => {
  const lowerWord = word.toLowerCase();
  const number = valueParser.unit(word);
  const isUnitlessNumber = Boolean(number) && number.unit === '';
  if (word === '0' || ALLOWED_KEYWORDS.includes(lowerWord)) return true;
  if (isInMath && (isUnitlessNumber || MATH_OPERATORS.includes(word))) return true;
  if (isInColorMix && COLOR_MIX_KEYWORDS.includes(lowerWord)) return true;
  if (property === 'box-shadow' && lowerWord === INSET_KEYWORD) return true;
  if (property.endsWith('radius') && word === CIRCLE_RADIUS) return true;
  return property === 'opacity' && PLAIN_OPACITIES.includes(word);
};

/**
 * Lists the parts of a value that do not come from the tokens: lengths, colors, percentages,
 * keywords or functions other than those that build on tokens.
 * @param {object} params
 * @param {string} params.value - The value of the declaration.
 * @param {string} params.property - The property, in lower case.
 * @returns {string[]} The parts written out, in their order, empty when the value builds on tokens.
 */
export const findWrittenOutParts = ({ value, property }) => {
  const parts = [];
  const visit = ({ nodes, isInMath, isInColorMix }) => {
    nodes.forEach((node) => {
      if (node.type === 'word') {
        const isAllowed = isAllowedWord({
          word: node.value, property, isInMath, isInColorMix,
        });
        if (!isAllowed) parts.push(node.value);
        return;
      }
      if (node.type !== 'function') return;
      const name = node.value.toLowerCase();
      if (name === VAR_FUNCTION) return;
      const isMath = MATH_FUNCTIONS.includes(name);
      const isColorMix = name === COLOR_MIX_FUNCTION;
      if (!isMath && !isColorMix) {
        parts.push(valueParser.stringify(node));
        return;
      }
      visit({ nodes: node.nodes, isInMath: isInMath || isMath, isInColorMix: isColorMix });
    });
  };
  visit({ nodes: valueParser(String(value ?? '')).nodes, isInMath: false, isInColorMix: false });
  return parts;
};

/**
 * The rule: in the style sheets it checks, a color, a font size, a radius, a spacing, an opacity
 * or a shadow comes from a token, as `docs/design/README.md` asks.
 * @param {boolean} primary - True to turn the rule on.
 * @returns {import('stylelint').RuleBase} The rule.
 */
const ruleFunction = (primary) => (root, result) => {
  const isValid = validateOptions(result, RULE_NAME, { actual: primary, possible: [true] });
  if (!isValid) return;
  root.walkDecls((decl) => {
    const property = decl.prop.toLowerCase();
    if (!CHECKED_PROPERTY_PATTERN.test(property) || isInForcedColors(decl)) return;
    findWrittenOutParts({ value: decl.value, property }).forEach((part) => {
      report({
        result,
        ruleName: RULE_NAME,
        message: messages.rejected(decl.prop, part),
        node: decl,
        word: part,
      });
    });
  });
};

ruleFunction.ruleName = RULE_NAME;
ruleFunction.messages = messages;

export default createPlugin(RULE_NAME, ruleFunction);
