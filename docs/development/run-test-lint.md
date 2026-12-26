# Run, test and lint

[Back to Development](../development.md)

## Run locally

The skill [`run-connect-four`](../../.claude/skills/run-connect-four/SKILL.md) gives the commands to
paste: the install, the start and its port, a first move, the checks, the stop and the known
failures.

The site needs [pnpm](https://pnpm.io/installation): any installed version switches by itself to the
one that the `packageManager` field of `package.json` pins. pnpm runs no install script of a
dependency. When a dependency does not take a security fix yet, an entry of `overrides` in
`pnpm-workspace.yaml` forces it, and says when to remove it.

`pnpm dev` runs the Worker, its files and its Durable Objects with `wrangler dev`, at
<http://localhost:8787> by default, and keeps the games in `.wrangler/`.

## Run the tests

`pnpm test` runs the Vitest tests:

- the engine (`app/`), the routes (`routes/`) and the storage of the games (`worker/`), with fake
  Durable Objects;
- the helpers of the page (`public/utils.test.js`, `public/texts.test.js`) and its calls to the
  API (`public/api.test.js`), with a fake `fetch`;
- the modules of the page that draw it or follow its controls (`public/board.test.js`,
  `public/status.test.js`, `public/players.test.js`, `public/banner.test.js`, `public/aim.test.js`,
  `public/keyboard.test.js`, `public/dom.test.js`), in a jsdom document;
- the reading of a typed or pasted code (`public/code-entry.test.js`);
- the rules dialog and the boards of its steps (`public/rules-dialog.test.js`,
  `public/board-picture.test.js`), in a jsdom document, with and without the modal dialogs of a
  browser;
- the header of every page (`public/header.test.js`): it reads every HTML page of `public/` and
  the page not found, and fails on a page without the common header, or whose header shows its
  items in another order than the design system gives;
- the footer of every page (`public/footer.test.js`): it reads the same pages, and fails on a page
  without the common footer, or that hides it;
- the text of the privacy page (`public/privacy.test.js`): its headings, its delays against
  `GAME_TTL_MS`, its contact link, and that only the API docs load files from another company;
- the text of the legal notice (`public/legal-notice.test.js`): each word that the owner agreed to,
  and the same person and contact address as the privacy page;
- the texts of the game (`public/copy.test.js`): it reads every string of `public/constants.js`,
  `public/online-constants.js` and `public/computer-constants.js`, and the texts and labels of
  every page, and fails on a text that says « vous » to the player, writes `'` or a plain space
  before `:` `?` `!` `;`, or uses a word of `design/words-to-avoid.js`;
- the page scripts (`public/main.test.js`, `public/play.test.js`, `public/home.test.js`,
  `public/code.test.js`, `public/not-found.test.js`), each run on the elements of its page in a
  [jsdom](https://github.com/jsdom/jsdom) document with a fake `fetch`;
- the whole Worker (`index.test.js`), run in the local Workers runtime by `createTestHarness` of
  Wrangler, with its files and its Durable Objects: two WebSocket clients play an online game to
  a win, then a rematch, and one of them quits a game that the other wins by forfeit;
- the commit message checks, which call Git.

They need Node.js 26, the one version that the project supports (the `engines` field of
`package.json`). `.nvmrc` gives it to development and to every CI job that sets up Node.js.

Outside CI, `vitest.config.mjs` gives Vitest 2 workers at most, since the Claude sessions share a
small server; in CI, Vitest keeps its default. On that server, a session runs only the tests
related to its change, and CI runs them all
([Checks](../ai-workflow/checks.md#targeted-locally-in-full-in-ci)).

## Lint

`pnpm lint` runs the three checks, and fails on any error or warning:

- `pnpm lint:js` checks every JavaScript file with ESLint 10 and its flat configuration,
  `eslint.config.js`: the recommended rules, plus the rules of Airbnb base that the code was
  written against, the layout ones from [ESLint Stylistic](https://eslint.style/). The
  scripts of `public/` are linted with the browser globals, the page ones as ES modules, and the
  other files with the Node.js ones. A module of Cloudflare (`cloudflare:*`) loads only in
  `worker/` and `index.js`
  ([decision 0031](../decisions/0031-stay-on-cloudflare-and-know-how-to-leave-it.md)), which
  `eslint.config.test.js` checks.
- `pnpm lint:css` checks the style sheets of `public/` with [stylelint](https://stylelint.io/)
  and one rule of the project, `connect-four/design-tokens`, in
  `scripts/stylelint/design-tokens.mjs`: a color, font size, radius, spacing, opacity or shadow
  comes from a token of `public/tokens.css`, which the rule leaves out since it declares them
  (`stylelint.config.mjs`, [#204](https://github.com/AIssoufi/connect-four/issues/204)).
- `pnpm lint:api` checks the OpenAPI document with the recommended rules of
  [Redocly CLI](https://redocly.com/docs/cli/), each warning made an error (`redocly.yaml`).
  `.redocly.lint-ignore.yaml` lists the problems ignored on purpose, each with its reason.
