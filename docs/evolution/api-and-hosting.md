# Evolution of the API and its hosting

[Back to Evolution](../evolution.md)

## 2019: an Express 4 API and a static page

The first commit holds the rules of Connect Four and an Express 4 server, started on a
developer's machine, that keeps one game in memory, shared by every visitor, with a route to
read it and a `GET` route to play a move. npm installs the dependencies. The next day, the
engine detects the winner, the routes move under `/api/`, and a plain HTML, CSS and JavaScript
page, with no build step, plays through them.

| Figure | Before (`f432fc3`, the first commit) | After (`858fa2b`) |
| --- | --- | --- |
| Ways to play | the two API routes, `/status` and `/play` | the page, or the two API routes under `/api/` |
| Production packages in `package-lock.json` | 50 | 50 |
| Vulnerabilities of `npm audit --omit=dev` | 8 (3 low, 4 high, 1 critical) | 8 (3 low, 4 high, 1 critical) |
| Tests | 0 | 0 |
| Page weight | no page | 4,578 bytes in 3 files |
| Install, lint and startup times | not measured | not measured |

How it was measured: the packages are counted in `package-lock.json`, the vulnerabilities come
from `npm audit --package-lock-only --omit=dev`, and the page weight sums the sizes that
`git ls-tree -l` gives for the files the page loads. No test file exists.

Decision: [0005. Serve the game from an Express 4 API and a static page](../decisions/0005-serve-the-game-from-an-express-4-api-and-a-static-page.md)

## 2020: API docs with swagger-jsdoc

The API was described only in the README, in French. swagger-jsdoc now builds an OpenAPI 3.0
document from comments of the routes, which move to `routes/`, and swagger-ui-express shows it
at `/api/v1`. The project then stays unchanged until 2026.

| Figure | Before (`db8bcc4`) | After (`624de1d`) |
| --- | --- | --- |
| API docs | the README | Swagger UI at `/api/v1` |
| Production packages in `package-lock.json` | 50 | 84 |
| Vulnerabilities of `npm audit --omit=dev` | 8 (3 low, 4 high, 1 critical) | 18 (3 low, 6 moderate, 8 high, 1 critical) |
| Problems of `npx eslint .` | 43 (40 errors, 3 warnings) | 42 (39 errors, 3 warnings) |
| Startup time | not measured | not measured |

How it was measured: as for the step above and for [ESLint 6](tooling.md#2019-eslint-6-with-the-airbnb-base-rules).

Decision: [0007. Document the API with swagger-jsdoc](../decisions/0007-document-the-api-with-swagger-jsdoc.md)

## 2026: a Cloudflare Worker, one game per visitor

The game ran only on a developer's machine, as one Express 4 server whose single game every
visitor shared. It now runs on a Cloudflare Worker at `connect-four.issoufi.fr`: Express 5 serves
the API, each game lives in its own Durable Object, and an OpenAPI 3.1 document, linted in the
CI, describes the API at `/api/v1/`.

| Figure | Before | After |
| --- | --- | --- |
| Hosting | none | Cloudflare Worker at `connect-four.issoufi.fr` |
| Games | one for every visitor, until a restart | one per visitor, in a Durable Object, for 7 days after its last move |
| Vulnerabilities of `npm audit --omit=dev` | 5 (3 moderate, 2 high) | 0 |
| Production dependencies | 101 | 67 |
| Tests (without the commit message checks, see the decision) | 105, in 5 files | 201, in 10 files |
| Startup (not comparable, see the decision) | 158 ms, `node index.js` | 69.3 ms, Worker startup |
| Lint of the OpenAPI document | none | Redocly CLI, recommended rules as errors |
| Uploaded bundle | none | 1711.39 KiB, 496.77 KiB gzipped |

How it was measured: `npm audit --omit=dev --json`, `npm test`, the median of 3 startups,
`wrangler check startup` and `wrangler deploy --dry-run`, as the decision details.

Decision: [0002. Host the game on a Cloudflare Worker, with one Durable Object per game](../decisions/0002-host-on-a-cloudflare-worker-with-durable-objects.md)

## 2026: online games between two devices

Both players of a game shared one device. A host can now create an online game, share its code
of 6 characters, and play it against a guest on another device, each one their own color: an
`OnlineGame` Durable Object per code holds the game and the WebSockets of both players, through
which the moves, the aim and the presence go at once
([#157](https://github.com/AIssoufi/connect-four/issues/157)). The page plays it in a later step.

| Figure | Before (`7e1d5c4`) | After |
| --- | --- | --- |
| Devices per game | 1 | 1, or 2 for an online game |
| Durable Object classes | 1 | 2 |
| Routes of the API | 3 | 6, and the live socket |
| Tests | 866, in 28 files | 1093, in 35 files |
| Uploaded bundle | 1205.97 KiB, 306.62 KiB gzipped | 1241.20 KiB, 313.55 KiB gzipped |
| Vulnerabilities of `pnpm audit` | 0 | 0 |

How it was measured: `pnpm test`, `wrangler deploy --dry-run` and `pnpm audit`, after
`pnpm install --frozen-lockfile` on Node.js 26.14.0, as the decision details.

Decision: [0012. Play online through one Durable Object per code](../decisions/0012-play-online-through-one-durable-object-per-code.md)
