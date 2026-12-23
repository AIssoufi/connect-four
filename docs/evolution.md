# Evolution

How the stack of the project changed, from its first commit, oldest step first, with the figures
measured before and after each step. Each step says how its figures were measured, and links
its record in [decisions/](decisions/), which gives the details.

The figures of the steps before 2026 were measured in 2026, on a copy of the old commit made
with `git archive`. Their vulnerabilities come from the advisories known on 2026-10-20, not from
those of the time. A figure that cannot be measured on an old commit says "not measured".

| Page | Steps | Read it when |
| --- | --- | --- |
| [The tooling](evolution/tooling.md) | ESLint 6, Vitest, the checks of a pull request, the commit messages, ESLint 10, pnpm | you change a tool, or the figures of its last change |
| [The API and its hosting](evolution/api-and-hosting.md) | Express 4, swagger-jsdoc, the Cloudflare Worker, the online games | you change the server, or where the site runs |
| [The pages](evolution/pages.md) | the page that explains the game, the page of online games, the home page and the page of a code, the computer, the privacy page and the footer, the game that a page finds again | you change the pages, or what they weigh |

A new step goes at the end of its page.
