/** Tells the page that the player leaves it, as the browser does before it opens another one. */
const hidePage = () => {
  window.dispatchEvent(new Event('pagehide'));
};

export default hidePage;
