/** The parts of the privacy page that erase what this browser keeps. */
export const FORGET_SELECTORS = {
  card: '#forget-card',
  openButton: '#open-forget',
  dialog: '#forget-dialog',
  cancelButton: '#cancel-forget',
  confirmButton: '#confirm-forget',
};

/** The message regions of the card, above its button. */
export const FORGET_MESSAGE_SLOTS = {
  status: '#forget-message',
  alert: '#forget-alert',
};

/**
 * What the page says once the browser forgot the player, also when there was nothing to erase. It
 * names the other tabs, whose score and seat in memory no page can erase from here.
 */
export const FORGET_DONE_MESSAGE = 'C’est fait\u00a0: ton pseudo, tes réglages, ton score et tes places dans les parties en ligne ne sont plus dans ce navigateur. Si un autre onglet du jeu est ouvert, ferme-le\u00a0: il garde encore son score et sa place dans la partie en ligne.';

/** What the page says when the browser blocks the storages of the site. */
export const FORGET_BLOCKED_MESSAGE = 'Rien n’a pu être effacé\u00a0: ton navigateur bloque l’accès aux données de ce site. Efface-les depuis les réglages du navigateur.';
