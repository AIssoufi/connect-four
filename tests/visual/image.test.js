import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * The visual test runs in the Docker image of Playwright, in CI and on a computer, and the
 * browsers of an image only work with the version of Playwright that it was built for. These
 * tests keep the image of the CI, the image of `run-in-docker.sh` and `@playwright/test` on one
 * version.
 */

/** A reference to the image of Playwright: its version and its Ubuntu, such as `v1.65.2-noble`. */
const IMAGE_PATTERN = /mcr\.microsoft\.com\/playwright:v(?<version>[^\s'"-]+)-(?<ubuntu>[a-z]+)/g;

/** An exact version, as `--save-exact` writes it. */
const EXACT_VERSION_PATTERN = /^\d+\.\d+\.\d+$/;

/** The files that run the visual test in the image, from the root of the repository. */
const IMAGE_FILES = ['.github/workflows/ci.yml', 'tests/visual/run-in-docker.sh'];

/**
 * Reads a file of the repository.
 * @param {string} filePath - Its path from the root of the repository.
 * @returns {string} Its text.
 */
const readRepositoryFile = (filePath) => readFileSync(new URL(`../../${filePath}`, import.meta.url), 'utf8');

/**
 * Lists the references to the image of Playwright in a text.
 * @param {string} text - The text, such as a workflow.
 * @returns {{ version: string, ubuntu: string }[]} Each reference, in order.
 */
const readImages = (text) => [...String(text ?? '').matchAll(IMAGE_PATTERN)]
  .map(({ groups }) => ({ version: groups.version, ubuntu: groups.ubuntu }));

const packageJson = JSON.parse(readRepositoryFile('package.json'));
const playwrightVersion = packageJson.devDependencies['@playwright/test'];

describe('readImages', () => {
  it('reads the version and the Ubuntu of each reference', () => {
    const text = "image: mcr.microsoft.com/playwright:v1.65.2-noble\nIMAGE='mcr.microsoft.com/playwright:v1.64.0-jammy'";
    expect(readImages(text)).toEqual([
      { version: '1.65.2', ubuntu: 'noble' },
      { version: '1.64.0', ubuntu: 'jammy' },
    ]);
  });

  it('reads nothing from a text without the image, or from no text', () => {
    expect(readImages('image: node:26')).toEqual([]);
    expect(readImages('mcr.microsoft.com/playwright')).toEqual([]);
    expect(readImages(undefined)).toEqual([]);
  });
});

describe('the image of the visual test', () => {
  it('pins @playwright/test to an exact version', () => {
    expect(playwrightVersion).toMatch(EXACT_VERSION_PATTERN);
  });

  it.each(IMAGE_FILES)('takes, in %s, the image of the version of @playwright/test', (filePath) => {
    const images = readImages(readRepositoryFile(filePath));
    expect(images.length).toBeGreaterThan(0);
    images.forEach(({ version }) => expect(version).toBe(playwrightVersion));
  });

  it('runs on the same Ubuntu in CI and on a computer', () => {
    const ubuntus = IMAGE_FILES.flatMap((filePath) => readImages(readRepositoryFile(filePath)))
      .map(({ ubuntu }) => ubuntu);
    expect(new Set(ubuntus).size).toBe(1);
  });
});
