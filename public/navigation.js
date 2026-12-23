/**
 * Opens another page of the site, as following a link does. The tests of a page replace this
 * module, since jsdom does not navigate.
 * @param {string} path - The path of the page, such as `/p/K7M2QX`.
 */
export const goTo = (path) => {
  window.location.assign(path);
};

/** Loads the page again in full, as the button of the browser does. */
export const reloadPage = () => {
  window.location.reload();
};
