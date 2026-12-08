import { describe, it, expect } from 'vitest';
import load from '@commitlint/load';
import lint from '@commitlint/lint';

const CO_AUTHOR = 'Co-Authored-By: Claude <noreply@anthropic.com>';
const DEPENDABOT_MESSAGE = [
  'build(deps): Bump the minor-and-patch group with 7 updates',
  '',
  'Bumps the minor-and-patch group with 7 updates.',
  '',
  '---',
  'updated-dependencies:',
  '- dependency-name: express',
  '  dependency-version: 4.22.3',
  '...',
  '',
  'Signed-off-by: dependabot[bot] <support@github.com>',
  '',
].join('\n');

/** Longest header and body line that config-conventional accepts, in characters. */
const MAX_LINE_LENGTH = 100;
const HEADER_PREFIX = 'feat: ';

/**
 * Builds a header of a given length, made of `feat: ` and a subject of `a`s.
 * @param {number} length - The length of the header, in characters.
 * @returns {string} The header.
 */
const headerOfLength = (length) => `${HEADER_PREFIX}${'a'.repeat(length - HEADER_PREFIX.length)}`;

/**
 * Lints a commit message, or the title of a pull request, with `commitlint.config.js`.
 * @param {string} message - The commit message or the title.
 * @returns {Promise<{ valid: boolean, errors: string[] }>} Whether the message passes, and the
 *   names of the rules it breaks.
 */
const lintMessage = async (message) => {
  const config = await load({}, { cwd: __dirname, file: 'commitlint.config.js' });
  const { valid, errors } = await lint(message, config.rules, {
    plugins: config.plugins,
    ignores: config.ignores,
    defaultIgnores: config.defaultIgnores,
    parserOpts: (config.parserPreset || {}).parserOpts,
  });

  return { valid, errors: errors.map(({ name }) => name) };
};

describe('commitlint configuration', () => {
  it.each([
    ['a header alone', 'docs: fix a typo'],
    ['a header and a newline', 'docs: fix a typo\n'],
    ['no Refs trailer', `feat: add a hook\n\nA body.\n\n${CO_AUTHOR}\n`],
    ['a Refs trailer', 'feat: add a hook\n\nRefs: C4-20\n'],
    ['Refs directly above Co-Authored-By', `feat(ci): add a job\n\nA body.\n\nRefs: C4-20\n${CO_AUTHOR}\n`],
    ['an older Refs above a blank line', `fix: x\n\nRefs: C4-3\n\n${CO_AUTHOR}\n`],
    ['a Refs trailer that names no ticket', 'feat: add a hook\n\nRefs: #20\n'],
    ['a breaking change', 'feat!: drop Node.js 20\n'],
    ['a header of 100 characters', headerOfLength(MAX_LINE_LENGTH)],
    ['a body line of 100 characters', `feat: x\n\n${'a'.repeat(MAX_LINE_LENGTH)}\n`],
  ])('accepts a commit with %s', async (_label, message) => {
    expect(await lintMessage(message)).toEqual({ valid: true, errors: [] });
  });

  it.each([
    ['no type', 'add a hook\n', ['subject-empty', 'type-empty']],
    ['no type, above a Refs trailer', 'add a hook\n\nRefs: C4-20\n', ['subject-empty', 'type-empty']],
    ['an unknown type', 'feature: add a hook\n', ['type-enum']],
    ['a capitalized subject', 'feat: Add a hook\n', ['subject-case']],
    ['a missing subject', 'feat:', ['subject-empty', 'type-empty']],
    ['a full stop after the subject', 'feat: add a hook.', ['subject-full-stop']],
    ['a header of 101 characters', headerOfLength(MAX_LINE_LENGTH + 1), ['header-max-length']],
    ['a body line of 101 characters', `feat: x\n\n${'a'.repeat(MAX_LINE_LENGTH + 1)}\n`, ['body-max-line-length']],
  ])('refuses a commit with %s', async (_label, message, errors) => {
    expect(await lintMessage(message)).toEqual({ valid: false, errors });
  });

  it.each([
    ['a Dependabot commit', DEPENDABOT_MESSAGE],
    ['a release-please commit', 'chore(master): release 1.1.0\n'],
    ['a merge commit of a pull request', 'Merge pull request #22 from AIssoufi/C4-12\n\nci: x\n'],
    ['a merge commit of a branch', 'Merge branch \'master\' into C4-20\n'],
  ])('lets %s pass', async (_label, message) => {
    expect(await lintMessage(message)).toEqual({ valid: true, errors: [] });
  });
});

describe('commitlint configuration, on the title of a pull request', () => {
  it.each([
    'feat: stop requiring a ticket reference in commit messages',
    'ci(deps): bump the github-actions group',
  ])('accepts %s', async (title) => {
    expect(await lintMessage(title)).toEqual({ valid: true, errors: [] });
  });

  it.each([
    ['no type', 'Enforce Conventional Commits', ['subject-empty', 'type-empty']],
    ['a capitalized subject', 'feat: Enforce Conventional Commits', ['subject-case']],
    ['a missing subject', 'feat:', ['subject-empty', 'type-empty']],
  ])('refuses a title with %s', async (_label, title, errors) => {
    expect(await lintMessage(title)).toEqual({ valid: false, errors });
  });
});
