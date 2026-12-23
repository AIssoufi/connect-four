// @vitest-environment jsdom
import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import { COMPUTER_STORAGE_KEYS } from './computer-constants.js';
import showPage from './test-utils/show-page.js';

/** The page: the controls that open the setup, a link among them, and another button. */
const PAGE_HTML = `
  <button id="change-level" type="button" data-open-computer-setup>Changer de niveau</button>
  <button id="other-opener" type="button" data-open-computer-setup>Contre l’ordinateur</button>
  <a id="mode-link" href="/computer" data-open-computer-setup>Contre l’ordinateur</a>
  <button id="other" type="button">Autre</button>
`;

/** The address that « Lancer la partie » opened, in the fake navigation of the tests. */
const openUrl = vi.fn();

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

/** Puts the page in the document, then loads `computer-setup.js` as a new module and starts it. */
const loadSetup = async () => {
  document.body.innerHTML = PAGE_HTML;
  vi.resetModules();
  const { startComputerSetup } = await import('./computer-setup.js');
  startComputerSetup({ openUrl });
};

/** @returns {HTMLDialogElement|null} The setup dialog. */
const getDialog = () => document.querySelector('.setup-dialog');

/** @returns {boolean} Whether the setup dialog is open. */
const isOpen = () => getDialog()?.hasAttribute('open') ?? false;

/**
 * Opens the setup with one of its controls, which takes the focus as a click gives it.
 * @param {string} [id] - The id of the control, `change-level` by default.
 */
const openWith = (id = 'change-level') => {
  const controlElem = document.getElementById(id);
  controlElem.focus();
  controlElem.click();
};

/**
 * @param {string} name - The group of radio buttons, `level` or `first`.
 * @returns {string|undefined} The value of its checked radio button.
 */
const getChecked = (name) => getDialog().querySelector(`input[name="${name}"]:checked`)?.value;

/**
 * Checks a radio button as a click does, which fires the `change` event.
 * @param {object} params
 * @param {string} params.name - Its group, `level` or `first`.
 * @param {string} params.value - Its value.
 */
const check = ({ name, value }) => {
  getDialog().querySelector(`input[name="${name}"][value="${value}"]`).click();
};

/** @returns {string} The line under « Qui commence ? ». */
const getNote = () => getDialog().querySelector('#setup-note').textContent;

beforeEach(async () => {
  localStorage.clear();
  openUrl.mockReset();
  emulateModalDialogs();
  await loadSetup();
});

afterEach(() => {
  forgetModalDialogs();
  document.body.innerHTML = '';
});

describe('the setup dialog', () => {
  it('opens from each control of the page, named by its title and described by its line', () => {
    openWith('other-opener');

    expect(isOpen()).toBe(true);
    const dialogElem = getDialog();
    expect(document.getElementById(dialogElem.getAttribute('aria-labelledby')).textContent)
      .toBe('Contre l’ordinateur');
    expect(document.getElementById(dialogElem.getAttribute('aria-describedby')).textContent)
      .toBe('Choisis un niveau, puis qui commence.');
  });

  it('builds the dialog once', () => {
    openWith();
    getDialog().querySelector('[data-setup-action="close"]').click();
    openWith();

    expect(document.querySelectorAll('.setup-dialog')).toHaveLength(1);
  });

  it('shows three level cards, each radio button named by its level and described by its line', () => {
    openWith();
    const inputElems = [...getDialog().querySelectorAll('input[name="level"]')];

    expect(inputElems.map((inputElem) => inputElem.value)).toEqual(['easy', 'medium', 'hard']);
    expect(inputElems.map((inputElem) => [
      document.getElementById(inputElem.getAttribute('aria-labelledby')).textContent,
      document.getElementById(inputElem.getAttribute('aria-describedby')).textContent,
    ])).toEqual([
      ['Facile', 'Il voit un coup à l’avance. Idéal pour découvrir.'],
      ['Moyen', 'Il bloque tes menaces et prépare les siennes.'],
      ['Difficile', 'Il calcule loin devant. Bonne chance.'],
    ]);
    expect([...getDialog().querySelectorAll('.level-card')].map(
      (cardElem) => cardElem.querySelectorAll('.level-bar.is-lit').length,
    )).toEqual([1, 2, 3]);
  });

  it('groups the choices under their legends', () => {
    openWith();

    expect([...getDialog().querySelectorAll('fieldset > legend')].map((elem) => elem.textContent))
      .toEqual(['Niveau', 'Qui commence\u00a0?']);
    expect([...getDialog().querySelectorAll('.segment')].map((elem) => elem.textContent))
      .toEqual(['Moi', 'L’ordinateur', 'Au hasard']);
  });

  it('checks « Moyen » and « Moi » on a first visit', () => {
    openWith();

    expect(getChecked('level')).toBe('medium');
    expect(getChecked('first')).toBe('me');
    expect(getNote()).toBe('Qui commence joue les rouges. Tu joueras les rouges.');
  });

  it('checks the last setup chosen', () => {
    localStorage.setItem(
      COMPUTER_STORAGE_KEYS.settings,
      JSON.stringify({ level: 'hard', first: 'random' }),
    );
    openWith();

    expect(getChecked('level')).toBe('hard');
    expect(getChecked('first')).toBe('random');
  });

  it.each([
    ['computer', 'Qui commence joue les rouges. Tu joueras les jaunes.'],
    ['random', 'Qui commence joue les rouges. Les couleurs seront tirées au sort.'],
    ['me', 'Qui commence joue les rouges. Tu joueras les rouges.'],
  ])('follows the choice %s in the line under « Qui commence ? »', (first, note) => {
    openWith();
    check({ name: 'first', value: first });

    expect(getNote()).toBe(note);
  });

  it('keeps the setup chosen and opens its game', () => {
    openWith();
    check({ name: 'level', value: 'easy' });
    check({ name: 'first', value: 'computer' });
    getDialog().querySelector('button[type="submit"]').click();

    expect(openUrl).toHaveBeenCalledWith('/computer?level=facile&first=computer');
    expect(JSON.parse(localStorage.getItem(COMPUTER_STORAGE_KEYS.settings)))
      .toEqual({ level: 'easy', first: 'computer' });
  });

  it.each([
    ['« Annuler »', () => getDialog().querySelector('.setup-actions [data-setup-action="close"]')],
    ['« Fermer »', () => getDialog().querySelector('.setup-close')],
    ['the backdrop', () => getDialog()],
  ])('closes with %s, keeps nothing, and gives the focus back', (name, getTarget) => {
    openWith();
    check({ name: 'level', value: 'hard' });
    getTarget().click();

    expect(isOpen()).toBe(false);
    expect(openUrl).not.toHaveBeenCalled();
    expect(localStorage.getItem(COMPUTER_STORAGE_KEYS.settings)).toBeNull();
    expect(document.activeElement.id).toBe('change-level');
  });

  it('shows the last setup again when it opens after a cancel', () => {
    openWith();
    check({ name: 'level', value: 'hard' });
    getDialog().querySelector('.setup-close').click();
    openWith();

    expect(getChecked('level')).toBe('medium');
  });

  it('checks the default setup when Back shows it open and the player erased the last one', () => {
    openWith();
    check({ name: 'level', value: 'hard' });
    check({ name: 'first', value: 'computer' });
    getDialog().querySelector('button[type="submit"]').click();
    localStorage.clear();
    showPage();

    expect(isOpen()).toBe(true);
    expect(getChecked('level')).toBe('medium');
    expect(getChecked('first')).toBe('me');
    expect(getNote()).toBe('Qui commence joue les rouges. Tu joueras les rouges.');
  });

  it('still checks the last setup when Back shows it open and nothing was erased', () => {
    openWith();
    check({ name: 'level', value: 'hard' });
    getDialog().querySelector('button[type="submit"]').click();
    showPage();

    expect(getChecked('level')).toBe('hard');
  });

  it('leaves the choice alone when the page is not shown from the cache', () => {
    openWith();
    check({ name: 'level', value: 'hard' });
    showPage({ isFromCache: false });

    expect(getChecked('level')).toBe('hard');
  });

  it('leaves the choice alone when Back shows it open and the browser blocks the storage', () => {
    openWith();
    check({ name: 'level', value: 'hard' });
    const getStorage = vi.spyOn(window, 'localStorage', 'get')
      .mockImplementation(() => { throw new Error('blocked'); });
    showPage();
    getStorage.mockRestore();

    expect(getChecked('level')).toBe('hard');
  });

  it('does nothing when Back shows the page before the setup ever opened, or closed', () => {
    showPage();

    expect(getDialog()).toBeNull();

    openWith();
    getDialog().querySelector('.setup-close').click();
    showPage();

    expect(isOpen()).toBe(false);
  });

  it('opens without showModal, as an older browser does, and closes', () => {
    forgetModalDialogs();
    openWith();

    expect(isOpen()).toBe(true);
    getDialog().querySelector('.setup-close').click();
    expect(isOpen()).toBe(false);
    expect(document.activeElement.id).toBe('change-level');
  });

  it.each([
    ['a plain click', {}, false],
    ['Ctrl', { ctrlKey: true }, true],
    ['Cmd', { metaKey: true }, true],
    ['Shift', { shiftKey: true }, true],
    ['Alt', { altKey: true }, true],
    ['the middle button', { button: 1 }, true],
  ])('opens from a link with %s, or lets the browser follow it elsewhere', (name, init, isFollowed) => {
    let wasFollowed = null;
    const recordClick = (event) => {
      wasFollowed = !event.defaultPrevented;
      // jsdom cannot navigate: nothing follows the link once the setup had its say.
      event.preventDefault();
    };
    document.addEventListener('click', recordClick);
    document.getElementById('mode-link').dispatchEvent(new MouseEvent('click', {
      bubbles: true, cancelable: true, ...init,
    }));
    document.removeEventListener('click', recordClick);

    expect(wasFollowed).toBe(isFollowed);
    expect(isOpen()).toBe(!isFollowed);
  });

  it('does nothing on a click inside the form', () => {
    openWith();
    getDialog().querySelector('.setup-title').click();

    expect(isOpen()).toBe(true);
  });
});

describe('the parts of the setup that the page of the components shows', () => {
  it('builds the three level cards, from the easiest, none checked', async () => {
    const { buildLevelCards } = await import('./computer-setup.js');

    const levelsElem = buildLevelCards();

    expect(levelsElem.className).toBe('level-cards');
    expect([...levelsElem.querySelectorAll('input')].map(({ value }) => value))
      .toEqual(['easy', 'medium', 'hard']);
    expect(levelsElem.querySelectorAll('input:checked')).toHaveLength(0);
  });

  it('builds the segments of « Qui commence ? », none checked', async () => {
    const { buildSegmentedControl } = await import('./computer-setup.js');

    const segmentsElem = buildSegmentedControl();

    expect(segmentsElem.className).toBe('segmented-control');
    expect([...segmentsElem.querySelectorAll('label')].map(({ textContent }) => textContent))
      .toEqual(['Moi', 'L’ordinateur', 'Au hasard']);
    expect(segmentsElem.querySelectorAll('input:checked')).toHaveLength(0);
  });

  it('builds new parts each time, which the dialog does not share', async () => {
    const { buildLevelCards } = await import('./computer-setup.js');

    expect(buildLevelCards()).not.toBe(buildLevelCards());
  });
});
