/**
 * @param {string} selector - The selector of a dialog.
 * @returns {boolean} Whether the page has the dialog and it is open.
 */
export const isDialogOpen = (selector) => document.querySelector(selector)?.hasAttribute('open')
  ?? false;

/**
 * Opens a dialog as a modal one where the browser can, which keeps the focus inside and closes it
 * on Escape, unless it is open already or the page does not have it.
 * @param {string} selector - The selector of the dialog.
 */
export const openDialog = (selector) => {
  const dialogElem = document.querySelector(selector);
  if (!dialogElem || isDialogOpen(selector)) return;

  if (typeof dialogElem.showModal === 'function') {
    dialogElem.showModal();
  } else {
    dialogElem.setAttribute('open', '');
  }
};

/**
 * Closes a dialog, when it is open.
 * @param {string} selector - The selector of the dialog.
 */
export const closeDialog = (selector) => {
  if (!isDialogOpen(selector)) return;

  const dialogElem = document.querySelector(selector);
  if (typeof dialogElem.close === 'function') {
    dialogElem.close();
  } else {
    dialogElem.removeAttribute('open');
  }
};
