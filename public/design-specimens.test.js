// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  AIM_CLASS_NAMES, BANNER_CLASS_NAMES, GAME_STATE_ATTRIBUTE, GAME_STATES, PLAYER_CARD_CLASS_NAMES,
  SELECTORS, WINNING_CELL_CLASS_NAME,
} from './constants.js';
import { DESIGN_LAYOUTS, DESIGN_PAGES } from './design-constants.js';
import { DESIGN_SECTIONS, takePart } from './design-specimens.js';

/** The pages that the states come from, as the site serves them, by their path in this folder. */
const PAGE_FILES = import.meta.glob(
  ['./index.html', './local.html', './computer.html', './code.html', './play.html'],
  { query: '?raw', import: 'default', eager: true },
);

/**
 * @param {string} route - The path of a page, such as `/local`.
 * @returns {string} Its file in this folder, such as `./local.html`.
 */
const toPageFile = (route) => (route === '/' ? './index.html' : `.${route}.html`);

/** Each page of `DESIGN_PAGES`, by its name, as `DOMParser` reads it. */
const PAGES = Object.fromEntries(Object.entries(DESIGN_PAGES).map(([name, route]) => [
  name, new DOMParser().parseFromString(PAGE_FILES[toPageFile(route)], 'text/html'),
]));

/**
 * Builds a state from its page.
 * @param {object} params
 * @param {string} params.section - The name of its section.
 * @param {string} params.state - Its name.
 * @returns {Element|null} What the state builds.
 */
const buildState = ({ section, state }) => {
  const { states } = DESIGN_SECTIONS.find(({ name }) => name === section);
  const { page, build } = states.find(({ name }) => name === state);
  return build(PAGES[page]);
};

/**
 * @param {Element} root - A part of a page.
 * @param {string} selector - The selector of an element of the part.
 * @returns {string} The text of the element.
 */
const readText = (root, selector) => root.querySelector(selector)?.textContent;

describe('the sections of the page of the components', () => {
  it('follow the components of the design system, each with an id of its own and a known width', () => {
    expect(DESIGN_SECTIONS.map(({ name }) => name)).toEqual([
      'Header', 'Buttons', 'Token', 'Player card', 'Board', 'Banner', 'Dialog', 'Mode list',
      'Level cards', 'Segmented control', 'Input', 'Code tiles',
    ]);
    const ids = DESIGN_SECTIONS.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    DESIGN_SECTIONS.forEach(({ layout }) => {
      expect(Object.values(DESIGN_LAYOUTS)).toContain(layout);
    });
  });

  it.each(DESIGN_SECTIONS.flatMap(({ name: section, states }) => states.map(({ name, page }) => [
    section, name, page,
  ])))('builds %s, %s, from the page %s', (section, state, page) => {
    expect(Object.keys(DESIGN_PAGES)).toContain(page);
    expect(buildState({ section, state })).toBeInstanceOf(Element);
  });

  it.each(DESIGN_SECTIONS.flatMap(({ name: section, states }) => states.map(({ name, build }) => [
    section, name, build,
  ])))('builds %s, %s, from the modules alone or not at all without its page', (section, state, build) => {
    const elem = build(null);

    expect(elem === null || elem instanceof Element).toBe(true);
  });
});

describe('the header', () => {
  it('shows the action of each page, none on the home page', () => {
    const noAction = buildState({ section: 'Header', state: 'No action' });
    const newGame = buildState({ section: 'Header', state: 'New game' });

    expect(noAction.querySelector('#new-game')).toBeNull();
    expect(newGame.querySelector('#new-game')).not.toBeNull();
  });

  it('shows « Annuler » on the invitation and « Quitter » in the game, each in its view', () => {
    const cancel = buildState({ section: 'Header', state: 'Cancel' });
    const quit = buildState({ section: 'Header', state: 'Quit, live' });

    expect(cancel.dataset.view).toBe('invite');
    expect(cancel.querySelector('#cancel-invite').hidden).toBe(false);
    expect(cancel.querySelector('#leave-game').hidden).toBe(true);
    expect(quit.dataset.view).toBe('game');
    expect(quit.querySelector('#leave-game').hidden).toBe(false);
    expect(quit.querySelector('#cancel-invite').hidden).toBe(true);
  });

  it('fills the presence pill, a warning while the opponent is away', () => {
    const live = buildState({ section: 'Header', state: 'Quit, live' });
    const away = buildState({ section: 'Header', state: 'Quit, opponent away' });

    expect(readText(live, '#connection-pill .connection-text')).toBe('En direct');
    expect(live.querySelector('#connection-pill').classList.contains('is-warning')).toBe(false);
    expect(readText(away, '#connection-pill .connection-text')).toBe('Karim hors ligne');
    expect(away.querySelector('#connection-pill').classList.contains('is-warning')).toBe(true);
  });
});

describe('the buttons', () => {
  it('shows « Rejoindre » enabled as the primary button, and before the code is whole as the disabled one', () => {
    const primary = buildState({ section: 'Buttons', state: 'Primary' });
    const disabled = buildState({ section: 'Buttons', state: 'Disabled' });

    expect([primary.textContent, primary.getAttribute('aria-disabled')]).toEqual(['Rejoindre', 'false']);
    expect([disabled.textContent, disabled.getAttribute('aria-disabled')]).toEqual(['Rejoindre', 'true']);
  });

  it('shows the other kinds as their pages hold them, the icon button no longer hidden', () => {
    const states = ['Secondary', 'Ghost', 'Icon', 'Danger'].map((state) => buildState({ section: 'Buttons', state }));

    expect(states.map((elem) => elem.className)).toEqual([
      'button button-secondary',
      'button button-ghost header-button',
      'button button-secondary icon-button',
      'button button-danger dialog-button',
    ]);
    expect(states[2].hasAttribute('hidden')).toBe(false);
    expect(states[2].getAttribute('aria-label')).toBe('Partager');
  });
});

describe('the player cards', () => {
  /**
   * @param {string} state - The name of a state.
   * @returns {HTMLElement} Its card.
   */
  const buildCard = (state) => buildState({ section: 'Player card', state })
    .querySelector(SELECTORS.playerCard);

  /**
   * @param {HTMLElement} cardElem - A card.
   * @returns {string[]} The classes of its state.
   */
  const readStateClasses = (cardElem) => Object.values(PLAYER_CARD_CLASS_NAMES)
    .filter((className) => cardElem.classList.contains(className));

  it('shows the cards of a local game: waiting, to play and winner', () => {
    const waiting = buildCard('Waiting');
    const toPlay = buildCard('To play');
    const winner = buildCard('Winner');

    expect([readText(waiting, SELECTORS.playerName), readText(waiting, SELECTORS.playerTokens)])
      .toEqual(['Jaune', '18 jetons']);
    expect(readStateClasses(waiting)).toEqual([]);
    expect(readStateClasses(toPlay)).toEqual([PLAYER_CARD_CLASS_NAMES.turn]);
    expect(readText(winner, SELECTORS.playerTokens)).toBe('17 jetons');
    expect(readStateClasses(winner)).toEqual([PLAYER_CARD_CLASS_NAMES.winner]);
  });

  it('shows the cards of a game against the computer: you, then the computer with its badge', () => {
    const you = buildCard('You');
    const computer = buildCard('Computer');

    expect(readText(you, SELECTORS.playerTokens)).toBe('Toi · 18 jetons');
    expect(readText(computer, SELECTORS.playerName)).toBe('Ordinateur');
    expect(readStateClasses(computer)).toEqual([PLAYER_CARD_CLASS_NAMES.computer]);
    expect(computer.querySelector('.computer-badge')).not.toBeNull();
  });

  it('shows the card of the online opponent, online then away', () => {
    const online = buildCard('Online');
    const offline = buildCard('Offline');

    expect([readText(online, SELECTORS.playerName), readText(online, SELECTORS.playerPresence)])
      .toEqual(['Karim', 'En ligne']);
    expect(readStateClasses(online)).toEqual([PLAYER_CARD_CLASS_NAMES.opponent]);
    expect(readText(offline, SELECTORS.playerPresence)).toBe('Hors ligne');
    expect(readStateClasses(offline))
      .toEqual([PLAYER_CARD_CLASS_NAMES.offline, PLAYER_CARD_CLASS_NAMES.opponent]);
  });

  it('draws the online cards in a game that goes on, the only one with the away look (M16)', () => {
    ['Online', 'Offline'].forEach((state) => {
      const boxElem = buildState({ section: 'Player card', state });
      expect(boxElem.getAttribute(GAME_STATE_ATTRIBUTE)).toBe(GAME_STATES.playing);
    });
  });
});

describe('the board, the banners and the dialog', () => {
  it('draws the boards of the rules: aimed, won and full', () => {
    const aimed = buildState({ section: 'Board', state: 'Aimed' });
    const won = buildState({ section: 'Board', state: 'Won' });
    const full = buildState({ section: 'Board', state: 'Full' });

    expect(aimed.querySelectorAll(`.${AIM_CLASS_NAMES.landingCell}`)).toHaveLength(1);
    expect(won.querySelectorAll(`.${WINNING_CELL_CLASS_NAME}`)).toHaveLength(4);
    expect(full.querySelectorAll('.cell')).toHaveLength(42);
    expect(full.querySelectorAll('.cell.red-token, .cell.yellow-token')).toHaveLength(42);
  });

  it('draws a banner of each tone, with the button that the game gives its message', () => {
    const banners = ['Warning', 'Danger', 'Info'].map((state) => buildState({ section: 'Banner', state }));

    expect(banners.map((elem) => elem.className)).toEqual(
      ['warning', 'danger', 'info'].map((tone) => `${BANNER_CLASS_NAMES.banner} ${BANNER_CLASS_NAMES.tonePrefix}${tone}`),
    );
    expect(banners.map((elem) => elem.querySelector('button')?.textContent ?? null))
      .toEqual([null, 'Réessayer', 'Nouvelle partie']);
  });

  it('opens the confirmation of the quit, with its text, and never takes the focus', () => {
    const dialog = buildState({ section: 'Dialog', state: 'Quit confirmation' });

    expect(dialog.hasAttribute('open')).toBe(true);
    expect(readText(dialog, '#quit-dialog-text')).toContain('Karim');
    expect(dialog.querySelectorAll('[autofocus]')).toHaveLength(0);
  });
});

describe('the choices and the inputs', () => {
  it('checks the default level and « Moi », and nothing else', () => {
    const levels = buildState({ section: 'Level cards', state: 'One checked' });
    const first = buildState({ section: 'Segmented control', state: 'One checked' });

    expect([...levels.querySelectorAll('input:checked')].map(({ value }) => value)).toEqual(['medium']);
    expect([...first.querySelectorAll('input:checked')].map(({ value }) => value)).toEqual(['me']);
  });

  it('shows the nickname field with its label, empty then filled', () => {
    const empty = buildState({ section: 'Input', state: 'Empty' });
    const filled = buildState({ section: 'Input', state: 'Filled' });

    expect(readText(empty, 'label')).toBe('Ton pseudo (facultatif)');
    expect(readText(empty, '.field-note'))
      .toBe('Pas de compte. Si tu mets un pseudo, ton adversaire le verra.');
    expect(empty.querySelector('input').value).toBe('');
    expect(filled.querySelector('input').value).toBe('Issoufi');
  });

  it('shows the code tiles empty, typed in part, then whole', () => {
    const codes = ['Empty', 'Typing', 'Complete'].map((state) => {
      const entryElem = buildState({ section: 'Code tiles', state });
      return [...entryElem.querySelectorAll('.code-tile')].map((tileElem) => tileElem.textContent).join('');
    });

    expect(codes).toEqual(['', 'K7M', 'K7M2QX']);
  });
});

describe('takePart', () => {
  const SOURCE = new DOMParser().parseFromString(
    '<section id="part" hidden autofocus><button autofocus>Rester</button><p>Texte</p></section>',
    'text/html',
  );

  it('copies a part of a page, shown, and without anything that takes the focus', () => {
    const partElem = takePart({ source: SOURCE, selector: '#part' });

    expect(partElem.ownerDocument).toBe(document);
    expect(partElem.hasAttribute('hidden')).toBe(false);
    expect(partElem.hasAttribute('autofocus')).toBe(false);
    expect(partElem.querySelector('button').hasAttribute('autofocus')).toBe(false);
    expect(SOURCE.querySelector('#part').hasAttribute('hidden')).toBe(true);
  });

  it.each([
    ['no page', undefined, '#part'],
    ['a page without the part', SOURCE, '#other'],
  ])('takes nothing from %s', (description, source, selector) => {
    expect(takePart({ source, selector })).toBeNull();
  });
});
