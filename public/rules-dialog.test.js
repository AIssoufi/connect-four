// @vitest-environment jsdom
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import { RULES_STEPS, RULES_TEXTS } from './constants.js';

/** The page: two controls that open the rules, and another button. */
const PAGE_HTML = `
  <button id="header-rules" type="button" data-open-rules>Règles</button>
  <button id="home-rules" type="button" data-open-rules>Première fois ? Voir comment jouer</button>
  <button id="other" type="button">Autre</button>
`;

/**
 * Gives the dialogs of jsdom, which has neither, the `showModal` and `close` of a browser: the
 * dialog opens, and closing it fires its `close` event.
 */
const emulateModalDialogs = () => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value() {
      this.setAttribute('open', '');
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value() {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    },
  });
};

/** Takes back the `showModal` and `close` of `emulateModalDialogs`. */
const forgetModalDialogs = () => {
  delete HTMLDialogElement.prototype.showModal;
  delete HTMLDialogElement.prototype.close;
};

/**
 * Puts the page in the document, then loads `rules-dialog.js` as a new module and starts it.
 * @param {object} [params]
 * @param {string} [params.html] - The page, `PAGE_HTML` by default.
 */
const loadRules = async ({ html = PAGE_HTML } = {}) => {
  document.body.innerHTML = html;
  vi.resetModules();
  const { startRules } = await import('./rules-dialog.js');
  startRules();
};

/** @returns {HTMLDialogElement|null} The rules dialog. */
const getDialog = () => document.querySelector('.rules-dialog');

/** @returns {boolean} Whether the rules dialog is open. */
const isOpen = () => getDialog()?.hasAttribute('open') ?? false;

/**
 * Opens the rules with one of their controls, which takes the focus as a click gives it.
 * @param {string} [id] - The id of the control, `header-rules` by default.
 */
const openWith = (id = 'header-rules') => {
  const controlElem = document.getElementById(id);
  controlElem.focus();
  controlElem.click();
};

/**
 * @param {string} action - The text of a button of the dialog, or its label.
 * @returns {HTMLButtonElement} The button.
 */
const getButton = (action) => [...getDialog().querySelectorAll('button')].find(
  (buttonElem) => buttonElem.textContent === action || buttonElem.getAttribute('aria-label') === action,
);

/** @returns {number} The index of the step that a narrow screen shows. */
const getCurrentStep = () => [...getDialog().querySelectorAll('.rules-step')]
  .findIndex((stepElem) => stepElem.classList.contains('is-current'));

/** @returns {number} The index of the dot of the step shown. */
const getCurrentDot = () => [...getDialog().querySelectorAll('.rules-dot')]
  .findIndex((dotElem) => dotElem.classList.contains('is-current'));

/** @returns {string} What the live region of the dialog says. */
const getStatus = () => getDialog().querySelector('[role="status"]').textContent;

/** @returns {HTMLButtonElement} « Suivant », or « C’est parti » on the last step. */
const getNextButton = () => getDialog().querySelector('[data-rules-action="next"]');

describe('the rules dialog, in a browser with modal dialogs', () => {
  beforeEach(() => {
    emulateModalDialogs();
  });

  afterEach(() => {
    forgetModalDialogs();
  });

  it('is not built before a control opens it', async () => {
    await loadRules();

    expect(getDialog()).toBeNull();
  });

  it('opens at its first step, named by its title and described by the goal', async () => {
    await loadRules();

    openWith();

    expect(isOpen()).toBe(true);
    expect(getCurrentStep()).toBe(0);
    expect(getCurrentDot()).toBe(0);
    const titleId = getDialog().getAttribute('aria-labelledby');
    const goalId = getDialog().getAttribute('aria-describedby');
    expect(document.getElementById(titleId).textContent).toBe(RULES_TEXTS.title);
    expect(document.getElementById(goalId).textContent).toBe(RULES_TEXTS.goal);
  });

  it('holds the three steps, numbered, with their titles and texts', async () => {
    await loadRules();

    openWith();

    const stepElems = [...getDialog().querySelectorAll('.rules-step')];
    expect(stepElems.map((stepElem) => stepElem.querySelector('h3').textContent))
      .toEqual(RULES_STEPS.map((step) => step.title));
    expect(stepElems.map((stepElem) => stepElem.querySelector('.rules-counter').textContent))
      .toEqual(['Étape 1 sur 3', 'Étape 2 sur 3', 'Étape 3 sur 3']);
    expect(stepElems.map((stepElem) => stepElem.querySelector('.rules-number').textContent))
      .toEqual(['1', '2', '3']);
    expect(stepElems[1].querySelector('.rules-step-text').textContent).toBe(RULES_STEPS[1].text);
    expect(stepElems.map((stepElem) => stepElem.querySelectorAll('.board-picture').length))
      .toEqual([1, 1, 1]);
  });

  it('gives the first step a text for a touch screen beside the one for a mouse', async () => {
    await loadRules();

    openWith();

    const textElem = getDialog().querySelector('.rules-step .rules-step-text');
    expect(textElem.querySelector('.rules-text-wide').textContent).toBe(RULES_STEPS[0].text);
    expect(textElem.querySelector('.rules-text-touch').textContent).toBe(RULES_STEPS[0].touchText);
  });

  it('shows the keys of the game, as the hint under the board writes them', async () => {
    await loadRules();

    openWith();

    const keysElem = getDialog().querySelector('.rules-keys');
    expect([...keysElem.querySelectorAll('kbd')].map((kbdElem) => kbdElem.textContent))
      .toEqual(['←', '→', 'Entrée']);
    expect(keysElem.textContent).toBe('←→choisir une colonne ·Entréejouer');
    expect(keysElem.textContent).not.toContain('Au clavier');
  });

  it('labels « Fermer », whose cross is hidden from screen readers', async () => {
    await loadRules();

    openWith();

    const closeElem = getButton(RULES_TEXTS.close);
    expect(closeElem.querySelector('svg').getAttribute('aria-hidden')).toBe('true');
    expect(closeElem.querySelectorAll('svg path')).toHaveLength(2);
  });

  it('moves to the next step with « Suivant », and says which one', async () => {
    await loadRules();
    openWith();

    getNextButton().click();

    expect(getCurrentStep()).toBe(1);
    expect(getCurrentDot()).toBe(1);
    expect(getStatus()).toBe(`Étape 2 sur 3\u00a0: ${RULES_STEPS[1].title}`);
    expect(getNextButton().textContent).toBe(RULES_TEXTS.next);
    expect(isOpen()).toBe(true);
  });

  it('turns « Suivant » into « C’est parti » on the last step, which closes the dialog', async () => {
    await loadRules();
    openWith();
    getNextButton().click();

    getNextButton().click();

    expect(getCurrentStep()).toBe(2);
    expect(getNextButton().textContent).toBe(RULES_TEXTS.start);
    getNextButton().click();
    expect(isOpen()).toBe(false);
  });

  it.each([
    ['« Fermer »', RULES_TEXTS.close],
    ['« Passer »', RULES_TEXTS.skip],
    ['« C’est parti »', RULES_TEXTS.start],
  ])('closes with %s, and gives the focus back to the control that opened it', async (_case, action) => {
    await loadRules();
    openWith('home-rules');
    getButton(action).focus();

    getButton(action).click();

    expect(isOpen()).toBe(false);
    expect(document.activeElement.id).toBe('home-rules');
  });

  it('closes on a click on its backdrop, which the dialog itself receives', async () => {
    await loadRules();
    openWith();

    getDialog().click();

    expect(isOpen()).toBe(false);
    expect(document.activeElement.id).toBe('header-rules');
  });

  it.each([
    ['its panel', '.rules-panel'],
    ['the text of a step', '.rules-step-text'],
    ['a board', '.board-picture .cell'],
    ['a dot', '.rules-dot'],
  ])('stays open on a click on %s', async (_case, selector) => {
    await loadRules();
    openWith();

    getDialog().querySelector(selector).click();

    expect(isOpen()).toBe(true);
    expect(getCurrentStep()).toBe(0);
  });

  it('gives the focus back once the browser closes it on Escape', async () => {
    await loadRules();
    openWith('home-rules');
    getButton(RULES_TEXTS.close).focus();

    getDialog().close();

    expect(document.activeElement.id).toBe('home-rules');
  });

  it('opens again at its first step, with no step said, and is built once', async () => {
    await loadRules();
    openWith();
    getNextButton().click();
    getButton(RULES_TEXTS.skip).click();

    openWith('home-rules');

    expect(document.querySelectorAll('.rules-dialog')).toHaveLength(1);
    expect(getCurrentStep()).toBe(0);
    expect(getNextButton().textContent).toBe(RULES_TEXTS.next);
    expect(getStatus()).toBe('');
  });

  it('keeps its step and its opener when a control is clicked again while it is open', async () => {
    await loadRules();
    openWith('header-rules');
    getNextButton().click();

    document.getElementById('home-rules').click();
    getButton(RULES_TEXTS.close).click();

    expect(document.activeElement.id).toBe('header-rules');
  });

  it('leaves the other controls of the page alone', async () => {
    await loadRules();

    document.getElementById('other').click();

    expect(getDialog()).toBeNull();
  });
});

describe('the rules dialog, in a browser without modal dialogs', () => {
  it('opens and closes by its open attribute, and gives the focus back', async () => {
    await loadRules();
    openWith('home-rules');

    expect(isOpen()).toBe(true);
    getButton(RULES_TEXTS.close).click();

    expect(isOpen()).toBe(false);
    expect(document.activeElement.id).toBe('home-rules');
  });
});

describe('a page without a control of the rules', () => {
  it('starts without a dialog', async () => {
    await expect(loadRules({ html: '<p>Vide</p>' })).resolves.toBeUndefined();

    expect(getDialog()).toBeNull();
  });
});
