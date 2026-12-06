/**
 * The constants of the page of the components, `/design` (step 11.1 of
 * `docs/design/roadmap.md`): the pages whose parts it shows, the classes of its layout, and the
 * data of its examples. Its names of components, states and tokens are in English, as
 * `docs/design/README.md` and `docs/design/tokens.json` write them (T18).
 */

/**
 * The pages that the components come from, by the path that the site serves each at. A state
 * takes the stylesheets and the icons of its page, and the parts of the page that no module
 * builds, such as the mode list of the home page: the page of the components shows them as the
 * page itself holds them, never a copy.
 */
export const DESIGN_PAGES = {
  home: '/',
  local: '/local',
  computer: '/computer',
  code: '/code',
  online: '/play',
};

/** The stylesheet of the page of the components, which each state joins to those of its page. */
export const DESIGN_STYLESHEET = '/design.css';

/** The stylesheet of the tokens, whose `:root` names every token. */
export const TOKENS_STYLESHEET = '/tokens.css';

/** The selectors that the page of the components reads, in itself and in the pages it shows. */
export const DESIGN_SELECTORS = {
  sections: '#design-sections',
  main: '.design',
  stylesheets: 'link[rel="stylesheet"]',
  sprite: '.icon-sprite',
  focusTaker: '[autofocus]',
};

/**
 * The parts of the pages that the page of the components shows as they are and that no other
 * constant names: the secondary button « Non merci » of a rematch, the mode list of the home page,
 * the nickname field of an invitation and the code tiles of the page of a code.
 */
export const DESIGN_PART_SELECTORS = {
  secondaryButton: '#decline-rematch',
  modeList: '.mode-list',
  nicknameField: '#join-form .field',
  codeEntry: '.code-entry',
};

/** The class of the header of a page, which `header.js` fills. */
export const SITE_HEADER_CLASS_NAME = 'site-header';

/** The class names of the layout of the page: a section, its states and its tokens. */
export const DESIGN_CLASS_NAMES = {
  section: 'design-section',
  title: 'design-title',
  states: 'design-states',
  state: 'design-state',
  frame: 'design-frame',
  stateName: 'design-state-name',
  tokens: 'design-tokens',
  layoutPrefix: 'design-layout-',
};

/**
 * The widths of the states of a section: `full`, the width of the page, for the header; `wide`,
 * at most the full width of the board, for a component that takes the width it gets; `card`, the
 * width of a player card beside the board; `inline`, the width of the component itself.
 */
export const DESIGN_LAYOUTS = {
  full: 'full',
  wide: 'wide',
  card: 'card',
  inline: 'inline',
};

/** The language of the names of the page, which its French examples do not share. */
export const DESIGN_NAMES_LANGUAGE = 'en';

/** The prefix of the id of a section, its anchor, such as `design-board`. */
export const DESIGN_SECTION_ID_PREFIX = 'design-';

/** The words before the tokens of a component. */
export const DESIGN_TOKENS_LABEL = 'Tokens:';

/** The players of the online examples, with the nicknames of the screens of the README. */
export const DESIGN_PLAYERS = {
  red: { nickname: 'Issoufi', online: true },
  yellow: { nickname: 'Karim', online: true },
};

/**
 * A game being played, the board top row first: three tokens each, red to play. The won game of
 * the cards is the second board of the rules, where red has just aligned four.
 */
export const DESIGN_PLAYING_ROWS = ['.......', '.......', '.......', '.......', '..YY...', '.RRR.Y.'];

/** The codes of the code tiles, as the docs of the code entry write them: typed in part, whole. */
export const DESIGN_CODES = {
  empty: '',
  typing: 'K7M',
  complete: 'K7M2QX',
};

/** The nickname typed in the filled text field. */
export const DESIGN_NICKNAME = 'Issoufi';
