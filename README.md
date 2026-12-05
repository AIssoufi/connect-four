<div align="center">

<img src="docs/readme/logo.svg" alt="" width="72">

# Puissance 4

**Connect Four in the browser: against the computer, on one screen, or with a friend online in real time.**

[**Play now**](https://connect-four.issoufi.fr) · [API docs](https://connect-four.issoufi.fr/api/v1/) · [Status](https://issoufi-fr.betteruptime.com/) · [Design decisions](docs/decisions/)

[![CI](https://github.com/AIssoufi/connect-four/actions/workflows/ci.yml/badge.svg)](https://github.com/AIssoufi/connect-four/actions/workflows/ci.yml)
[![Live check](https://github.com/AIssoufi/connect-four/actions/workflows/live-check.yml/badge.svg)](https://github.com/AIssoufi/connect-four/actions/workflows/live-check.yml)

<img src="docs/readme/hero.png" alt="A game in progress on a dark board: red and yellow tokens, the player cards on each side, and a preview of the token above the column about to be played" width="880">

</div>

## What it does

- **Play against the computer**, at three levels. It searches in a Web Worker, so the page never freezes while it thinks.
- **Play on one screen or online.** Create a game, send the link or the 6 character code, and your friend joins from a phone or a laptop. No account.
- **Real time.** Each move shows up on the other screen at once, and you can see which column your opponent is aiming at before they play.
- **Built to last a whole evening.** Rematch with the colors swapped, a running score, and a game that survives a lost connection: come back with the same link.
- **Accessible.** Full keyboard play, screen reader labels on every cell, and a dot or a ring on each token so the two players are told apart without color.
- **Works on a phone**, down to 360 px wide.

<table>
  <tr>
    <td><img src="docs/readme/online-desktop.png" alt="An online game seen by the first player, while the opponent is choosing a column"></td>
    <td><img src="docs/readme/online-mobile.png" alt="The same game on the opponent's phone, with the token ready to drop" width="260"></td>
  </tr>
  <tr>
    <td><img src="docs/readme/invite.png" alt="The invitation screen with the link to share and the game code"></td>
    <td><img src="docs/readme/win.png" alt="The end of a game: the four winning tokens ringed in white and a rematch offer" width="260"></td>
  </tr>
</table>

<p align="center"><img src="docs/readme/online-game.gif" alt="Two windows side by side playing the same game: each move appears on the other screen as it is played" width="880"></p>

## How it is built

```mermaid
flowchart LR
  P1["Player 1<br/>browser"] <-- WebSocket --> W["Cloudflare Worker<br/>Express 5 API"]
  P2["Player 2<br/>browser"] <-- WebSocket --> W
  W --> G[("Durable Object<br/>one per game, SQLite")]
```

- **One Durable Object per game.** It holds the moves, runs them one after the other so two quick moves never clash, and pushes each one to both players over a WebSocket. It sleeps between moves, so an idle game costs nothing, and deletes itself 7 days after the last move.
- **Moves are checked on the server.** Each player gets a secret seat key when joining: nobody can play the other side's tokens.
- **The computer thinks in the browser.** A negamax search with alpha-beta pruning on bitboards, in a Web Worker, plays its moves through the same API as a second player, so the server still checks each one and the free plan's CPU limit never applies.
- **No framework, no build step.** The page is plain HTML, CSS and JavaScript ES modules, loaded as they are. A deliberate choice, recorded in [decision 0010](docs/decisions/0010-split-the-page-script-into-es-modules-without-a-build-step.md).
- **The game engine knows nothing of the web.** The rules in `app/` run the same in the tests, in the API and in the Durable Object.
- **Secure by default.** A strict Content Security Policy, HTTPS only, and a rate limit on new games per network.

| | |
| --- | --- |
| Runtime | Cloudflare Workers, Durable Objects with SQLite |
| API | Express 5, documented in OpenAPI 3.1 |
| Front end | HTML, CSS, JavaScript modules, no build |
| Tests | Vitest and jsdom, 2081 tests, run on Node.js 22, 24 and 26 |
| Quality | ESLint 10, Redocly CLI, Conventional Commits checked in CI |
| Hosting cost | 0 €, on the Cloudflare free plan |

## Design

The interface was designed before any code: a dark theme with glowing tokens, one set of colors, type and spacing values in [`public/tokens.css`](public/tokens.css), and every screen drawn first, from the invitation to a lost connection. Text keeps a contrast of at least 4.5:1, and every touch target is at least 44 px.

<img src="docs/readme/screens.png" alt="An overview of the screens of the game, on desktop and on mobile" width="880">

## How the project is run

This project started in 2019 as a small Express app and was rebuilt in 2026. Two documents tell that story with numbers:

- [**Evolution**](docs/evolution.md): each change of the stack, with the figures before and after.
- [**Decisions**](docs/decisions/): one record per technical choice, with the options that were turned down.

Since October 2026, the work goes through an AI-assisted workflow I set up: a lead agent turns problems into GitHub issues, one agent per issue codes it and gets it reviewed, and I review and merge every pull request. [docs/ai-workflow/](docs/ai-workflow/overview.md) explains how.

## Run it locally

```sh
pnpm install --frozen-lockfile
pnpm dev        # http://localhost:8787
pnpm test
```

More in [docs/development.md](docs/development.md): how the game behaves, the architecture, tests, lint, CI and commit messages. Deployment is in [docs/deployment.md](docs/deployment.md) and the game API in [docs/api.md](docs/api.md).

## Author

**Issoufi Adam**, React developer with 7 years of experience, in Paris.
[Portfolio](https://issoufi.fr) · [LinkedIn](https://www.linkedin.com/in/issoufi/) · [contact@issoufi.fr](mailto:contact@issoufi.fr)

The code is under the [ISC license](LICENSE).
