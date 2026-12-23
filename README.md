<div align="center">

<img src="docs/readme/logo.svg" alt="" width="64">

# Puissance 4

**Connect Four in the browser: online with a friend, against the computer, or on one screen.**

[**Play now**](https://connect-four.issoufi.fr) &nbsp;·&nbsp; [Features](docs/features.md) &nbsp;·&nbsp; [Architecture](docs/architecture.md) &nbsp;·&nbsp; [API](https://connect-four.issoufi.fr/api/v1/) &nbsp;·&nbsp; [Decisions](docs/decisions/)

[![CI](https://github.com/AIssoufi/connect-four/actions/workflows/ci.yml/badge.svg)](https://github.com/AIssoufi/connect-four/actions/workflows/ci.yml)
[![Live check](https://github.com/AIssoufi/connect-four/actions/workflows/live-check.yml/badge.svg)](https://github.com/AIssoufi/connect-four/actions/workflows/live-check.yml)
&nbsp;[Status](https://issoufi-fr.betteruptime.com/)

<br>

<img src="docs/readme/hero.png" alt="A game in progress: a dark board with glowing red and yellow tokens, a player card on each side, and the next token waiting above its column" width="880">

</div>

## Three ways to play

<table>
  <tr>
    <td width="33%" valign="top">
      <img src="docs/readme/mode-online.png" alt="The invitation screen with the link and the six character code">
      <h3>Online</h3>
      Send a link or a 6 character code. Moves appear on both screens at once. No account.
    </td>
    <td width="33%" valign="top">
      <img src="docs/readme/mode-computer.png" alt="A game against the computer on a phone, the computer's last move outlined">
      <h3>Against the computer</h3>
      Three levels, from beginner to tough. It thinks in your browser and never freezes the page.
    </td>
    <td width="33%" valign="top">
      <img src="docs/readme/mode-local.png" alt="Two players sharing one screen, yellow to play">
      <h3>On one screen</h3>
      Two players, one device, one turn each. Mouse, touch or keyboard.
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/readme/online-game.gif" alt="Two windows playing the same game: each move appears on the other screen as it is played" width="880">
</p>

## Highlights

- **Real time.** You see the column your opponent is aiming at before they play.
- **Made for a whole evening.** Rematch with the colors swapped, a running score, and a game that survives a lost connection.
- **Accessible.** Full keyboard play, every move announced to screen readers, and a dot or a ring on each token so colors are never the only clue.
- **Fast and free to run.** No framework and no build step, hosted for 0 € on Cloudflare's free plan.

All the features, screen by screen: [docs/features.md](docs/features.md).

## Architecture at a glance

```mermaid
flowchart LR
  subgraph Browser
    UI["Pages<br/>HTML, CSS, ES modules"]
    AI["Computer player<br/>Web Worker"]
  end
  subgraph Cloudflare["Cloudflare Workers"]
    API["Worker<br/>Express 5 API"]
    G[("Game<br/>Durable Object")]
    O[("OnlineGame<br/>Durable Object")]
  end
  UI <--> AI
  UI -- "HTTP" --> API
  UI <-- "WebSocket" --> O
  API --> G
  API --> O
```

- **One Durable Object per game.** It holds the moves, plays them one at a time, and deletes itself 7 days after the last one.
- **Online games over WebSockets** that sleep between moves, so an idle game costs nothing. Each player holds a secret seat key: nobody can play for the other side.
- **The computer plays in the browser**, through the same API as a second player, so the server still checks every move.
- **The rules know nothing of the web.** The engine runs the same in the tests, the API and the Durable Objects.

How the pieces fit, with the flow of a move, an online game and the computer: [docs/architecture.md](docs/architecture.md).

## Stack

| Layer | Technology |
| --- | --- |
| Runtime | Cloudflare Workers, Durable Objects with SQLite, WebSocket Hibernation |
| API | Express 5, documented in OpenAPI 3.1 |
| Front end | HTML, CSS and JavaScript modules, no framework, no build |
| Quality | 2472 Vitest tests on Node.js 26, a Playwright capture of every page, ESLint, stylelint, Redocly, Conventional Commits, all in CI |
| Hosting | 0 € on the Cloudflare free plan |

## How it is made

This project started in 2019 as a small Express app and was rebuilt in 2026. Every choice is written down:

- [**Decisions**](docs/decisions/): 28 records, one per technical choice, with the options turned down.
- [**Evolution**](docs/evolution.md): each change of the stack, with its figures before and after.
- [**Design**](docs/ai-workflow/design.md): every screen was drawn before it was coded.
- [**Components**](https://connect-four.issoufi.fr/design): every component of the game in each of its states, drawn by the code of the site, with the tokens it uses.
- [**AI-assisted workflow**](docs/ai-workflow/overview.md): a master agent starts one agent per issue, which codes it, checks it in a browser, tests it and merges it once CI is green, and writes down every choice it made alone for the designer.

## Run it locally

```sh
pnpm install --frozen-lockfile
pnpm dev                                    # http://localhost:8787
pnpm vitest related --run <changed files>   # the tests of a change
```

Locally, check what a change touches; CI runs every test, the lint and the visual test on each pull request. More in [docs/development.md](docs/development.md). Deployment: [docs/deployment.md](docs/deployment.md). API: [docs/api.md](docs/api.md).

## Author

**Issoufi Adam**, React developer, Paris.
[Portfolio](https://issoufi.fr) · [LinkedIn](https://www.linkedin.com/in/issoufi/) · [contact@issoufi.fr](mailto:contact@issoufi.fr)

## License

The code is under the [PolyForm Strict License 1.0.0](LICENSE). You may read it, download it and run it for a noncommercial purpose. You may not change it, publish it again or sell it. [Decision 0027](docs/decisions/0027-license-the-code-under-polyform-strict.md) says why.

What belongs to others keeps its own license:

- **Fonts** of [`public/fonts/`](public/fonts/): [Inter](public/fonts/OFL-Inter.txt), [JetBrains Mono](public/fonts/OFL-JetBrainsMono.txt) and [Space Grotesk](public/fonts/OFL-SpaceGrotesk.txt), under the SIL Open Font License 1.1.
- **Dependencies**: each under the license of its package.
