# Connect Four

A Connect Four game in French, played in the browser on one screen, online or against the computer,
at <https://connect-four.issoufi.fr>. Express 5 on a Cloudflare Worker with Durable Objects, plain
HTML, CSS and JavaScript with no build, tests with Vitest.

## Never

- Never merge into `master` what is not ready for the players: Cloudflare deploys each merge at
  once, so a merge is a release.
- Never run `pnpm run deploy` unless the owner asks: it replaces the live site with your working
  copy.
- Never put the seat key of an online game in a URL or a log: whoever has it plays in the place of
  the player.
- Never run `scripts/live-check.sh` in a loop on the live site: each full run starts a game there,
  which counts against its rate limit.
- Never switch off a check, nor add an exception to one, that the owner did not ask for: they keep
  the site and its design the same.

## Rules

- Nothing new in the design without the designer: no value, token, component, state or text that
  the design system and the mockups do not hold. Build with the nearest one that exists, and open a
  deviation. Both are private artifacts, `design-system` and `maquettes`: only the designer changes
  them, and the repository keeps no copy.
- Keep `public/api/v1/openapi.yaml` in step with the routes, and `docs/online-protocol.md` with the
  live messages, in the same pull request: the tests compare only the error codes.
- A change of tool or of architecture adds its record in `docs/decisions/` and its step in the
  pages of `docs/evolution.md`, in the same pull request.
- `README.md`, `docs/features.md` and `docs/architecture.md` keep the sections that the owner gave
  them. Update what a section says; a new section is a ticket that the owner asks for.
- The visual test runs in the CI alone, whose artifact `visual-differences` gives the new captures.
  A ticket that changes a capture says so in a deviation that does not block the merge.

## Read before

- Installing, starting, testing or taking a screenshot of the site: the skill `run-connect-four`
  (`.claude/skills/run-connect-four/SKILL.md`).
- Looking for the file to change, or adding one: `docs/development/files.md`.
- Changing what a player sees, reads or does: `docs/ai-workflow/design.md` and
  `docs/development/playing.md`.
- Changing the online game: `docs/online-play.md` and `docs/online-protocol.md`.
- Changing the API: `docs/api.md`. The computer player: `docs/computer-player.md`.
- Changing `wrangler.jsonc`, the logs or the hosting: `docs/deployment.md`.
- Changing how the pieces fit together: `docs/architecture.md`, and the reasons in
  `docs/decisions/`.
- Anything else on the tests, the CI, the live site or the commits: the index
  `docs/development.md`.
- Opening a pull request, or merging one: `docs/ai-workflow/ticket-lifecycle.md` and
  `docs/ai-workflow/checks.md`.
