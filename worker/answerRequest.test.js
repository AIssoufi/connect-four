import {
  describe, expect, it, vi,
} from 'vitest';
import answerRequest from './answerRequest';

describe('answerRequest', () => {
  it('gives the answer as is, and reports nothing', async () => {
    const response = new Response('ok');
    const reportError = vi.fn();

    expect(await answerRequest({ answer: async () => response, reportError })).toBe(response);
    expect(reportError).not.toHaveBeenCalled();
  });

  it.each([
    ['rejects', async () => { throw new Error('Secret details'); }],
    ['throws', () => { throw new Error('Secret details'); }],
  ])('answers 500 without the details when the answer %s, and reports the error', async (name, answer) => {
    const reportError = vi.fn();

    const response = await answerRequest({ answer, reportError });

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ message: 'Server error.' });
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(response.headers.get('Strict-Transport-Security')).toBe('max-age=31536000');
    expect(reportError).toHaveBeenCalledExactlyOnceWith(new Error('Secret details'));
  });
});
