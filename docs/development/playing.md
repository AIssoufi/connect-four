# How the game behaves

[Back to Development](../development.md)

## How to play

The home page offers the three ways to play: « À distance », from two devices (see
[Play online](#play-online)), « Contre l’ordinateur », which opens the setup of a game against
the computer (see [Play against the computer](#play-against-the-computer)), and « Sur cet
écran », the game at `/local`. It also keeps on the device the nickname typed there, for the
next game, online or against the computer, until « Effacer de ce navigateur », on `/privacy`,
erases it with the rest. A home page left open in another tab still shows its nickname after that
erasing: the game that the player starts there takes it and keeps it again, and nothing keeps nor
sends it before. That game starts with « À distance », with « Lancer la partie » in the setup
against the computer, or with « Contre l’ordinateur » opened in another tab or window.
« Changer de niveau », on the page of the game, leaves the nickname kept as it is.

At `/local`, two players share the same screen and take turns, red first. Click one of the
seven dashed circles above the board to drop a token of the current player in that column: it
falls to the lowest free cell. The first player who aligns four tokens, in a row, a column or a
diagonal, wins. When the 42 cells are full with no alignment, the game is a draw.

Above the board, the page numbers the move and says whose turn it is, then who won, with the
line of four tokens, or that the game is a draw. Until the next move, the token played last gets
a dashed outline, and a line under the status says its column, such as « Rouge a joué en colonne
5. ». A card for each player shows the tokens left and whose turn it is. A banner shows why a
move cannot be played, such as a full column, whose circle is grayed out, or a game that is
over, and offers the next step: a new game, or sending the request again when the server could
not be reached. Each visitor plays their own game: the Nouvelle partie button, the Rejouer
button once the game is over, or reloading the page, starts a new one, even while a move waits
for its answer. A player who opens another page of the site during a game finds it again with the
Back button, or Forward, with its board and its turn: the address of the page keeps its id, as
`/local#game=<id>`. A game that is over or deleted gives way to a new one, and when the server does
not answer, « Réessayer » reads the same game.

The page waits 8 seconds at most for an answer. When the answer of a move does not come back, as
when a phone loses its signal, when the server fails, which may happen after it saved the move,
or when the server refuses a move that the page offered, because it is not that player's turn,
the column is full, or the game is over there, the page reads the game from the server and shows
its board, its turn and its result, so that the game goes on. When the server still has the
board of the page, the move was not played: the banner keeps the error and offers to send the
move again, as it does when that read fails too.

The whole column plays: its button above the board, any of its cells and the gaps between them.
With a mouse or the keyboard, the token of the player to play shows over the column aimed at,
and a dashed ring marks the cell where it would land; a click anywhere in the column plays, and
the cursor is a pointer over a column that can be played. On a touch screen, a first tap anywhere
in a column aims at it, and a second one drops the token. The cells take no focus: the buttons
stay the stops of the keyboard. The tokens fall into their cell, and the four winning tokens
light up one after the other, unless the system asks for reduced motion.

« Règles », in the header of every page, opens the rules: three steps, each drawn on a small
board, with the keys of the game. A phone shows them one at a time in a sheet at the bottom of
the screen, with « Passer » and « Suivant ». « Fermer », Escape, « C’est parti » or a click beside
the dialog closes it, and the focus goes back to the control that opened it.

The page can also be played on a phone, with the keyboard alone and with a screen reader:

- It fits a phone screen of 320 px wide, and a laptop screen keeps the whole board in view.
- Keyboard: Tab reaches the columns, the left and right arrows, Home and End move between them,
  and Enter or Space drops a token. Pressed elsewhere on the page, such as once it opens, the
  arrows bring the focus to the column that Tab reaches, and Home and End to the first and the
  last column, unless the focus is in a field, a dialog is open or the columns cannot be played.
- Screen readers announce each column and each cell of the board, such as "Ligne 3, colonne 2 :
  rouge", and read whose turn it is and the messages as they change.
- A dot marks the red tokens and a ring the yellow ones, so they are told apart without color.
- After a win, a white ring around the tokens shows the line that won, and the status names its
  cells, such as "Rouge a gagné : ligne 3 colonne 1, ligne 4 colonne 1, ligne 5 colonne 1 et
  ligne 6 colonne 1."
- Screen readers then add "jeton gagnant" to the label of each of those tokens.

## Play online

Two players can also play from two devices. « À distance » on the home page opens
`/online/new`, which creates a game and shows its link and its 6 character code, to send to the
other player. Whoever opens the link sees who invites them, can give a nickname, and takes the
yellow seat; the host plays red and starts. A third visitor finds the game unavailable, with a way
to create a game or to type another code.

« Annuler », in the header of the invitation, leads the host home at once and deletes the game on
the server: the link then shows « Cette partie n’est plus disponible ». A page that shows the
invitation already does not change by itself: it says so once its player clicks « Rejoindre la
partie » or loads it again. When the other player joined just before, « Annuler » counts as
« Quitter »: they read that the host left the game. When the server does not get the message, such
as offline, nothing says so, and the link stays open until the game is deleted.

« J’ai un code » on the home page opens `/code`, which takes the code in six tiles: in either
case, without the characters that no code holds (`0`, `O`, `1`, `I`, `L`), typed or pasted from
the clipboard, or as a whole link. « Rejoindre » turns on at the sixth character and opens the
game.

- Each move shows up on both screens at once, and the player who waits sees the column that the
  other one aims at, such as "Karim vise la colonne 3".
- On the turn of the player, the token that the opponent played last gets a dashed outline, and a
  line under the status says its column, such as « Karim a joué en colonne 5. », with the color of
  an opponent who gave no nickname. The outline goes with the next move and at the end of the
  round; after a reload, it comes back with the opponent's next move.
- Each browser keeps the key of its seat: a reload, or a lost connection that the page opens
  again by itself after 1, 2, 4 and then 8 seconds, gets the seat back. When the server deleted the
  game meanwhile, the page says « Cette partie n’est plus disponible » and erases this seat alone;
  a cut network, or a server that fails, never does.
- When « Cette partie n’est plus disponible » or the invitation replaces another screen, its title
  takes the focus, so that a screen reader reads it at once, and the hidden texts on the connection
  and on the rematch are empty. An address without a valid code leaves the focus on the page.
- When the opponent stays away for 4 seconds, a dialog says so and offers to send the link
  again. It closes once they come back.
- The page shows the connection, "En direct" in the header or under the board on a phone, and
  keeps the board locked while it is lost.
- At the end of a round, the page names the winner and shows the score, the player first.
  « Proposer une revanche » sends the offer, which « Annuler » takes back; the other player
  reads it with « Accepter » and « Non merci ». The next round plays on the same code, colors
  swapped, so the player who played yellow plays red and starts, and the score stays.
- A long nickname shows in full: it wraps with its sentence, and « En attente de {name}… » grows
  with it. Only the score cuts it with « … ». On a phone held upright, the board gets smaller at the
  end of the round, so the buttons that a short nickname leaves in the first screen stay there.
- « Quitter » in the header asks first, in a dialog or a bottom sheet on a phone. « Quitter »
  in it leads home, and the other player wins the round by forfeit, which the score counts:
  their page says so, and offers « Nouvelle partie à distance ». The game then takes no more
  moves, and the key of the player who quit no longer opens it. Once the round is over,
  « Quitter » in the header leads home without asking.
- « Règles » in the header opens the rules, as in the local game.
- A touch screen, the keyboard and screen readers play as in the local game, and screen readers
  announce each step of the rematch.

## Play against the computer

`/computer` plays a game against the computer. Its setup, which « Contre l’ordinateur » opens
from the home page and « Changer de niveau » from the game, chooses the level, « Facile »,
« Moyen » or « Difficile », and who starts, « Moi », « L’ordinateur » or « Au hasard », and
keeps the choice on the device for the next time. The one who starts plays red. The address
holds the setup, such as `/computer?level=moyen&first=me`, so a reload starts a new game with
it. Opening such an address keeps its setup too, but a reload or the Back button does not: they
would bring back the choice that the player erased on `/privacy`. The Back button, or Forward,
finds the game again as on `/local`, with the color of the player, `#game=<id>&you=red`, and the
computer plays if it is its turn. After an erasing, a page that the browser kept in memory with the
erased nickname or score is loaded again, which starts a new game. Where the browser does not tell
of the erasing, since something was kept again meanwhile, the game goes on with the nickname and
the score kept now. An online game that is cancelled, quit or deleted never starts it again.

- The computer thinks in the browser, in a Web Worker, so the page never freezes: « L’ordinateur
  réfléchit », then its token drops no sooner than half a second after the last one landed.
- Its last token gets a dashed outline, and a line under the status says its column, until the
  player plays.
- « Facile » looks two moves ahead and often plays at random, « Moyen » six moves, and
  « Difficile » as deep as it can in 900 ms. Each level draws among the moves close to its best
  one, so two games rarely repeat.
- The server checks each move of the computer as the move of a second player: for the API, a
  game against the computer is a local game.
- The end shows the winner, « Rejouer », and the score of the session at that level, which the
  browser forgets when the tab closes.
- A touch screen plays as in the local game, with two taps.
