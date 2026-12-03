# 0013. Serve the online page from one file at two paths

- Date: 2026-12-03
- Status: Accepted

## Context

Decision 0012 gave online games their server: a code, two seats with their keys, and a live
socket. Their page comes next ([#158](https://github.com/AIssoufi/connect-four/issues/158)). The
host opens `/online/new`, which creates the game and shows the link and the code to send (screen
09). The guest opens `/p/{code}`, gives a nickname and joins (screen 08). Then both play (screens
10 to 13), and a link that no longer leads to a free seat says so (screen 20).

The proposal of [docs/design/online-play.md](../design/online-play.md) planned two files:
`online-new.html` for the invitation and `play.html` for the rest. But the invitation of the host
and their game are one session: the guest joins while the host waits on screen 09, and the page
of the host must turn into the game at once. A reload of the invitation must find the game, not
create a second one. And the page must keep the security headers of the files.

## Decision

- One file, `public/play.html`, which the Worker serves at `/online/new` and `/p/{code}`.
  `worker/playPage.js` matches a `GET` or a `HEAD` of these paths, before the live socket and
  Express, and fetches `/play` from the `ASSETS` binding with the method and the headers of the
  request. The answer is that of the files, with the headers of `public/_headers`. A `POST` and
  the routes under those paths stay with the API.
- At `/online/new`, the page creates the game, keeps its seat, then replaces the address with
  `/p/{code}` (`history.replaceState`): a reload, or the address copied from the bar, reaches the
  game. The page shows the invitation while no guest joined, and the game from the `state` that
  brings the guest, on the same socket.
- At `/p/{code}`, a page whose `localStorage` holds the seat of the code
  (`connect-four:seat:{CODE}`) opens the live socket at once. Otherwise it reads the game, and
  offers to join it or says that it is unavailable. A close `4001` forgets the seat and reads the
  game again; a close `4004` says that the game is unavailable.
- The modules of the page sit beside those of the local game, `play.js` as its entry. Its
  constants and its copy live in `public/online-constants.js` and its player cards in
  `public/online-players.js`, apart from the modules that the local game loads: with no bundler
  to drop the code that a page does not use (decision 0010), the module boundaries decide what
  each page downloads.
- The policy of `public/_headers` writes out `connect-src 'self'` for the live socket, although
  `default-src 'self'` covers it in current browsers, so that the intent reads in the file.

## Alternatives considered

- **Two files, `online-new.html` and `play.html`, as the proposal had**: each page holds fewer
  views, but the host goes from one to the other once the game exists. The page loads twice, its
  socket closes and opens again, and both files need the invitation, which the host also sees
  after a reload at `/p/{code}`.
- **The `single-page-application` handling of Workers Static Assets**: no code in the Worker,
  but it answers every unknown address with `index.html`, the local game, not `play.html`, and
  with `200` where the Express `404` page answers today.
- **An address with the file name, such as `/play.html?code=K7M2QX`**: Workers Static Assets
  serves it alone, but the link that the host sends reads worse, and the code moves from the path
  to the query string, which the screens and the protocol do not use.
- **The seat in `sessionStorage`**: it leaves no key behind on a shared computer, but a tab
  closed by mistake, or the link opened again in another tab, loses the seat for good, since the
  server cannot give it again.

## Consequences

| Figure | Before (`f5aa04e`) | After |
| --- | --- | --- |
| Pages | 1, the local game | 2, the local game and the online game |
| Files the online page loads | none | 32: 1 HTML, 3 stylesheets, 8 fonts, 20 modules |
| Weight of the online page | none | 372,099 bytes, 226,681 gzipped |
| Weight of the local page | 279,994 bytes, 200,913 gzipped, 24 files | 282,875 bytes, 201,766 gzipped, 24 files |
| Tests | 1093, in 35 files | 1326, in 42 files |
| Uploaded bundle | 1241.20 KiB, 313.55 KiB gzipped | 1242.28 KiB, 313.83 KiB gzipped |
| Vulnerabilities of `pnpm audit` | 0 | 0 |

How it was measured: `pnpm test` for the tests, `wrangler deploy --dry-run` for the bundle, and
`pnpm audit`, after `pnpm install --frozen-lockfile` on Node.js 26.14.0. The weight of a page
sums the sizes of the files it loads, raw and gzipped at level 9: its HTML, its stylesheets and
the fonts they name, and its modules with every module they import.

- Two devices play a game from the browser. Until the home page links to it
  ([#159](https://github.com/AIssoufi/connect-four/issues/159)), the host opens `/online/new` by
  its address.
- A seat lives in one browser: clearing the data of the site, or opening the link in another
  browser, loses it, as decision 0012 foresaw.
- A new path of the page needs its pattern in `worker/playPage.js`, and its test in
  `index.test.js`.
- The local page loads 2,881 more bytes, 853 gzipped: the board, the status, the player cards
  and the messages gained the options that the online page passes them.
- Screen 20 offers « Créer ma partie » alone until the page that joins by code exists
  ([#159](https://github.com/AIssoufi/connect-four/issues/159)). The rematch
  ([#160](https://github.com/AIssoufi/connect-four/issues/160)) and quitting a game
  ([#161](https://github.com/AIssoufi/connect-four/issues/161)) come later.
