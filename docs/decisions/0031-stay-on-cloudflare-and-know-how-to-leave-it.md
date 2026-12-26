# 0031. Stay on Cloudflare, and know how to leave it

- Date: 2026-12-26
- Status: Accepted. Completes
  [decision 0002](0002-host-on-a-cloudflare-worker-with-durable-objects.md)

## Context

Decision 0002 tied the game to Cloudflare on purpose: one Durable Object per game brings the order
of the moves, their storage and their deletion, for 0 €. Nothing said what leaving would take, nor
kept the code that depends on Cloudflare in one place
([#332](https://github.com/AIssoufi/connect-four/issues/332)).

## Decision

The site stays on Cloudflare. The code that needs it stays in `worker/` and `index.js`, behind
interfaces of ours, and ESLint refuses a module `cloudflare:*` anywhere else. No second host and
no adapter for one is written in advance.

### What the application asks of Cloudflare

| Need | Our interface | Behind it |
| --- | --- | --- |
| Store of the games: one object per game, its moves, its deletion after 7 days | `GameStore` (`create`, `getStatus`, `play`), in `worker/createGameStore.js` | `worker/Game.js`, a Durable Object with its alarm, around `worker/StoredGame.js` |
| Store of the online games and their live connection | `OnlineGameStore` (`create`, `getSummary`, `join`, `connect`), in `worker/createOnlineGameStore.js` | `worker/OnlineGame.js`, a Durable Object with its alarm and its hibernating WebSockets, around `worker/StoredOnlineGame.js` and `worker/liveRoom.js`; `worker/liveRequest.js` brings it the upgrades |
| Limit of started games | `startLimiter`, `{ limit({ key }) => Promise<{ success }> }`, given to `createApp()` | The Rate Limiting binding of `wrangler.jsonc`, given as it is. The address it counts comes from `CF-Connecting-IP` |
| Logs | `reportError(error)`, given to `createApp()` and `answerRequest()` | `worker/errorReport.js` and `worker/ErrorLog.js`, then Workers Logs ([decision 0026](0026-log-the-errors-without-the-request.md)) |
| Files of the site | None: the host serves `public/` before our code. `servePlayPage({ request, assets })` answers `/online/new` and `/p/{code}` | Workers Static Assets, `public/_headers`, `public/.assetsignore`, `worker/playPage.js` |
| Running Express | None: `index.js` calls the host | `httpServerHandler` of `cloudflare:node` |
| Deployment, domain, Previews | None: it is configuration | `wrangler.jsonc`, and Workers Builds, set in the dashboard ([Deployment](../deployment.md)) |

`StoredGame`, `StoredOnlineGame` and `createLiveRoom()` import nothing of Cloudflare: they receive
their storage, their clock and their sockets as plain objects. Two shapes still come from it: a live
socket keeps its seat with `serializeAttachment()`, and the id of a local game is the one of its
Durable Object, 64 hexadecimal characters that the API document promises. Another host can give
both.

### Where Cloudflare shows elsewhere

Outside `worker/`, `index.js`, `wrangler.jsonc` and the texts that must name the host
(`public/privacy.html`, `public/legal-notice.html` and its test, `README.md`, `CLAUDE.md`, `docs/`):

| Place | What it uses | Verdict |
| --- | --- | --- |
| `routes/constants/headers.js`, `routes/handlers.js`, `routes/clientNetwork.js` | The header `CF-Connecting-IP`. Without it, nothing is limited, and nothing says so | Kept ([#362](https://github.com/AIssoufi/connect-four/issues/362)): one line to change, and step 1 below says how to check the limit |
| `utils.js`, `handlers.js`, `online.js`, `index.js` and `createApp.js` of `routes/` | « Rate Limiting binding » in the comments, for an interface that is ours | Kept: true while the host is Cloudflare |
| `public/_headers`, `public/.assetsignore` | The file formats of Workers Static Assets | Kept: the host reads them there |
| `public/api/v1/openapi.yaml` | « the logs of the Worker », in one description | Kept: one word to change |
| `package.json`, `pnpm-workspace.yaml`, `playwright.config.js`, `.gitignore`, `eslint.config.js`, `.claude/skills/run-connect-four/` | `wrangler`, which starts, tests and deploys the site, and `workerd` | Kept: the tools of the host |
| `index.test.js`, `wrangler.config.test.js` | `wrangler`, to run the real Worker and read its configuration | Kept: they test the host itself |
| `routes/*.test.js` | `CF-Connecting-IP`, and the fake Durable Objects of `worker/testDoubles.js` | Kept: the header changes with the host |
| `scripts/live-check.sh` and its test | An id that reaches a real Durable Object | Kept: another store may need another id |
| Comments of `routes/createApp.js`, `routes/online.js`, `public/not-found.css`, `public/main.test.js`, `public/header.test.js` and `tests/visual/pages.visual.js` | The word « Worker », for our server | Kept: only words to change |

The lint rule sees the modules alone. A header, a global such as `WebSocketPair` or a type in a
comment passes it, so this table is read again when the host changes.

### Two other hosts

Their documentation was read on 2026-12-26.

**[`workerd`](https://github.com/cloudflare/workerd) on a server of ours** is the open source
runtime of Workers. It leaves the company as a host, not as the author of the runtime. The site was
tried on `workerd` 1.20261208.1, on one machine:

- it needed `--experimental`, the path of esbuild, and `wrangler.jsonc` without its `previews` key,
  which stops the start; it ignores `routes`, `preview_urls` and `observability`, with a warning;
- `scripts/live-check.sh` passed, two players joined an online game and one saw the move of the
  other, a game survived a restart, the alarm deleted a game (with a delay of 6 seconds instead of
  7 days), and an error reached the output of the process without its request;
- without `CF-Connecting-IP`, 25 starts in a row all passed; with it, 5 of 25 were refused;
- the hibernation of the WebSockets was not tried.

It lacks:

- a stable promise: static files and rate limits are
  [experimental](https://workerd.dev/docs/cloudflare-compat/), and the limits count in memory;
- everything around the runtime: a server to pay, update and watch, HTTPS (from `wrangler.jsonc` it
  listens on plain HTTP), a proxy that writes the address of the visitor and refuses the one that a
  visitor sends, backups, the deployment after a merge, the Previews, and the logs with their
  deletion after 7 days.

**A Node.js server on [Fly.io](https://fly.io/docs/about/pricing/)** leaves the runtime too.
Express, the engine and the pages stay. It lacks:

- the Durable Objects: a store of ours must keep the games, in SQLite on a
  [volume](https://fly.io/docs/volumes/overview/), and delete them on time;
- hibernation: the process stays up while a player is connected, or cuts the live sockets;
- a second machine: a volume belongs to one Machine and is not replicated, and both players of a
  game must reach the same process. A failure of that server stops the site;
- the limit of starts, the files with the headers of `public/_headers`, and the page of the online
  games, all to write in Express. The address of the visitor comes in
  [`Fly-Client-IP`](https://fly.io/docs/networking/request-headers/);
- a price of zero for sure: its [Free plan](https://fly.io/changelog/introducing-the-free-plan/)
  covers $5 of usage a month, then the account pays for what it uses.

### The steps to move

1. **Code.** On `workerd`: the limit of started games, below, and nothing else that the trial
   showed. On Node.js: a new entry instead of `index.js`, which gives `createApp()` its two stores,
   its limit and its `reportError()`, sends the upgrades of `/online/{code}/live` to the live room,
   and serves `public/`. The two stores are written again around `StoredGame`, `StoredOnlineGame`
   and `createLiveRoom()`. The tests of the rules, the pages and these three stay; those of
   `routes/` build the new stores.

   **Limit of started games.** `CLIENT_IP_HEADER` (`routes/constants/headers.js`) names the header
   in which Cloudflare gives the address of the visitor. Replace it with a source that the new host
   writes itself and that a visitor cannot forge, and give `createApp()` a `startLimiter` with the
   same `limit({ key })` method. Without the address or the limiter, every start is allowed and
   nothing reports it. So before the players reach the new host, start 25 games in a row from one
   address: the last ones must get 429. Do it again with a made-up address in the old and the new
   header, different each time: they must get 429 too.
2. **Configuration.** The size of the limit (20 a minute), the 7 days of the logs, the security
   headers and the deployment after a merge move from `wrangler.jsonc`, `public/_headers` and the
   dashboard to the new host. `index.test.js` must start the new server.
3. **Games.** Let them expire: each is deleted 7 days after its last move, and the server stores
   nothing else. Nothing in the repository exports them: moving them would need a route written for
   it and deployed on the old site first.
4. **Domain.** `connect-four.issoufi.fr` is a custom domain of the Worker, in the `issoufi.fr` zone
   of the owner's Cloudflare account. Its DNS record then points to the new host. The zone can stay
   where it is, or move with its name servers. The new host must answer in HTTPS from the first
   request, since browsers keep Strict-Transport-Security for a year.
5. **Texts.** `/privacy` and `/legal-notice` name the new host the same day.

What the players notice: the address stays, and so do the nickname and the settings in their
browser. The games in progress are lost: an invitation or an online game says that it is no longer
available, and a local game that it no longer exists, with a button for a new one. On one server,
players far from it wait longer for each move.

### What is expensive to leave

- **The Durable Objects**, by far. One object runs the actions of one game one after the other,
  beside its storage, its alarm and its two sockets, anywhere, with nothing to operate. Elsewhere,
  that means one process and its limits, or a shared database, locks and messages between servers.
- **The price and the care**: 0 € and no server, against a bill or a machine to keep up to date.
- **Workers Builds and the Previews**: a deployment after each merge and a site for each branch,
  without a line of ours.

The rest is cheap to leave: the limit, the logs, the files and the domain are each small, and the
engine, the routes and the pages do not know the host.

### jsDelivr, for the docs of the API

`public/api/v1/index.html` loads two files of `swagger-ui-dist` 5.36.0 from jsDelivr,
`swagger-ui.css` and `swagger-ui-bundle.js`, checked by their hashes. Without jsDelivr, that page
alone stays empty. To serve them ourselves:

1. copy both files from `node_modules/swagger-ui-dist` to `public/api/v1/`, with the `LICENSE` and
   the `NOTICE` of the package (Apache 2.0) and `swagger-ui-bundle.js.LICENSE.txt`: 2.0 MB, where
   the script alone takes 1.8 MB, or 475 kB with gzip;
2. point the two tags of the page at them, without `integrity` nor `crossorigin`;
3. remove `https://cdn.jsdelivr.net` from the policy of `/api/v1/*` in `public/_headers`;
4. in `index.test.js`, compare the copies with the installed package instead of the hashes, so that
   an update by Dependabot without its new copy fails;
5. remove jsDelivr from `public/privacy.html`, its test and the pages of `docs/` that name
   it, except the past decisions.

It stays on jsDelivr for the reason of decision 0002: no third-party code in the repository and no
build step.

## Alternatives considered

- **An adapter for a second host now**: code that nobody runs, to keep true at each change.
- **`no-restricted-imports` for the rule**: it does not see `require()`, which `routes/` and `app/`
  use, nor `import()`. A selector of `no-restricted-syntax` sees every form.
- **Deno Deploy as the other host**: Cloudflare
  [acquired Deno](https://deno.com/blog/cloudflare), so it is no way out.
- **Render**: its [free service](https://render.com/docs/free) sleeps after 15 minutes, takes about
  a minute to wake, and loses its files.

## Consequences

- An import, an `export … from` or a `require()` of `cloudflare:*` outside `worker/` and `index.js`
  fails `pnpm lint`, with a message that says where the code goes. `eslint.config.test.js` checks
  the rule. The code passed it unchanged, without an exception.
- Nothing changes on the site.
- A new need of the host adds its row above, in the same pull request.
- The facts about the other hosts age: read them again before a move.
