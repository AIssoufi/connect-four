import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const HOST_MODULE = 'cloudflare:workers';
const RESTRICTED_SYNTAX_RULE = 'no-restricted-syntax';

const eslint = new ESLint({ cwd: import.meta.dirname });

/**
 * Lints a code with `eslint.config.js`, as if a file of the repository held it.
 * @param {object} params
 * @param {string} params.code - The code.
 * @param {string} params.filePath - The path of that file, from the root. It may not exist.
 * @returns {Promise<string[]>} The messages of `no-restricted-syntax`, the only rule read here.
 */
const lintSyntax = async ({ code, filePath }) => {
  const [{ messages }] = await eslint.lintText(code, { filePath });
  const parsingError = messages.find(({ fatal }) => fatal);
  if (parsingError) {
    throw new Error(parsingError.message);
  }

  return messages
    .filter(({ ruleId }) => ruleId === RESTRICTED_SYNTAX_RULE)
    .map(({ message }) => message);
};

describe('the modules of the host', () => {
  it.each([
    ['import', `import { DurableObject } from '${HOST_MODULE}';`],
    ['import without a name', `import '${HOST_MODULE}';`],
    ['export … from', `export { DurableObject } from '${HOST_MODULE}';`],
    ['export * from', `export * from '${HOST_MODULE}';`],
    ['import()', `const load = () => import('${HOST_MODULE}');`],
    ['require()', `const { env } = require('${HOST_MODULE}');`],
    ['another module of the host', "import { httpServerHandler } from 'cloudflare:node';"],
  ])('are refused in routes/, with where the code goes: %s', async (form, code) => {
    const messages = await lintSyntax({ code, filePath: 'routes/example.js' });

    expect(messages).toEqual([expect.stringContaining('put this code in worker/')]);
  });

  it.each([
    'app/example.js', 'public/example.js', 'scripts/example.mjs', 'example.js', 'index.test.js',
    'routes/worker/example.js', 'routes/index.js',
  ])('are refused in %s', async (filePath) => {
    const messages = await lintSyntax({ code: `import '${HOST_MODULE}';`, filePath });

    expect(messages).toHaveLength(1);
  });

  it.each(['index.js', 'worker/example.js', 'worker/folder/example.js'])(
    'are accepted in %s',
    async (filePath) => {
      expect(await lintSyntax({ code: `import '${HOST_MODULE}';`, filePath })).toEqual([]);
    },
  );

  it.each([
    ['a module of Node.js', "import 'node:http';"],
    ['a file whose name starts the same way', "import './cloudflare.js';"],
    ['a text that names the host', `const name = '${HOST_MODULE}';`],
  ])('are not mistaken for %s', async (name, code) => {
    expect(await lintSyntax({ code, filePath: 'routes/example.js' })).toEqual([]);
  });
});

describe('the other forbidden syntaxes', () => {
  it.each(['routes/example.js', 'worker/example.js', 'index.js'])(
    'are still refused in %s',
    async (filePath) => {
      const messages = await lintSyntax({ code: 'for (const key in {}) key.trim();', filePath });

      expect(messages).toEqual([expect.stringContaining('for...in')]);
    },
  );
});
