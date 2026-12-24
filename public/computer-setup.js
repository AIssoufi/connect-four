import {
  COMPUTER_LEVELS, COMPUTER_SELECTORS, FIRST_NOTE_TEXTS, FIRST_PLAYER_TEXTS, FIRST_PLAYERS,
  LEVEL_BARS, LEVEL_TEXTS, SETUP_ACTIONS, SETUP_CLASS_NAMES, SETUP_FIELDS, SETUP_ICON_PATHS,
  SETUP_IDS, SETUP_TEXTS,
} from './computer-constants.js';
import {
  getComputerUrl, isFirstPlayer, isLevel, readStoredSettings, resolveSettings, storeSettings,
} from './computer-settings.js';
import { CLOSE_ICON_PATHS } from './constants.js';
import { createElem, createIcon } from './dom.js';
import { watchKeptValue } from './erasing-watch.js';
import { goTo } from './navigation.js';

/** The selector of the buttons of the dialog, by their action. */
const ACTION_SELECTOR = '[data-setup-action]';

/** The width of the lines of the icons of the dialog: the cross, the check and the arrow. */
const ICON_STROKE_WIDTHS = { close: 2.2, check: 3.2, arrow: 2.4 };

/** The setup dialog, built the first time that it opens. */
let dialogElem = null;

/** The control that opened the dialog, which gets the focus back once it closes. */
let openerElem = null;

/** Opens the address of a game; tests replace it. */
let navigate = goTo;

/** Runs when « Lancer la partie » starts a game, before its page opens; the page may set it. */
let onGameStart = () => {};

/**
 * Builds the top of the dialog: a handle on a phone, the icon of the computer, the title, its
 * line, and « Fermer ».
 * @returns {HTMLElement[]} The handle and the header.
 */
const buildHeader = () => {
  const handleElem = createElem({ tagName: 'span', className: SETUP_CLASS_NAMES.handle });
  handleElem.setAttribute('aria-hidden', 'true');

  const iconElem = createElem({ tagName: 'span', className: SETUP_CLASS_NAMES.icon });
  iconElem.setAttribute('aria-hidden', 'true');
  iconElem.append(createIcon({ className: SETUP_CLASS_NAMES.icons, paths: SETUP_ICON_PATHS.chip }));

  const titleElem = createElem({
    tagName: 'h2', className: SETUP_CLASS_NAMES.title, text: SETUP_TEXTS.title,
  });
  titleElem.id = SETUP_IDS.title;
  const leadElem = createElem({
    tagName: 'p', className: SETUP_CLASS_NAMES.lead, text: SETUP_TEXTS.lead,
  });
  leadElem.id = SETUP_IDS.lead;
  const headingElem = createElem({ tagName: 'div', className: SETUP_CLASS_NAMES.heading });
  headingElem.append(titleElem, leadElem);

  const closeElem = createElem({ tagName: 'button', className: SETUP_CLASS_NAMES.close });
  closeElem.type = 'button';
  closeElem.dataset.setupAction = SETUP_ACTIONS.close;
  closeElem.setAttribute('aria-label', SETUP_TEXTS.close);
  closeElem.append(createIcon({
    className: SETUP_CLASS_NAMES.icons,
    paths: CLOSE_ICON_PATHS,
    strokeWidth: ICON_STROKE_WIDTHS.close,
  }));

  const headerElem = createElem({ tagName: 'div', className: SETUP_CLASS_NAMES.header });
  headerElem.append(iconElem, headingElem, closeElem);
  return [handleElem, headerElem];
};

/**
 * Creates a radio button of the dialog, which its card or its segment draws.
 * @param {object} params
 * @param {string} params.className - Its class names.
 * @param {string} params.name - Its group, from `SETUP_FIELDS`.
 * @param {string} params.value - Its value.
 * @returns {HTMLInputElement} The radio button.
 */
const createRadio = ({ className, name, value }) => {
  const inputElem = createElem({ tagName: 'input', className });
  inputElem.type = 'radio';
  inputElem.name = name;
  inputElem.value = value;
  return inputElem;
};

/**
 * Creates a group of radio buttons with its legend.
 * @param {object} params
 * @param {string} params.legend - The legend.
 * @param {HTMLElement[]} params.children - What follows the legend.
 * @returns {HTMLFieldSetElement} The group.
 */
const createFieldset = ({ legend, children }) => {
  const fieldsetElem = createElem({ tagName: 'fieldset', className: SETUP_CLASS_NAMES.fieldset });
  fieldsetElem.append(
    createElem({ tagName: 'legend', className: SETUP_CLASS_NAMES.legend, text: legend }),
    ...children,
  );
  return fieldsetElem;
};

/**
 * Builds the card of a level: its radio button, named by the level and described by its line,
 * the check of the checked card, its strength in bars, its name and its line.
 * @param {string} level - The id of the level.
 * @returns {HTMLLabelElement} The card.
 */
const buildLevelCard = (level) => {
  const nameId = `level-${level}-name`;
  const textId = `level-${level}-text`;
  const inputElem = createRadio({
    className: SETUP_CLASS_NAMES.levelInput, name: SETUP_FIELDS.level, value: level,
  });
  inputElem.setAttribute('aria-labelledby', nameId);
  inputElem.setAttribute('aria-describedby', textId);

  const checkElem = createElem({ tagName: 'span', className: SETUP_CLASS_NAMES.levelCheck });
  checkElem.setAttribute('aria-hidden', 'true');
  checkElem.append(createIcon({
    className: SETUP_CLASS_NAMES.icons,
    paths: SETUP_ICON_PATHS.check,
    strokeWidth: ICON_STROKE_WIDTHS.check,
  }));

  const barsElem = createElem({ tagName: 'span', className: SETUP_CLASS_NAMES.levelBars });
  barsElem.setAttribute('aria-hidden', 'true');
  barsElem.append(...Array.from({ length: LEVEL_BARS.count }, (bar, index) => {
    const isLit = index < LEVEL_BARS.lit[level];
    const className = isLit
      ? `${SETUP_CLASS_NAMES.levelBar} ${SETUP_CLASS_NAMES.litBar}`
      : SETUP_CLASS_NAMES.levelBar;
    return createElem({ tagName: 'span', className });
  }));

  const nameElem = createElem({
    tagName: 'span', className: SETUP_CLASS_NAMES.levelName, text: LEVEL_TEXTS[level].name,
  });
  nameElem.id = nameId;
  const textElem = createElem({
    tagName: 'span', className: SETUP_CLASS_NAMES.levelText, text: LEVEL_TEXTS[level].text,
  });
  textElem.id = textId;

  const cardElem = createElem({ tagName: 'label', className: SETUP_CLASS_NAMES.levelCard });
  cardElem.append(inputElem, checkElem, barsElem, nameElem, textElem);
  return cardElem;
};

/**
 * Builds a segment of « Qui commence ? »: its radio button and its name, with the red token of
 * the one who starts when it names a side.
 * @param {string} first - Who starts, from `FIRST_PLAYERS`.
 * @returns {HTMLLabelElement} The segment.
 */
const buildSegment = (first) => {
  const labelElem = createElem({ tagName: 'span', className: SETUP_CLASS_NAMES.segmentLabel });
  if (first !== FIRST_PLAYERS.random) {
    const tokenElem = createElem({ tagName: 'span', className: SETUP_CLASS_NAMES.segmentToken });
    tokenElem.setAttribute('aria-hidden', 'true');
    labelElem.append(tokenElem);
  }
  labelElem.append(FIRST_PLAYER_TEXTS[first]);

  const segmentElem = createElem({ tagName: 'label', className: SETUP_CLASS_NAMES.segment });
  segmentElem.append(
    createRadio({
      className: SETUP_CLASS_NAMES.segmentInput, name: SETUP_FIELDS.first, value: first,
    }),
    labelElem,
  );
  return segmentElem;
};

/**
 * Writes the line under « Qui commence ? », which follows the choice.
 * @param {string} first - Who starts, from `FIRST_PLAYERS`.
 * @returns {string} The rule, then the color of the player, such as « … Tu joueras les rouges. »
 */
export const getFirstNote = (first) => (isFirstPlayer(first)
  ? `${FIRST_NOTE_TEXTS.rule} ${FIRST_NOTE_TEXTS[first]}`
  : FIRST_NOTE_TEXTS.rule);

/** @returns {HTMLDivElement} « Annuler », and « Lancer la partie », which sends the form. */
const buildActions = () => {
  const cancelElem = createElem({
    tagName: 'button', className: SETUP_CLASS_NAMES.cancel, text: SETUP_TEXTS.cancel,
  });
  cancelElem.type = 'button';
  cancelElem.dataset.setupAction = SETUP_ACTIONS.close;

  const startElem = createElem({
    tagName: 'button', className: SETUP_CLASS_NAMES.start, text: SETUP_TEXTS.start,
  });
  startElem.type = 'submit';
  startElem.append(createIcon({
    className: SETUP_CLASS_NAMES.icons,
    paths: SETUP_ICON_PATHS.arrow,
    strokeWidth: ICON_STROKE_WIDTHS.arrow,
  }));

  const actionsElem = createElem({ tagName: 'div', className: SETUP_CLASS_NAMES.actions });
  actionsElem.append(cancelElem, startElem);
  return actionsElem;
};

/**
 * Builds the level cards, none checked: one card per level, from the easiest. The page of the
 * components shows them too.
 * @returns {HTMLDivElement} The cards.
 */
export const buildLevelCards = () => {
  const levelsElem = createElem({ tagName: 'div', className: SETUP_CLASS_NAMES.levels });
  levelsElem.append(...Object.keys(COMPUTER_LEVELS).map(buildLevelCard));
  return levelsElem;
};

/**
 * Builds the segmented control of « Qui commence ? », none checked: « Moi », « L’ordinateur »
 * and « Au hasard ». The page of the components shows it too.
 * @returns {HTMLDivElement} The control.
 */
export const buildSegmentedControl = () => {
  const segmentsElem = createElem({ tagName: 'div', className: SETUP_CLASS_NAMES.segments });
  segmentsElem.append(...Object.values(FIRST_PLAYERS).map(buildSegment));
  return segmentsElem;
};

/**
 * Builds the setup dialog, closed: its header, the level cards, who starts and its line, and its
 * buttons, in a form.
 * @returns {HTMLDialogElement} The dialog.
 */
const buildDialog = () => {
  const levelsElem = buildLevelCards();
  const segmentsElem = buildSegmentedControl();
  const noteElem = createElem({ tagName: 'p', className: SETUP_CLASS_NAMES.firstNote });
  noteElem.id = SETUP_IDS.firstNote;
  noteElem.setAttribute('aria-live', 'polite');

  const formElem = createElem({ tagName: 'form', className: SETUP_CLASS_NAMES.form });
  formElem.append(
    ...buildHeader(),
    createFieldset({ legend: SETUP_TEXTS.levelLegend, children: [levelsElem] }),
    createFieldset({ legend: SETUP_TEXTS.firstLegend, children: [segmentsElem, noteElem] }),
    buildActions(),
  );

  const newDialogElem = createElem({ tagName: 'dialog', className: SETUP_CLASS_NAMES.dialog });
  newDialogElem.setAttribute('aria-labelledby', SETUP_IDS.title);
  newDialogElem.setAttribute('aria-describedby', SETUP_IDS.lead);
  newDialogElem.append(formElem);
  return newDialogElem;
};

/**
 * Reads the choice of the form.
 * @returns {{ level: string|null, first: string|null }} The checked level and who starts, each
 *   `null` when no known value is checked.
 */
const readChoice = () => {
  const formData = new FormData(dialogElem.querySelector('form'));
  const level = formData.get(SETUP_FIELDS.level);
  const first = formData.get(SETUP_FIELDS.first);
  return { level: isLevel(level) ? level : null, first: isFirstPlayer(first) ? first : null };
};

/** Writes the line under « Qui commence ? » for the checked choice. */
const showFirstNote = () => {
  dialogElem.querySelector(`#${SETUP_IDS.firstNote}`).textContent = getFirstNote(readChoice().first);
};

/**
 * Checks the radio buttons of a setup.
 * @param {{ level: string, first: string }} settings - The setup.
 */
const checkSettings = (settings) => {
  Object.values(SETUP_FIELDS).forEach((field) => {
    const inputElem = dialogElem.querySelector(`input[name="${field}"][value="${settings[field]}"]`);
    if (inputElem) inputElem.checked = true;
  });
};

/**
 * Checks the setup that the browser keeps now in the dialog that Back shows again open, in place
 * of the one that it kept when the page went away. Another choice, not sent yet, stays.
 * @param {object} change
 * @param {{ level: string|null, first: string|null }} change.previousValue - The setup kept when
 *   the page went away.
 */
const replaceShownSettings = ({ previousValue }) => {
  if (!dialogElem) return;

  const choice = readChoice();
  const isPreviousShown = Object.values(SETUP_FIELDS)
    .every((field) => choice[field] === previousValue[field]);
  if (!isPreviousShown) return;

  checkSettings(resolveSettings({ search: '' }));
  showFirstNote();
};

/** Closes the dialog, as a modal one where the browser can; its `close` event follows. */
const closeSetup = () => {
  if (!dialogElem?.hasAttribute('open')) return;

  if (typeof dialogElem.close === 'function') {
    dialogElem.close();
    return;
  }
  dialogElem.removeAttribute('open');
  dialogElem.dispatchEvent(new Event('close'));
};

/** Gives the focus back to the control that opened the dialog, once it closes. */
const onSetupClosed = () => {
  openerElem?.focus();
  openerElem = null;
};

/**
 * Runs the button clicked in the dialog, or closes it on a click on its backdrop, which the
 * dialog itself receives since its form fills it.
 * @param {MouseEvent} event - The click.
 */
const onDialogClick = (event) => {
  const action = event.target.closest(ACTION_SELECTOR)?.dataset.setupAction;
  if (event.target === dialogElem || action === SETUP_ACTIONS.close) closeSetup();
};

/**
 * Keeps the setup chosen for the next time, tells the page that a game starts, then opens it.
 * @param {SubmitEvent} event - The submit of the form, by « Lancer la partie » or Enter.
 */
const onSetupSubmit = (event) => {
  event.preventDefault();
  const choice = readChoice();
  const lastSettings = resolveSettings({ search: '' });
  const settings = {
    level: choice.level ?? lastSettings.level,
    first: choice.first ?? lastSettings.first,
  };
  storeSettings({ settings });
  onGameStart();
  navigate(getComputerUrl(settings));
};

/**
 * Tells whether a click asks the browser to open a link elsewhere, in a new tab or window, as a
 * middle click or a click with Ctrl, Cmd, Shift or Alt does.
 * @param {MouseEvent} event - The click.
 * @returns {boolean} `true` when the browser should follow the link of the control itself.
 */
export const isOpenElsewhereClick = (event) => event.button > 0
  || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;

/**
 * Opens the setup dialog with the last setup checked, as a modal one where the browser can: it
 * keeps the focus inside, and Escape closes it. The dialog is built the first time. A link that
 * opens it, such as the mode of the home page, does not navigate, unless the click asks for
 * another tab.
 * @param {MouseEvent} event - The click on a control that opens it.
 */
const openSetup = (event) => {
  if (isOpenElsewhereClick(event)) return;

  event.preventDefault();
  if (!dialogElem) {
    dialogElem = buildDialog();
    dialogElem.addEventListener('click', onDialogClick);
    dialogElem.addEventListener('close', onSetupClosed);
    dialogElem.addEventListener('change', showFirstNote);
    dialogElem.querySelector('form').addEventListener('submit', onSetupSubmit);
    document.body.append(dialogElem);
  }
  if (dialogElem.hasAttribute('open')) return;

  openerElem = event.currentTarget;
  checkSettings(resolveSettings({ search: '' }));
  showFirstNote();
  if (typeof dialogElem.showModal === 'function') {
    dialogElem.showModal();
  } else {
    dialogElem.setAttribute('open', '');
  }
};

/**
 * Lets each control of the page that opens the setup open it: « Changer de niveau » on the page
 * of the game, and the mode of the home page.
 * @param {object} [params]
 * @param {(url: string) => void} [params.openUrl] - Opens the address of the game chosen; tests
 *   replace it.
 * @param {() => void} [params.onStart] - Runs when « Lancer la partie » starts a game, before its
 *   page opens: the home page keeps the nickname that it shows.
 */
export const startComputerSetup = ({ openUrl, onStart } = {}) => {
  if (openUrl) navigate = openUrl;
  if (onStart) onGameStart = onStart;
  document.querySelectorAll(COMPUTER_SELECTORS.setupOpener).forEach((controlElem) => {
    controlElem.addEventListener('click', openSetup);
  });
  watchKeptValue({ readValue: () => readStoredSettings(), onChange: replaceShownSettings });
};
