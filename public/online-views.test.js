// @vitest-environment jsdom
import {
  beforeEach, describe, expect, it,
} from 'vitest';
import { LIVE_STATUSES } from './online-constants.js';
import { renderConnection } from './online-views.js';

/** The pill of the header, the chip under the board and the status for screen readers. */
const CONNECTION_HTML = '<p id="connection-pill"><span class="connection-text"></span></p>'
  + '<p id="connection-chip"><span class="connection-text"></span></p>'
  + '<p id="connection-status"></p>';

/** The players of a game, the guest away. */
const PLAYERS = {
  red: { nickname: 'Issoufi', online: true },
  yellow: { nickname: 'Karim', online: false },
};

/**
 * @param {ParentNode} root - Where the connection shows.
 * @returns {{ pill: string, chip: string, status: string, isWarning: boolean }} Its texts, and
 *   whether the pill warns.
 */
const readConnection = (root) => ({
  pill: root.querySelector('#connection-pill .connection-text').textContent,
  chip: root.querySelector('#connection-chip .connection-text').textContent,
  status: root.querySelector('#connection-status').textContent,
  isWarning: root.querySelector('#connection-pill').classList.contains('is-warning'),
});

beforeEach(() => {
  document.body.innerHTML = CONNECTION_HTML;
});

describe('renderConnection', () => {
  it('shows the connection in the pill, the chip and the status of the page', () => {
    renderConnection({ status: LIVE_STATUSES.live, you: 'red', players: PLAYERS });

    expect(readConnection(document)).toEqual({
      pill: 'Karim hors ligne',
      chip: 'Karim est hors ligne',
      status: 'Karim est hors ligne',
      isWarning: true,
    });
  });

  it('shows it only in the part of the page that it is given', () => {
    const boxElem = document.createElement('div');
    boxElem.innerHTML = CONNECTION_HTML;

    renderConnection({
      status: LIVE_STATUSES.live, you: 'red', players: PLAYERS, root: boxElem,
    });

    expect(readConnection(boxElem).pill).toBe('Karim hors ligne');
    expect(readConnection(document)).toEqual({
      pill: '', chip: '', status: '', isWarning: false,
    });
  });

  it('shows the pill alone in a part without the chip and the status', () => {
    const boxElem = document.createElement('div');
    boxElem.innerHTML = '<p id="connection-pill"><span class="connection-text"></span></p>';

    renderConnection({
      status: LIVE_STATUSES.live,
      you: 'red',
      players: { ...PLAYERS, yellow: { online: true } },
      root: boxElem,
    });

    expect(boxElem.textContent).toBe('En direct');
  });
});
