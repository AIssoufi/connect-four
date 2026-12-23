# Commit messages

[Back to Development](../development.md)

## Commit messages

Every new commit follows [Conventional Commits](https://www.conventionalcommits.org/). The commit
of a ticket names it in a trailer:

```text
feat: add a New game button

Refs: C4-14
Co-Authored-By: …
```

- The `Refs: C4-<n>` trailer is allowed, not required: a commit that belongs to no ticket, such
  as `docs: fix a typo`, has none. When there is one, it sits in the last paragraph, with no
  blank line before `Co-Authored-By:`.
- commitlint checks each commit in the `commit-msg` Git hook, and in the CI. The CI also checks
  the title of a pull request with the same rules, unless a bot opened it.
- Merge commits and the commits of Dependabot and release-please are not checked.
- `pnpm install` sets up the hooks with Husky. On a branch named after a ticket, such as `C4-20`,
  the `prepare-commit-msg` hook adds `Refs: C4-20` to a message that has no `Refs:` line yet.
