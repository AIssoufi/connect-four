<!--
Target of docs/features.md, designed by the owner on 2026-12-05. The agent copies it to
docs/features.md, checks each line against the game as it is, and takes the pictures on the live
site. One section per feature: a picture or two, three lines at most. Links are relative to
docs/.
-->

# Features

[Back to the README](../README.md)

- [Against the computer](#against-the-computer)
- [On one screen](#on-one-screen)
- [Online](#online)
- [Rules and help](#rules-and-help)
- [Accessibility](#accessibility)
- [On a phone](#on-a-phone)

## Against the computer

<img src="readme/features/computer-setup.png" alt="The setup of a game against the computer: three levels and who starts" width="640">

- **Three levels.** Easy sees one move ahead and lets you win; medium blocks your threats; hard searches as far as it can in about a second.
- **You choose who starts**: you, the computer, or a coin toss. The page remembers your choice.
- **It shows what it did.** Its last token is outlined, and the status says where it played.
- **A score per level**, for the session.

## On one screen

<img src="readme/features/local-game.png" alt="Two players on one screen, the token of yellow waiting above column 5" width="640">

- **Preview before you play**: the token waits above the column and a ring marks the cell where it will land.
- **The winning line lights up**, the other tokens fade.
- **One click for a new game.**

## Online

<table>
  <tr>
    <td><img src="readme/features/invite.png" alt="The invitation with the link to share and the code"></td>
    <td width="30%"><img src="readme/features/join.png" alt="The invitation opened on a phone"></td>
  </tr>
</table>

- **A link or a 6 character code.** No account; a nickname if you want one.
- **Live.** Each move shows on both screens, and you see the column your opponent is aiming at.
- **Lost connection?** The game waits, and the same link brings you back to your seat.
- **Rematch** with the colors swapped and the score kept; **quit** and the other player wins by forfeit.

## Rules and help

<img src="readme/features/rules.png" alt="The rules dialog: three illustrated steps" width="640">

Three illustrated steps, from the header of every page, and nothing that opens by itself.

## Accessibility

- **Keyboard**: the arrow keys choose a column from anywhere on the page, Enter plays.
- **Screen readers**: every cell has a label, and each move is announced.
- **Never color alone**: a dot on red tokens, a ring on yellow ones, a white ring on the winning line, and support for forced colors.
- **Contrast** of 4.5:1 for text and 3:1 for the board, touch targets of 44 px.
- **Reduced motion** turns the animations off.

## On a phone

<table>
  <tr>
    <td width="33%"><img src="readme/features/phone-computer.png" alt="A game against the computer on a phone"></td>
    <td width="33%"><img src="readme/features/phone-online.png" alt="An online game on a phone"></td>
    <td width="33%"><img src="readme/features/phone-win.png" alt="The end of a game on a phone, with a rematch offer"></td>
  </tr>
</table>

Down to 320 px wide, in portrait and in landscape, with a two-tap drop so a move is never played by mistake.
