/**
 * The 404 page of a browser, in French like the game (screen 26): the common header, « Page
 * introuvable », one sentence and « Retour à l’accueil », next to a board on a wide screen. It
 * reuses the tokens, the stylesheets and the icon of the game, by absolute paths since it answers
 * any unknown path. `not-found.css` lays it out, and `not-found.js` fills the header and draws the
 * board.
 */
const NOT_FOUND_PAGE = `<!DOCTYPE html>
<html lang="fr">

<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="Cette page de Puissance 4 n’existe pas.">
  <meta name="robots" content="noindex">
  <title>Puissance 4 · Page introuvable</title>
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="stylesheet" type="text/css" href="/tokens.css">
  <link rel="stylesheet" type="text/css" href="/style.css">
  <link rel="stylesheet" type="text/css" href="/rules.css">
  <link rel="stylesheet" type="text/css" href="/not-found.css">
  <script type="module" src="/not-found.js"></script>
</head>

<body>
  <header class="site-header" data-header-page="not-found"></header>
  <main class="not-found">
    <div class="not-found-text">
      <p class="eyebrow">Erreur 404</p>
      <h1 class="not-found-title">Page introuvable</h1>
      <p class="not-found-lead">Cette adresse ne mène à aucune page du jeu. Le lien est peut-être incomplet, ou la page a changé de place.</p>
      <a class="button button-primary not-found-button" href="/">Retour à l’accueil</a>
    </div>
    <div class="not-found-visual" aria-hidden="true"></div>
  </main>
  <footer class="site-footer">
    <nav class="site-footer-links" aria-label="Informations légales">
      <a class="site-footer-link" href="/privacy">Confidentialité</a>
      <a class="site-footer-link" href="/legal-notice">Mentions légales</a>
    </nav>
  </footer>
</body>

</html>
`;

module.exports = NOT_FOUND_PAGE;
