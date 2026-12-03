import { buildBoardPicture } from './board-picture.js';
import {
  CLOSE_ICON_PATHS, RULES_ACTIONS, RULES_CLASS_NAMES, RULES_IDS, RULES_OPENER_SELECTOR,
  RULES_STEPS, RULES_TEXTS,
} from './constants.js';
import { fillText } from './texts.js';

/** The namespace of the elements of an SVG icon. */
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

/** The size of the box that draws the icon of « Fermer ». */
const ICON_VIEW_BOX = '0 0 24 24';

/** The selector of the buttons of the dialog, by their action. */
const ACTION_SELECTOR = '[data-rules-action]';

/** The rules dialog, built the first time that it opens. */
let dialogElem = null;

/** The index of the step shown one at a time on a narrow screen, from 0. */
let currentStepIndex = 0;

/** The control that opened the dialog, which gets the focus back once it closes. */
let openerElem = null;

/**
 * Creates an element with its class names, and its text.
 * @param {object} params
 * @param {string} params.tagName - The tag of the element.
 * @param {string} [params.className] - Its class names.
 * @param {string} [params.text] - Its text.
 * @returns {HTMLElement} The element.
 */
const createElem = ({ tagName, className, text }) => {
  const elem = document.createElement(tagName);
  if (className) elem.className = className;
  if (text !== undefined) elem.textContent = text;
  return elem;
};

/**
 * Creates a button of the dialog, which runs its action on a click.
 * @param {object} params
 * @param {string} params.className - Its class names.
 * @param {string} params.action - Its action, from `RULES_ACTIONS`.
 * @param {string} [params.text] - Its text.
 * @returns {HTMLButtonElement} The button.
 */
const createButton = ({ className, action, text }) => {
  const buttonElem = createElem({ tagName: 'button', className, text });
  buttonElem.type = 'button';
  buttonElem.dataset.rulesAction = action;
  return buttonElem;
};

/** @returns {SVGSVGElement} The cross of « Fermer ». */
const buildCloseIcon = () => {
  const iconElem = document.createElementNS(SVG_NAMESPACE, 'svg');
  iconElem.setAttribute('class', RULES_CLASS_NAMES.closeIcon);
  iconElem.setAttribute('viewBox', ICON_VIEW_BOX);
  iconElem.setAttribute('fill', 'none');
  iconElem.setAttribute('stroke', 'currentColor');
  iconElem.setAttribute('stroke-width', '2.2');
  iconElem.setAttribute('stroke-linecap', 'round');
  iconElem.setAttribute('aria-hidden', 'true');
  iconElem.setAttribute('focusable', 'false');
  CLOSE_ICON_PATHS.forEach((pathData) => {
    const pathElem = document.createElementNS(SVG_NAMESPACE, 'path');
    pathElem.setAttribute('d', pathData);
    iconElem.append(pathElem);
  });
  return iconElem;
};

/**
 * Builds the top of the dialog: a handle on a phone, the title, the goal of the game, and
 * « Fermer ».
 * @returns {HTMLElement[]} The handle and the header.
 */
const buildHeader = () => {
  const handleElem = createElem({ tagName: 'span', className: RULES_CLASS_NAMES.handle });
  handleElem.setAttribute('aria-hidden', 'true');

  const titleElem = createElem({
    tagName: 'h2', className: RULES_CLASS_NAMES.title, text: RULES_TEXTS.title,
  });
  titleElem.id = RULES_IDS.title;
  const goalElem = createElem({
    tagName: 'p', className: RULES_CLASS_NAMES.goal, text: RULES_TEXTS.goal,
  });
  goalElem.id = RULES_IDS.goal;
  const headingElem = createElem({ tagName: 'div', className: RULES_CLASS_NAMES.heading });
  headingElem.append(titleElem, goalElem);

  const closeElem = createButton({
    className: RULES_CLASS_NAMES.close, action: RULES_ACTIONS.close,
  });
  closeElem.setAttribute('aria-label', RULES_TEXTS.close);
  closeElem.append(buildCloseIcon());

  const headerElem = createElem({ tagName: 'div', className: RULES_CLASS_NAMES.header });
  headerElem.append(headingElem, closeElem);
  return [handleElem, headerElem];
};

/**
 * Builds a step of the rules: its board, its number, its title and its text. A wide screen
 * shows its number beside its title; a narrow one shows « Étape 1 sur 3 » over it, and the text
 * that speaks of touching the screen when the step has one.
 * @param {object} params
 * @param {object} params.step - The step, from `RULES_STEPS`.
 * @param {number} params.index - Its index, from 0.
 * @param {number} params.count - The number of steps.
 * @returns {HTMLLIElement} The step.
 */
const buildStep = ({ step, index, count }) => {
  const stepNumber = index + 1;
  const stepElem = createElem({ tagName: 'li', className: RULES_CLASS_NAMES.step });

  const pictureElem = createElem({ tagName: 'div', className: RULES_CLASS_NAMES.picture });
  pictureElem.append(buildBoardPicture(step.picture));

  const counterElem = createElem({
    tagName: 'p',
    className: RULES_CLASS_NAMES.counter,
    text: fillText({ template: RULES_TEXTS.stepCounter, values: { step: stepNumber, count } }),
  });

  const numberElem = createElem({
    tagName: 'span', className: RULES_CLASS_NAMES.number, text: String(stepNumber),
  });
  numberElem.setAttribute('aria-hidden', 'true');
  const titleElem = createElem({
    tagName: 'h3', className: RULES_CLASS_NAMES.stepTitle, text: step.title,
  });
  const headingElem = createElem({ tagName: 'div', className: RULES_CLASS_NAMES.stepHeading });
  headingElem.append(numberElem, titleElem);

  const textElem = createElem({ tagName: 'p', className: RULES_CLASS_NAMES.stepText });
  if (step.touchText) {
    textElem.append(
      createElem({ tagName: 'span', className: RULES_CLASS_NAMES.wideText, text: step.text }),
      createElem({ tagName: 'span', className: RULES_CLASS_NAMES.touchText, text: step.touchText }),
    );
  } else {
    textElem.textContent = step.text;
  }

  const bodyElem = createElem({ tagName: 'div', className: RULES_CLASS_NAMES.stepBody });
  bodyElem.append(counterElem, headingElem, textElem);
  stepElem.append(pictureElem, bodyElem);
  return stepElem;
};

/**
 * Builds the keys of the game, as the hint under the board writes them: « Au clavier : ← →
 * choisir, Entrée jouer ».
 * @returns {HTMLParagraphElement} The keys.
 */
const buildKeys = () => {
  const keysElem = createElem({ tagName: 'p', className: RULES_CLASS_NAMES.keys });
  keysElem.append(
    RULES_TEXTS.keysIntro,
    createElem({ tagName: 'kbd', text: RULES_TEXTS.previousKey }),
    createElem({ tagName: 'kbd', text: RULES_TEXTS.nextKey }),
    RULES_TEXTS.chooseKeys,
    createElem({ tagName: 'kbd', text: RULES_TEXTS.playKey }),
    RULES_TEXTS.play,
  );
  return keysElem;
};

/**
 * Builds the bottom of the dialog: the keys and « C'est parti » on a wide screen; on a narrow
 * one, a dot per step, « Passer » and « Suivant ».
 * @param {number} count - The number of steps.
 * @returns {HTMLElement} The footer.
 */
const buildFooter = (count) => {
  const dotsElem = createElem({ tagName: 'div', className: RULES_CLASS_NAMES.dots });
  dotsElem.setAttribute('aria-hidden', 'true');
  dotsElem.append(...Array.from(
    { length: count },
    () => createElem({ tagName: 'span', className: RULES_CLASS_NAMES.dot }),
  ));

  const actionsElem = createElem({ tagName: 'div', className: RULES_CLASS_NAMES.actions });
  actionsElem.append(
    createButton({
      className: RULES_CLASS_NAMES.skip, action: RULES_ACTIONS.close, text: RULES_TEXTS.skip,
    }),
    createButton({
      className: RULES_CLASS_NAMES.next, action: RULES_ACTIONS.next, text: RULES_TEXTS.next,
    }),
    createButton({
      className: RULES_CLASS_NAMES.start, action: RULES_ACTIONS.close, text: RULES_TEXTS.start,
    }),
  );

  const footerElem = createElem({ tagName: 'div', className: RULES_CLASS_NAMES.footer });
  footerElem.append(buildKeys(), dotsElem, actionsElem);
  return footerElem;
};

/**
 * Builds the rules dialog, closed: its header, its steps, a live region that says which step a
 * narrow screen shows, and its footer.
 * @returns {HTMLDialogElement} The dialog.
 */
const buildDialog = () => {
  const count = RULES_STEPS.length;
  const stepsElem = createElem({ tagName: 'ol', className: RULES_CLASS_NAMES.steps });
  stepsElem.append(...RULES_STEPS.map((step, index) => buildStep({ step, index, count })));

  const statusElem = createElem({ tagName: 'p', className: RULES_CLASS_NAMES.status });
  statusElem.setAttribute('role', 'status');

  const panelElem = createElem({ tagName: 'div', className: RULES_CLASS_NAMES.panel });
  panelElem.append(...buildHeader(), stepsElem, statusElem, buildFooter(count));

  const newDialogElem = createElem({ tagName: 'dialog', className: RULES_CLASS_NAMES.dialog });
  newDialogElem.setAttribute('aria-labelledby', RULES_IDS.title);
  newDialogElem.setAttribute('aria-describedby', RULES_IDS.goal);
  newDialogElem.append(panelElem);
  return newDialogElem;
};

/**
 * Shows a step on a narrow screen, with its dot, and turns « Suivant » into « C'est parti » on the
 * last one.
 * @param {number} index - The index of the step, from 0.
 */
const showStep = (index) => {
  currentStepIndex = index;
  const stepElems = dialogElem.querySelectorAll(`.${RULES_CLASS_NAMES.step}`);
  const dotElems = dialogElem.querySelectorAll(`.${RULES_CLASS_NAMES.dot}`);
  [...stepElems, ...dotElems].forEach((elem) => {
    const elemIndex = [...elem.parentElement.children].indexOf(elem);
    elem.classList.toggle(RULES_CLASS_NAMES.current, elemIndex === index);
  });

  const isLastStep = index === RULES_STEPS.length - 1;
  const nextElem = dialogElem.querySelector(`[data-rules-action="${RULES_ACTIONS.next}"]`);
  nextElem.textContent = isLastStep ? RULES_TEXTS.start : RULES_TEXTS.next;
};

/**
 * Says to a screen reader which step a narrow screen shows now.
 * @param {number} index - The index of the step, from 0.
 */
const announceStep = (index) => {
  dialogElem.querySelector('[role="status"]').textContent = fillText({
    template: RULES_TEXTS.stepStatus,
    values: { step: index + 1, count: RULES_STEPS.length, title: RULES_STEPS[index].title },
  });
};

/** Closes the dialog, as a modal one where the browser can; its `close` event follows. */
const closeRules = () => {
  if (!dialogElem?.hasAttribute('open')) return;

  if (typeof dialogElem.close === 'function') {
    dialogElem.close();
    return;
  }
  dialogElem.removeAttribute('open');
  dialogElem.dispatchEvent(new Event('close'));
};

/** Gives the focus back to the control that opened the dialog, once it closes. */
const onRulesClosed = () => {
  openerElem?.focus();
  openerElem = null;
};

/**
 * Runs the button clicked in the dialog, or closes it on a click on its backdrop, which the
 * dialog itself receives since its panel fills it.
 * @param {MouseEvent} event - The click.
 */
const onDialogClick = (event) => {
  if (event.target === dialogElem) {
    closeRules();
    return;
  }

  const action = event.target.closest(ACTION_SELECTOR)?.dataset.rulesAction;
  const isLastStep = currentStepIndex === RULES_STEPS.length - 1;
  if (action === RULES_ACTIONS.close || (action === RULES_ACTIONS.next && isLastStep)) {
    closeRules();
  } else if (action === RULES_ACTIONS.next) {
    showStep(currentStepIndex + 1);
    announceStep(currentStepIndex);
  }
};

/**
 * Opens the rules dialog at its first step, as a modal one where the browser can: it keeps the
 * focus inside, and Escape closes it. The dialog is built the first time.
 * @param {MouseEvent} event - The click on a control that opens it.
 */
const openRules = (event) => {
  if (!dialogElem) {
    dialogElem = buildDialog();
    dialogElem.addEventListener('click', onDialogClick);
    dialogElem.addEventListener('close', onRulesClosed);
    document.body.append(dialogElem);
  }
  if (dialogElem.hasAttribute('open')) return;

  openerElem = event.currentTarget;
  showStep(0);
  dialogElem.querySelector('[role="status"]').textContent = '';
  if (typeof dialogElem.showModal === 'function') {
    dialogElem.showModal();
  } else {
    dialogElem.setAttribute('open', '');
  }
};

/** Lets each control of the page that opens the rules open them. */
export const startRules = () => {
  document.querySelectorAll(RULES_OPENER_SELECTOR).forEach((controlElem) => {
    controlElem.addEventListener('click', openRules);
  });
};
