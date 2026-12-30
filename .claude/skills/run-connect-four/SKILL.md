---
name: run-connect-four
description: Installs, starts, plays, checks and stops the connect-four site (Cloudflare Worker, API and pages) on the local machine, with commands to paste. Use before running, testing or taking a screenshot of connect-four, before the first command in a new worktree or a cloud session, and when a local server, a browser or a check fails.
---

# Run connect-four

Run every command from the root of the repository. Choose one `PORT` and set it in every block: the
shell of an agent forgets it between two calls. Logs go in `.wrangler/`, which Git ignores.

## 1. Before the first start

- Node.js 26 (`.nvmrc`), the version of the CI and the only one supported. Without nvm, put the
  `bin` folder of any Node.js 26 first in `PATH`.
- pnpm: any version switches by itself to the one of `packageManager` in `package.json`. Without
  pnpm: `npm install --global "$(node -p 'require("./package.json").packageManager')"`.

```sh
pnpm install --frozen-lockfile
```

It also sets up the Git hooks. The site needs no build, no variable, no secret and no account.

## 2. Start

Several worktrees run at once on one machine, so take a port of your own. In a Worktrunk worktree,
`wt step eval '{{ branch | hash_port }}'` prints the port of its branch, and fails without a branch.
Elsewhere, take 8787, or any port for which `lsof -i "tcp:$PORT" -sTCP:LISTEN` prints nothing.
Leave 8799 to the visual test.

Start in the background and wait. The site is ready when this prints
`Ready on http://localhost:<port>`, after about 5 seconds:

```sh
PORT=8787
mkdir -p .wrangler
WRANGLER_SEND_METRICS=false nohup pnpm dev --port "$PORT" > .wrangler/dev.log 2>&1 < /dev/null &
for i in $(seq 60); do sleep 1; grep -aE 'Ready on|ERROR' .wrangler/dev.log && break; done
```

When it prints an error or nothing, `.wrangler/dev.log` says why (section 6). A change of a file of
the site or of the Worker is served without a new start.

| Path | What it shows |
| --- | --- |
| `/` | The home page and its three ways to play |
| `/local` | A game on one screen |
| `/computer?level=facile&first=me` | A game against the computer: `facile`, `moyen` or `difficile` |
| `/online/new` | A new online game, whose address becomes `/p/{code}` |
| `/code` | The field that takes the code of an online game |
| `/design` | Every component in each of its states |
| `/privacy` | What the site keeps, linked from the bottom of every page |
| `/legal-notice` | Who publishes the site and who hosts it, linked from the same place |
| `/api/v1/` | The docs of the API |

## 3. Play a move

Through the API, with `curl` and `jq`. The answer is the game, with a `"red"` in its last row:

```sh
PORT=8787
id=$(curl -s -X POST "http://localhost:$PORT/game" | jq -r .id)
curl -s -X POST "http://localhost:$PORT/game/$id/play" -H 'Content-Type: application/json' \
  -d '{"playerId":"red","column":4}'
```

In a headless browser, with `playwright-cli`. It writes its files in the current folder, so run it
from a temporary one, and give the session a name of your own, such as the ticket. This prints that
folder, then `Rouge a joué en colonne 4.`, and leaves `move.png` in the folder:

```sh
PORT=8787
(    # a subshell: the next block still runs from the repository
  cd "$(mktemp -d)" && pwd
  playwright-cli -s=my-ticket open --browser=chromium "http://localhost:$PORT/local"
  playwright-cli -s=my-ticket run-code "async page => {
    await page.getByRole('button', { name: /colonne 4/i }).first().click();
    const played = page.getByText('Rouge a joué en colonne 4.');
    await played.waitFor();
    return played.innerText();
  }"
  playwright-cli -s=my-ticket screenshot --filename=move.png
  playwright-cli -s=my-ticket close
)
```

- **An online game** needs two sessions, each with its own `-s=<name>`: the first opens
  `/online/new`, and the second the address `/p/{code}` that the first one then shows.
- **The games** live in `.wrangler/state/`: to forget them, stop the site and delete that folder.

## 4. Check a change

Run what the change touches, and leave the whole of it to the CI, which runs everything on each push
([why](../../../docs/ai-workflow/checks.md#targeted-locally-in-full-in-ci)):

```sh
pnpm exec eslint --max-warnings 0 <files>       # JavaScript; it checks the layout too
pnpm exec stylelint --max-warnings 0 <files>    # style sheets of public/
pnpm lint:api                                   # after a change of public/api/v1/openapi.yaml
pnpm vitest related --run <changed files>       # the tests that import these files
pnpm vitest run app/engine.test.js              # one test file alone; add -t '<name>' for one test
```

The three lints print no problem and exit 0 when all is well. Leave `package.json` and
`vitest.config.mjs` out of `related`: every test relates to them. There is no typecheck and no
formatter. `scripts/live-check.sh "http://localhost:$PORT"` checks each page, each file and a first
move on the site that you started.

What the CI runs on a pull request:

| Job | Command |
| --- | --- |
| `Lint and test`, required | `pnpm install --frozen-lockfile` |
| | `pnpm audit --audit-level moderate` |
| | `pnpm lint`: `lint:js`, `lint:css` and `lint:api` |
| | `pnpm test` |
| `Visual test`, required | `pnpm test:visual`, in the Docker image of Playwright. On a computer with Docker: `pnpm test:visual:docker` |
| `Check the commit messages and the title` | `pnpm exec commitlint --from origin/master --to HEAD --verbose` |
| | `echo '<title of the pull request>' \| pnpm exec commitlint --verbose` |

On the server of the sessions, a whole `pnpm lint` or `pnpm test` goes through
`~/.claude/skills/verify-and-merge/scripts/heavy.sh <command>`, and the visual test never runs.

## 5. Stop

This stops the site of this worktree and its children, and no other, then prints `stopped`:

```sh
kill $(pgrep -f "$PWD/node_modules/.*wrangler.* dev")
for i in $(seq 10); do sleep 1; pgrep -f "$PWD/node_modules/" || { echo stopped; break; }; done
```

It prints the PIDs that still end, one second after the other. If some stay, see what they are with
`ps -eo pid,command | grep -F "$PWD/node_modules"`. Close the browser sessions that you opened too:
`playwright-cli -s=<name> close`.

## 6. Known failures

| What you see | Cause | Fix |
| --- | --- | --- |
| `Address already in use` | Another server holds the `--port` that you gave | Take another port. If the server is yours, stop it (section 5) |
| `Ready on` with another port than 8787 | Without `--port`, `wrangler dev` takes the next free port | Use the port of that line, or give `--port` |
| `Command failed with exit code 143` at the end of `dev.log` | The stop itself | Nothing |
| Processes stay after a `kill` of the PID that listens on the port | That PID is `workerd`, a child: `wrangler` lives on | Stop `wrangler` (section 5) |
| `429` and `too_many_starts` | A network starts, creates or joins 20 games a minute, locally too | Wait one minute, and start no game in a loop |
| `Chromium distribution 'chrome' is not found` | `playwright-cli` looks for Google Chrome by default | `open --browser=chromium` |
| `vitest related` runs every test | `package.json` or `vitest.config.mjs` is in the list | Leave them out |
| The `Visual test` job fails | A page no longer looks like its approved capture | [Run the visual test](../../../docs/development/visual-test.md#run-the-visual-test) says how to take the new capture from the CI |
| A commit is refused | commitlint: the message breaks Conventional Commits | [Commit messages](../../../docs/development/commit-messages.md#commit-messages) |
