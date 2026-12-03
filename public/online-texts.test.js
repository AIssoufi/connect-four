import { describe, expect, it } from 'vitest';
import {
  getCodeLabel, getConnectionTexts, getInviteLink, getJoinTexts, getOnlinePlayerCardTexts,
  getOnlineStatusText, getOpponentAimText, getOpponentLeftTitle, getOpponentSeat, getSeatName,
  getShownLink, getTouchAimHint, isSeatOnline,
} from './online-texts.js';

const PLAYERS = {
  red: { nickname: 'Issoufi', online: true },
  yellow: { nickname: 'Karim', online: true },
};

const NAMELESS_PLAYERS = {
  red: { nickname: null, online: true },
  yellow: { nickname: null, online: false },
};

/** A game where red played once: yellow plays next. */
const PLAYING_GAME = {
  players: ['red', 'yellow'],
  lastPlayerWhoPlayed: 'red',
  winner: 'no winner',
  state: 'playing',
  board: [[0, 0], ['red', 0]],
};

describe('getOpponentSeat', () => {
  it.each([
    ['red', 'yellow'], ['yellow', 'red'], ['green', null], [undefined, null],
  ])('gives the opponent of %s: %s', (seat, expected) => {
    expect(getOpponentSeat(seat)).toBe(expected);
  });
});

describe('isSeatOnline', () => {
  it.each([
    ['an online player', PLAYERS, 'red', true],
    ['an offline player', NAMELESS_PLAYERS, 'yellow', false],
    ['a free seat', { red: PLAYERS.red, yellow: null }, 'yellow', false],
    ['no players', undefined, 'red', false],
    ['a presence that is no boolean', { red: { online: 'yes' } }, 'red', false],
  ])('reads %s', (_case, players, seat, expected) => {
    expect(isSeatOnline({ players, seat })).toBe(expected);
  });
});

describe('getSeatName', () => {
  it.each([
    ['a nickname', PLAYERS, 'yellow', 'Karim'],
    ['the color of a player without a nickname', NAMELESS_PLAYERS, 'red', 'Rouge'],
    ['the color of a free seat', { red: PLAYERS.red, yellow: null }, 'yellow', 'Jaune'],
    ['the color of an empty nickname', { red: { nickname: '' } }, 'red', 'Rouge'],
    ['nothing for an unknown seat', PLAYERS, 'green', ''],
    ['the color without players', undefined, 'red', 'Rouge'],
  ])('gives %s', (_case, players, seat, expected) => {
    expect(getSeatName({ players, seat })).toBe(expected);
  });
});

describe('getOnlineStatusText', () => {
  it('tells the player that it is their turn', () => {
    expect(getOnlineStatusText({ game: PLAYING_GAME, you: 'yellow', players: PLAYERS }))
      .toBe('À toi de jouer');
  });

  it('names the opponent who thinks', () => {
    expect(getOnlineStatusText({ game: PLAYING_GAME, you: 'red', players: PLAYERS }))
      .toBe('Karim réfléchit');
  });

  it('waits for the opponent while they are offline', () => {
    const players = { ...PLAYERS, yellow: { nickname: 'Karim', online: false } };

    expect(getOnlineStatusText({ game: PLAYING_GAME, you: 'red', players }))
      .toBe('En attente de Karim');
  });

  it('names an opponent without a nickname by their color', () => {
    expect(getOnlineStatusText({ game: PLAYING_GAME, you: 'red', players: NAMELESS_PLAYERS }))
      .toBe('En attente de Jaune');
  });

  it.each([
    ['red', 'Tu as gagné'],
    ['yellow', 'Issoufi a gagné'],
  ])('tells %s the result of a win of red', (you, expected) => {
    const game = { ...PLAYING_GAME, state: 'won', winner: 'red' };

    expect(getOnlineStatusText({ game, you, players: PLAYERS })).toBe(expected);
  });

  it('tells a draw', () => {
    expect(getOnlineStatusText({ game: { ...PLAYING_GAME, state: 'draw' }, you: 'red', players: PLAYERS }))
      .toBe('Match nul');
  });

  it.each([
    ['an unknown state', { ...PLAYING_GAME, state: 'paused' }],
    ['no game', undefined],
    ['an unknown winner', { ...PLAYING_GAME, state: 'won', winner: 'green' }],
    ['an unknown next player', { ...PLAYING_GAME, players: ['blue', 'green'] }],
  ])('says nothing for %s', (_case, game) => {
    expect(getOnlineStatusText({ game, you: 'red', players: PLAYERS })).toBe('');
  });
});

describe('getOnlinePlayerCardTexts', () => {
  it('writes the card of the player, on their turn', () => {
    expect(getOnlinePlayerCardTexts({
      seat: 'yellow', you: 'yellow', players: PLAYERS, tokensLeft: 18, isTurn: true,
    })).toEqual({
      name: 'Karim',
      label: 'Karim, toi, jaune, à ton tour',
      pill: 'À toi',
      tokens: 'Toi · 18 jetons',
      chipLine: 'À toi',
      presence: 'En ligne',
      isYou: true,
      isOnline: true,
    });
  });

  it('writes the card of the opponent, on their turn', () => {
    expect(getOnlinePlayerCardTexts({
      seat: 'yellow', you: 'red', players: PLAYERS, tokensLeft: 18, isTurn: true,
    })).toMatchObject({
      label: 'Karim, jaune, à son tour, en ligne',
      pill: 'Son tour',
      tokens: '18 jetons',
      chipLine: 'Son tour',
      isYou: false,
    });
  });

  it('shows the presence of a player who does not play next', () => {
    expect(getOnlinePlayerCardTexts({
      seat: 'yellow', you: 'red', players: NAMELESS_PLAYERS, tokensLeft: 1,
    })).toMatchObject({
      name: 'Jaune',
      label: 'Jaune, jaune, hors ligne',
      pill: '',
      tokens: '1 jeton',
      chipLine: 'Hors ligne',
      presence: 'Hors ligne',
      isOnline: false,
    });
  });

  it('names the winner', () => {
    expect(getOnlinePlayerCardTexts({
      seat: 'red', you: 'red', players: PLAYERS, tokensLeft: 17, isWinner: true,
    })).toMatchObject({ label: 'Issoufi, toi, rouge, gagnant', pill: 'Gagnant' });
  });

  it.each([
    ['an unknown seat', 'green'],
    ['no seat', undefined],
  ])('writes nothing for %s', (_case, seat) => {
    expect(getOnlinePlayerCardTexts({
      seat, you: 'red', players: PLAYERS, tokensLeft: 3,
    })).toMatchObject({ name: '', label: '', chipLine: '' });
  });
});

describe('getConnectionTexts', () => {
  it('says that the page connects', () => {
    expect(getConnectionTexts({ status: 'connecting', you: 'red', players: PLAYERS }))
      .toEqual({ pill: 'Connexion à la partie…', chip: 'Connexion à la partie…', isWarning: false });
  });

  it.each(['reconnecting', 'closed', undefined])('says that the page reconnects while %s', (status) => {
    expect(getConnectionTexts({ status, you: 'red', players: PLAYERS }))
      .toEqual({ pill: 'Reconnexion…', chip: 'Reconnexion…', isWarning: true });
  });

  it('names the opponent once both are live', () => {
    expect(getConnectionTexts({ status: 'live', you: 'yellow', players: PLAYERS }))
      .toEqual({ pill: 'En direct', chip: 'Connecté en direct avec Issoufi', isWarning: false });
  });

  it('says that the page is live before the guest comes', () => {
    expect(getConnectionTexts({ status: 'live', you: 'red', players: { red: PLAYERS.red, yellow: null } }))
      .toEqual({ pill: 'En direct', chip: 'En direct', isWarning: false });
  });

  it('warns that the opponent is offline', () => {
    expect(getConnectionTexts({ status: 'live', you: 'red', players: NAMELESS_PLAYERS }))
      .toEqual({ pill: 'Connexion interrompue', chip: 'Jaune est hors ligne', isWarning: true });
  });
});

describe('getOpponentAimText and getTouchAimHint', () => {
  it('names the opponent and the column they aim at', () => {
    expect(getOpponentAimText({ players: PLAYERS, seat: 'yellow', columnIndex: 2 }))
      .toBe('Karim vise la colonne 3');
  });

  it.each([null, undefined, 1.5, '2'])('writes nothing for the column %s', (columnIndex) => {
    expect(getOpponentAimText({ players: PLAYERS, seat: 'yellow', columnIndex })).toBe('');
  });

  it('tells the player to tap the column again', () => {
    expect(getTouchAimHint(2)).toBe('Touche encore la colonne 3 pour lâcher ton jeton.');
  });
});

describe('getJoinTexts', () => {
  it('names the host who gave a nickname', () => {
    expect(getJoinTexts(PLAYERS)).toEqual({
      title: 'Issoufi t’invite à une partie',
      detail: 'Tu joueras les jetons jaunes. Issoufi commence avec les rouges.',
      hostName: 'Issoufi',
    });
  });

  it.each([
    ['a host without a nickname', NAMELESS_PLAYERS],
    ['no players', undefined],
  ])('invites without a name for %s', (_case, players) => {
    expect(getJoinTexts(players)).toEqual({
      title: 'On t’invite à une partie',
      detail: 'Tu joueras les jetons jaunes. Ton adversaire commence avec les rouges.',
      hostName: 'Rouge',
    });
  });
});

describe('the texts of the invitation', () => {
  it('titles the dialog of an opponent who left', () => {
    expect(getOpponentLeftTitle({ players: PLAYERS, seat: 'yellow' }))
      .toBe('Karim s’est déconnecté');
  });

  it('builds the link of the game, and shows it without its protocol', () => {
    const link = getInviteLink({ origin: 'https://connect-four.example', code: 'K7M2QX' });

    expect(link).toBe('https://connect-four.example/p/K7M2QX');
    expect(getShownLink(link)).toBe('connect-four.example/p/K7M2QX');
    expect(getShownLink('http://localhost:8787/p/K7M2QX')).toBe('localhost:8787/p/K7M2QX');
  });

  it('names the tiles of the code', () => {
    expect(getCodeLabel('K7M2QX')).toBe('Code de la partie\u00a0: K7M2QX');
  });
});
