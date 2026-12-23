# 0027. License the code under PolyForm Strict

- Date: 2026-12-23
- Status: Accepted

## Context

`package.json` has said `ISC` since the first commit, in 2019, and `LICENSE` has held the text of
that license since 2026-10-24. ISC lets anybody change the code, publish it again and sell it,
provided that they keep the copyright notice.

The owner wants people to read the code, download it and run it for a noncommercial purpose, and
nothing else. On 2026-12-22 he chose one license for all his public repositories
([#283](https://github.com/AIssoufi/connect-four/issues/283)).

## Decision

The code goes from ISC to the
[PolyForm Strict License 1.0.0](https://polyformproject.org/licenses/strict/1.0.0):

- `LICENSE` holds the official text word for word, under the copyright line. A changed text would
  no longer be this license.
- `package.json` says `SEE LICENSE IN LICENSE`, the form that npm gives to a license without an
  SPDX identifier.
- `public/api/v1/openapi.yaml` gives the name and the address of the license, which the page of
  the API shows.
- The README says what is allowed, what is not, and what belongs to others and keeps its own
  license: the fonts and the dependencies.

## Alternatives considered

- **Keep ISC**, or another license of the same kind, such as MIT: it allows the resale that the
  owner refuses.
- **PolyForm Noncommercial 1.0.0**, of the same family: it forbids the commercial uses, but lets
  anybody change the code and publish it again.
- **No license**: every right stays reserved, so nobody may count on being allowed to run the
  code.

## Consequences

- What was already published stays under ISC: whoever took the code from a commit made before
  this change keeps the rights that ISC gave them on that version. The history of Git is not
  rewritten.
- The [terms of GitHub][github-terms] apply beside the license: as long as the repository is
  public, the users of GitHub may view it and fork it there. Only a private repository would
  prevent it.
- The project is not open source, and no text may call it so.
- A file that comes from somebody else needs its license beside it, or its origin in the README.

[github-terms]: https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#5-license-grant-to-other-users
