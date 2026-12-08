const { isBotCommit } = require('./scripts/commit-message/utils');

/**
 * Commitlint configuration of the commits and of the pull request titles: Conventional Commits.
 * A `Refs: C4-<n>` trailer naming a ticket is allowed, not required. Merge commits, which
 * commitlint ignores by default, and the commits of bots (Dependabot, release-please) are not
 * checked.
 */
module.exports = {
  extends: ['@commitlint/config-conventional'],
  ignores: [isBotCommit],
};
