/**
 * The words that the texts of the game never use: the one list of them, which
 * `public/copy.test.js` reads. The copy guide, the Copy section of the design system, gives the
 * words to say instead, in the same order. This folder is outside `public/`, so the site does not
 * serve it.
 */

/** The words to avoid in every text, each as a whole word and in this case. */
export const WORDS_TO_AVOID = [
  'Comment jouer', 'Aide',
  'Prendre ma revanche', 'Recommencer',
  'Relancer',
  'les jetons rouges', 'les pions',
  'Tu as les rouges.',
  'Retourner à l’accueil', 'Accueil',
  'Doc', 'Lire la documentation',
  'Abandonner', 'Partir',
  'Gagnant', 'gagnant',
  'IA', 'Bot', 'Machine',
];

/**
 * The words to avoid in one place only, with a note in brackets that names it, or before a
 * `{name}`. Each one has a test of its own in `public/copy.test.js`.
 */
export const WORDS_TO_AVOID_IN_PLACE = [
  'Rejouer (online)',
  'colonne 5 (after « a joué »)',
  'En attente de {pseudo}',
];
