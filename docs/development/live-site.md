# Watching the live site

[Back to Development](../development.md)

## Live check

`.github/workflows/live-check.yml` runs `scripts/live-check.sh` against the live site:

- it requests the home page, the local game at `/local`, the page of a code at `/code`, the game
  against the computer at `/computer`, the privacy page at `/privacy`, the legal notice at
  `/legal-notice`, the page of online games at `/online/new` (whose script creates the game, so the
  request starts none), the API docs and every file of this site that they load (the `src` and
  `href` attributes of the served pages, then the modules that each script imports, with `import` or
  `import()`, and the files that it names with `new URL()`, such as the module of the Web Worker,
  read from the served files; Swagger UI on jsDelivr is left out), then `/api/v1/openapi.yaml`, and
  fails when one of them does not answer 200;
- every day at 06:17 UTC, the full check then starts a game, reads its status and plays a first
  move;
- every hour at minutes 17 and 47, the files-only check (`--files-only`) starts no game: it
  asks the status of the id made of 64 zeros, which reaches a real `Game` Durable Object that
  holds no game, and expects the JSON 404 with the code `game_not_found`;
- a broken Durable Object backend answers 500 there and fails the check; the request writes
  nothing;
- GitHub drops or delays most scheduled runs, so the two hourly runs still leave gaps of many
  hours: they do not watch the site, the [uptime monitor](#uptime-monitor) does;
- the daily run plays its game however late GitHub starts it: one extra game stays far below the
  start rate limit, and each game expires after 7 days;
- it prints each request;
- to run it by hand, click "Run workflow" on the workflow in the Actions tab, with a `host` input
  (`connect-four.issoufi.fr` by default) and a `files-only` box, or run
  `scripts/live-check.sh [--files-only] [host]` with `curl` and `jq`; the host may be a URL with
  its scheme, such as `http://localhost:8787` for `pnpm dev`;
- a failed run shows in the Actions tab, and GitHub e-mails it to the user who last changed the
  `cron` of the workflow;
- GitHub turns the schedule off after 60 days without activity in the repository: turn it back
  on with "Enable workflow" in the Actions tab;
- each full run starts one game, which counts against the start rate limit: keep it daily and
  never run it in a loop.

## Uptime monitor

GitHub runs few of the scheduled live checks: from 2026-11-23 to 2026-12-04, 34 gaps between two
runs exceeded 2 hours, the longest 17.7 hours. [Better Stack Uptime][better-stack-uptime], on its
free plan, watches the site instead, with two monitors:

| Monitor | Request | Up when |
| --- | --- | --- |
| Puissance 4 accueil | `GET https://connect-four.issoufi.fr/` | it answers 2xx |
| Puissance 4 Worker | `GET https://connect-four.issoufi.fr/game/<64 zeros>/status` | it answers `404` |

- each one checks every 3 minutes, from Europe, North America, Asia and Australia;
- the Worker monitor asks the status of the id made of 64 zeros, as the files-only live check does:
  the request reaches a real `Game` Durable Object, whose empty storage answers the 404, and
  writes nothing; a broken backend answers 500 and opens an incident;
- it checks the status code only, not the body: the live check reads the `game_not_found` code;
- an incident e-mails the owner of the Better Stack account, and closes after 3 minutes up;
- the public status page, <https://issoufi-fr.betteruptime.com/>, shows both monitors and their
  history, next to the other site of the owner;
- the monitors live in the Better Stack account of the owner, not in this repository: a change
  of a route that they request needs a change in its dashboard;
- the live check keeps the deeper checks: every file of the pages, and the daily game.

[better-stack-uptime]: https://betterstack.com/uptime
