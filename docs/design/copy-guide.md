# Copy guide

Every text of the game is French and lives in `public/constants.js` and the constants of each
page, never written in a template or a script. These rules hold for every text, old and new;
`copy.test.js` checks the first two and the « Not » column of [Words](#words).

The same guide is the section **Copy** of the design system on claude.ai,
[Puissance 4](https://claude.ai/artifact/NRmpf8MnXsuM9ZbL171WKj): a change goes into both, in the
same pull request.

## Voice

- **« Tu » everywhere**: « Envoie un lien », « Recharge la page », « Réessaie ». Never « vous » to
  the player. « Vous » only for the two players together: « vous reprendrez là où vous en étiez ».
- **Typography**: the apostrophe `’`, never `'`; a non-breaking space (U+00A0) before `:`, `?`,
  `!` and `;`, and inside « ». The API documentation, in English, is the only exception.
- **Neutral for the opponent**: « ton adversaire », « à son arrivée », « {pseudo} a perdu la
  connexion », « Victoire », « Qui commence joue les rouges ». No form that assumes a gender.
- **Heard as seen**: a name read by screen readers takes the words that show: « Karim, jaune, victoire ».
- **Short**: one sentence per message, the cause then what to do: « Connexion au serveur
  impossible : réessaie. »

## Words

| Say | Not |
| --- | --- |
| Règles, Règles du jeu (title of the dialog) | Comment jouer, Aide |
| Rejouer (local, computer) | Prendre ma revanche, Recommencer |
| Proposer une revanche (online) | Rejouer (online) |
| Nouvelle partie (header) · Nouvelle partie à distance (end of an online game) | Relancer |
| les rouges, les jaunes | les jetons rouges, les pions |
| Tu joueras les rouges. | Tu as les rouges. |
| Retour à l’accueil | Retourner à l’accueil, Accueil |
| Documentation de l’API | Doc, Lire la documentation |
| Quitter | Abandonner, Partir |
| Victoire (pill of the winner, and the name that screen readers hear) | Gagnant, gagnant |
| en colonne 5 | colonne 5 (after « a joué ») |
| En attente de {pseudo}… | En attente de {pseudo} |
| Ordinateur | IA, Bot, Machine |

## Fixed lines

| Where | Text |
| --- | --- |
| Home, title | Aligne quatre jetons. Ici, ou à distance. |
| Home, lead | Une partie se lance en un clic, sans compte. Envoie un lien à un ami, joue contre l’ordinateur, ou à deux sur le même écran. |
| Touch screen, under the board, in every mode | Touche une colonne pour viser, puis touche-la encore pour jouer. |
| Desktop, under the board, and the rules | ← → choisir une colonne · Entrée jouer |
| Last move, visible line | Rouge a joué en colonne 5. · L’ordinateur a joué en colonne 5. · Karim a joué en colonne 5. |
| Last move, line for screen readers | L’ordinateur a joué en colonne 3, ligne 1. |
| Rules, step 1 (desktop / touch screen) | Clique sur une colonne : ton jeton tombe dans la première case libre. / Touche une colonne pour viser, puis touche-la encore : ton jeton tombe dans la première case libre. |
| Win by forfeit | Tu gagnes par abandon. La victoire compte dans ton score. |
| Who plays which color | Tu joueras les rouges. · Ton adversaire jouera les jaunes. · Qui commence joue les rouges. |
| Tab titles | Puissance 4 · {page}: « Puissance 4 · Sur cet écran », « Puissance 4 · Page introuvable » |

## A new text

A text that no screen gives and that this guide does not settle is a question for the owner,
through the master, never a guess. Once the owner answers, the text goes into the constants and,
if it sets a rule or a word, into this guide and the design system.
