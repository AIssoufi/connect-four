import {
  describe, expect, it, vi,
} from 'vitest';
import { describeError, createErrorReporter } from './errorReport';

describe('describeError', () => {
  it('keeps the name, the message and the stack of an error', () => {
    const error = new TypeError('x is not a function');

    expect(describeError(error)).toEqual({
      name: 'TypeError',
      message: 'x is not a function',
      stack: error.stack,
    });
  });

  it('leaves out the other properties, which may hold a part of the request', () => {
    const error = Object.assign(new Error('Broken'), {
      url: '/online/K7M2QX',
      body: '{"nickname":"Ada"}',
      cause: new Error('198.51.100.7'),
    });

    expect(Object.keys(describeError(error))).toEqual(['name', 'message', 'stack']);
  });

  it('gives a null stack to an error without one', () => {
    const error = new Error('No stack');
    error.stack = undefined;

    expect(describeError(error)).toEqual({ name: 'Error', message: 'No stack', stack: null });
  });

  it.each([
    ['a string', 'Broken', 'Broken'],
    ['undefined', undefined, 'undefined'],
    ['null', null, 'null'],
    ['a number', 0, '0'],
  ])('describes %s that was thrown', (name, thrown, message) => {
    expect(describeError(thrown)).toEqual({ name: 'NonError', message, stack: null });
  });
});

describe('createErrorReporter', () => {
  it('writes the entry of the error, and keeps the Worker alive until then', async () => {
    const errorLog = { write: vi.fn(async () => {}) };
    const waitUntil = vi.fn();
    const error = new Error('Broken');

    createErrorReporter({ getErrorLog: () => errorLog, waitUntil })(error);

    expect(errorLog.write).toHaveBeenCalledExactlyOnceWith(describeError(error));
    expect(waitUntil).toHaveBeenCalledOnce();
    await expect(waitUntil.mock.calls[0][0]).resolves.toBeUndefined();
  });

  it.each([
    ['rejects', { write: async () => { throw new Error('No log'); } }],
    ['throws', { write: () => { throw new Error('No log'); } }],
    ['is missing', undefined],
  ])('stays silent when the log %s', async (name, errorLog) => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const waitUntil = vi.fn();

    createErrorReporter({ getErrorLog: () => errorLog, waitUntil })(new Error('Broken'));

    await expect(waitUntil.mock.calls[0][0]).resolves.toBeUndefined();
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
