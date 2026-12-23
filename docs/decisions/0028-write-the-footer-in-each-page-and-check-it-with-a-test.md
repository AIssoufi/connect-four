# 0028. Write the footer in each page and check it with a test

- Date: 2026-12-23
- Status: Accepted

## Context

« Confidentialité » must be reachable from every page, and from every state of an online game
([#276](https://github.com/AIssoufi/connect-four/issues/276)). The design puts it in a footer, the
same on every page ([#281](https://github.com/AIssoufi/connect-four/issues/281)), which the legal
notice joins later ([#278](https://github.com/AIssoufi/connect-four/issues/278)). Nine files need
it: the eight pages of `public/` and the page that the Worker answers for an unknown address
(`routes/notFoundPage.js`).

The site has no build step and no templates (decision 0010). The header, which pages also share, is
filled by a script (decision 0022), so it stays empty without scripts. The privacy page must show
its whole text without them, and so must the way to it.

## Decision

- Each page holds the whole footer in its HTML: `<footer class="site-footer">`, last in the page,
  with a `<nav>` named « Informations légales » and its links. `public/style.css` styles it.
- It sits outside the views of a page that has several, so the online page shows it while it loads,
  invites, plays and ends. The page that is open marks its own link with `aria-current="page"`.
- The links are plain links in the same tab. An online game keeps its seat in `localStorage`, so
  Back finds the game again.
- The board keeps its size: the footer takes its 60 px under it, at the bottom of a short page and
  below the fold of a tall one.
- `public/footer.test.js` reads every HTML page of `public/` and the page not found, and fails on a
  page without the footer, with other links or another order, or that hides it.

## Alternatives considered

- **A module that fills it, as the header**: one copy, but no link without scripts, and a footer
  that appears after the page. The header has icons, items that change with the page and controls to
  wire; the footer has five lines that never change.
- **The Worker writes it with `HTMLRewriter`**: Cloudflare serves the files of `public/` before the
  Worker runs, so every page would have to go through it (the reason of decision 0022).
- **A link in the header**: its row is full on a phone, and the header is for the game.
- **A smaller board, to keep the footer above the fold**: the board is what people come for.

## Consequences

- A new link is written nine times. The test names each page that lacks it, so none is forgotten.
- The footer shows without scripts and does not move the page when they run.
- A page that did not scroll may now scroll by up to 60 px, such as the local game on a laptop.
- Every approved capture of the visual test changes once.
