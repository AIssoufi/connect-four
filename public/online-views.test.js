// @vitest-environment jsdom
import {
  beforeEach, describe, expect, it,
} from 'vitest';
import { LIVE_STATUSES, ONLINE_VIEWS } from './online-constants.js';
import { clearLiveStatuses, renderConnection, replaceView } from './online-views.js';

/** The pill of the header, the chip under the board and the status for screen readers. */
const CONNECTION_HTML = '<p id="connection-pill"><span class="connection-text"></span></p>'
  + '<p id="connection-chip"><span class="connection-text"></span></p>'
  + '<p id="invite-host-presence" class="presence"></p>'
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

  it('warns in the line of the host while their connection is lost, then no more', () => {
    const presenceElem = document.querySelector('#invite-host-presence');
    const players = { ...PLAYERS, yellow: null };

    renderConnection({ status: LIVE_STATUSES.live, you: 'red', players });
    expect(presenceElem.textContent).toBe('Toi · en ligne');
    expect(presenceElem.className).toBe('presence');

    renderConnection({ status: LIVE_STATUSES.reconnecting, you: 'red', players });
    expect(presenceElem.textContent).toBe('Toi · reconnexion…');
    expect(presenceElem.className).toBe('presence is-warning');

    renderConnection({ status: LIVE_STATUSES.live, you: 'red', players });
    expect(presenceElem.textContent).toBe('Toi · en ligne');
    expect(presenceElem.className).toBe('presence');
  });

  it('keeps the color of the host who is online while the opponent is away', () => {
    renderConnection({ status: LIVE_STATUSES.live, you: 'red', players: PLAYERS });

    const presenceElem = document.querySelector('#invite-host-presence');
    expect(presenceElem.classList.contains('is-warning')).toBe(false);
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

describe('replaceView', () => {
  beforeEach(() => {
    document.body.innerHTML = '<button type="button">Règles</button>'
      + '<main data-view-name="game"><h1>À toi de jouer</h1></main>'
      + '<main data-view-name="join" hidden><h1 id="join-title" tabindex="-1"></h1></main>'
      + '<main data-view-name="unavailable" hidden>'
      + '<h1 id="unavailable-title" tabindex="-1"></h1></main>';
    document.querySelector('button').focus();
  });

  it.each([
    [ONLINE_VIEWS.join, '#join-title'],
    [ONLINE_VIEWS.unavailable, '#unavailable-title'],
  ])('shows the view %s alone and focuses its title', (view, titleSelector) => {
    replaceView(view);

    const shownViews = [...document.querySelectorAll('[data-view-name]:not([hidden])')];
    expect(shownViews.map((viewElem) => viewElem.dataset.viewName)).toEqual([view]);
    expect(document.activeElement).toBe(document.querySelector(titleSelector));
  });

  it('leaves the focus alone for a view whose title takes none', () => {
    replaceView(ONLINE_VIEWS.game);

    expect(document.activeElement).toBe(document.querySelector('button'));
  });

  it('shows the view of a page without its title', () => {
    document.querySelector('#join-title').remove();

    replaceView(ONLINE_VIEWS.join);

    expect(document.querySelector('[data-view-name="join"]').hidden).toBe(false);
    expect(document.activeElement).toBe(document.querySelector('button'));
  });
});

describe('clearLiveStatuses', () => {
  it('empties the statuses of the connection and of the rematch, and no other', () => {
    document.body.innerHTML = '<p id="connection-status">Reconnexion…</p>'
      + '<p id="copy-status">Lien copié</p><p id="rematch-status">En attente de Karim…</p>';

    clearLiveStatuses();

    expect([...document.querySelectorAll('p')].map((elem) => elem.textContent))
      .toEqual(['', 'Lien copié', '']);
  });

  it('does nothing on a page without them', () => {
    document.body.innerHTML = '';

    expect(clearLiveStatuses).not.toThrow();
  });
});
