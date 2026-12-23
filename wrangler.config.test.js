import { describe, expect, it } from 'vitest';
import { unstable_readConfig as readConfig } from 'wrangler';

const config = readConfig({ config: './wrangler.jsonc' });

describe('wrangler.jsonc', () => {
  it.each([
    ['production', config.observability],
    ['the Previews', config.previews.observability],
  ])('keeps the errors of %s in the logs, without an entry for each request', (name, observability) => {
    expect(observability).toMatchObject({
      enabled: true,
      logs: { enabled: true, invocation_logs: false },
    });
  });
});
