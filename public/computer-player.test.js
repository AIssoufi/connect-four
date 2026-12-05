// @vitest-environment jsdom
import {
  beforeEach, describe, expect, it, vi,
} from 'vitest';
import { COMPUTER_LEVELS } from './computer-constants.js';
import { createComputerPlayer } from './computer-player.js';
import { FakeWorker } from './test-utils/fake-worker.js';

/** An empty board of the API, 6 rows of 7 cells. */
const EMPTY_BOARD = Array.from({ length: 6 }, () => Array(7).fill(0));

/** A request of a search: the board, the color of the computer and the id of its level. */
const REQUEST = { board: EMPTY_BOARD, player: 'yellow', level: 'medium' };

/** @returns {FakeWorker} A new fake worker, as the page starts one. */
const createWorker = () => new FakeWorker('/computer-worker.js', { type: 'module' });

/** Lets the promises that wait run. */
const settle = () => new Promise((resolve) => {
  setTimeout(resolve);
});

beforeEach(() => {
  FakeWorker.reset();
});

describe('createComputerPlayer', () => {
  it('sends the board, the color and the search of the level to the worker', async () => {
    const player = createComputerPlayer({ createWorker });
    const column = player.chooseColumn(REQUEST);
    FakeWorker.last.answer(3);

    await expect(column).resolves.toBe(3);
    expect(FakeWorker.last.messages).toEqual([{
      id: 1, board: EMPTY_BOARD, player: 'yellow', level: COMPUTER_LEVELS.medium,
    }]);
  });

  it('starts the worker once, for every search', async () => {
    const player = createComputerPlayer({ createWorker });
    const first = player.chooseColumn(REQUEST);
    FakeWorker.last.answer(3);
    await first;
    const second = player.chooseColumn(REQUEST);
    FakeWorker.last.answer(2);

    await expect(second).resolves.toBe(2);
    expect(FakeWorker.instances).toHaveLength(1);
    expect(FakeWorker.last.messages.map((message) => message.id)).toEqual([1, 2]);
  });

  it('drops the search under way when another one starts', async () => {
    const player = createComputerPlayer({ createWorker });
    const first = player.chooseColumn(REQUEST);
    const second = player.chooseColumn(REQUEST);
    FakeWorker.last.dispatchEvent(new MessageEvent('message', { data: { id: 1, column: 6 } }));
    FakeWorker.last.answer(4);

    await expect(first).resolves.toBeNull();
    await expect(second).resolves.toBe(4);
  });

  it('stops the worker, whose late answer never plays, and starts a new one next time', async () => {
    const player = createComputerPlayer({ createWorker });
    const column = player.chooseColumn(REQUEST);
    const stoppedWorker = FakeWorker.last;
    player.stop();
    stoppedWorker.answer(5);

    await expect(column).resolves.toBeNull();
    expect(stoppedWorker.isTerminated).toBe(true);

    const nextColumn = player.chooseColumn(REQUEST);
    expect(FakeWorker.instances).toHaveLength(2);
    FakeWorker.last.answer(1);
    await expect(nextColumn).resolves.toBe(1);
  });

  it.each([
    ['no column', null],
    ['a column that is no integer', 2.5],
    ['no number', '3'],
  ])('gives null for an answer with %s', async (name, answer) => {
    const player = createComputerPlayer({ createWorker });
    const column = player.chooseColumn(REQUEST);
    FakeWorker.last.answer(answer);

    await expect(column).resolves.toBeNull();
  });

  it.each([undefined, 'expert', 'toString'])('searches nothing at the level %s', async (level) => {
    const player = createComputerPlayer({ createWorker });

    await expect(player.chooseColumn({ ...REQUEST, level })).resolves.toBeNull();
    expect(FakeWorker.instances).toHaveLength(0);
  });

  it('searches in the page when the browser refuses the worker', async () => {
    const search = vi.fn(async () => 6);
    const player = createComputerPlayer({
      createWorker: () => { throw new Error('refused'); },
      search,
    });

    await expect(player.chooseColumn(REQUEST)).resolves.toBe(6);
    expect(search).toHaveBeenCalledWith({
      board: EMPTY_BOARD, player: 'yellow', level: COMPUTER_LEVELS.medium,
    });
  });

  it('searches in the page once the worker fails, and never starts it again', async () => {
    const search = vi.fn(async () => 0);
    const player = createComputerPlayer({ createWorker, search });
    const column = player.chooseColumn(REQUEST);
    FakeWorker.last.fail();

    await expect(column).resolves.toBe(0);
    expect(FakeWorker.last.isTerminated).toBe(true);

    await expect(player.chooseColumn(REQUEST)).resolves.toBe(0);
    expect(FakeWorker.instances).toHaveLength(1);
    expect(search).toHaveBeenCalledTimes(2);
  });

  it('drops a search in the page that stop ended', async () => {
    let finishSearch;
    const search = () => new Promise((resolve) => {
      finishSearch = resolve;
    });
    const player = createComputerPlayer({
      createWorker: () => { throw new Error('refused'); },
      search,
    });
    const column = player.chooseColumn(REQUEST);
    player.stop();
    finishSearch(3);
    await settle();

    await expect(column).resolves.toBeNull();
  });

  it('searches in the page with the real search when the page has no Worker', async () => {
    const player = createComputerPlayer({
      createWorker: () => { throw new ReferenceError('Worker is not defined'); },
    });

    expect([0, 1, 2, 3, 4, 5, 6]).toContain(await player.chooseColumn(REQUEST));
  });
});
