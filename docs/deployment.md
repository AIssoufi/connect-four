# Deployment

How the Worker goes live on Cloudflare, and how each branch gets a Preview of its own.
[Decision 0031](decisions/0031-stay-on-cloudflare-and-know-how-to-leave-it.md) says what the site
asks of Cloudflare, and how to leave it.

## Production

[Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) deploys `master` on
Cloudflare after each merge, on the custom domain `connect-four.issoufi.fr`. It installs the
dependencies with pnpm, from `pnpm-lock.yaml`, and its `PNPM_VERSION` build variable must follow
the `packageManager` field of `package.json`.

`pnpm run deploy` deploys the Worker by hand with `wrangler deploy` (`pnpm deploy` is a command of
pnpm itself). It needs a Cloudflare account that holds the `issoufi.fr` zone: log in with
`pnpm exec wrangler login`, or set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The Worker
needs no build step, no variable and no secret.

## Previews

Workers Builds deploys each push to another branch as a
[Preview](https://developers.cloudflare.com/workers/previews/), with `wrangler preview`, when
**Enable Preview Builds** is on (Settings > Build > Branch control of the Worker). Its pull
request gets:

- a `Workers Builds: connect-four` check;
- a comment with the Preview URL, `<branch>-connect-four.<subdomain>.workers.dev`, which serves
  the last commit of the branch, and the URL of each deployment.

These URLs are public and send an `X-Robots-Tag: noindex` header.

A Preview inherits none of the production bindings: the `previews` block of `wrangler.jsonc`
gives it `GAMES` and `GAME_START_LIMITER` bindings apart from those of production.

- Cloudflare gives each Preview its own Durable Object storage, so a Preview never reads or
  writes the production games.
- The limit of 20 started games a minute counts on the rate limit namespace `1002`, which all the
  Previews share, apart from the `1001` of production.

`preview_urls` turns these workers.dev URLs on. It also turns on the
[Version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/)
of the production versions, which run with the production games and limit, like the site.

`pnpm exec wrangler preview` deploys the current branch by hand, with the account of
`pnpm run deploy`, and `pnpm exec wrangler preview delete --name <branch>` deletes a Preview.
Past the limit of the plan (100 Previews on the Free plan), Cloudflare deletes the Preview
deployed to least recently.

## Logs

[Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/) keeps
the entries of the Worker for 7 days at most. `wrangler.jsonc` sets `invocation_logs: false`, for
production and for the Previews, so a request that works leaves no entry.

An unexpected error (an answer 500) leaves one, which `ErrorLog` writes
([decision 0026](decisions/0026-log-the-errors-without-the-request.md)). Read on a Preview, it
holds:

- the name, the message and the stack of the error, in `source`;
- the name of the Worker and of its version, `ErrorLog` and its method `write`, in `$workers`;
- the time, the level, the account and random ids, in `$metadata`.

It holds no address, no header, no IP address and no location. Two kinds of failure are written
by the host itself, without `ErrorLog`:

- when the host stops the Worker, such as past its CPU limit, its entry holds the address of the
  request, so the code of an online game, but no header and no IP address
  ([#292](https://github.com/AIssoufi/connect-four/issues/292));
- when an event of a Durable Object fails (a message of a live socket, an alarm), its entry holds
  the id of the object: the id of a local game, but not the code of an online one.

To read the logs, open the Worker in the Cloudflare dashboard, then Observability. After a change
that touches them, provoke an error on a Preview and read its entry: the local runtime does not
add the request to the entries.
