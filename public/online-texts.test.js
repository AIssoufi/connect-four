import { describe, expect, it } from 'vitest';
import {
  getCodeLabel, getConnectionTexts, getForfeitTexts, getHostPresence, getInviteLink, getJoinTexts,
  getOnlineMoveText, getOnlinePlayerCardTexts, getQuitDialogText, isForfeit,
  getOnlineStatusText, getOpponentAimText, getOpponentLeftTexts, getOpponentMoveLine,
  getOpponentSeat, getSeatName,
  getRematchDeclinedMessage, getRematchOffer, getRematchTexts, getRoundResult, getScoreTexts,
  getShownLink, isScoreShown, isSeatOnline,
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

describe('getOnlineMoveText', () => {
  /** A board of 2 rows and 3 columns where red played in the first column, yellow in the third. */
  const BOARD = [[0, 0, 0], ['red', 0, 'yellow']];

  it('names the opponent by their nickname, then the column and the row', () => {
    expect(getOnlineMoveText({
      board: BOARD, rowIndex: 1, columnIndex: 0, you: 'yellow', players: PLAYERS,
    })).toBe('Issoufi a joué en colonne 1, ligne 2.');
  });

  it('tells the player their own move', () => {
    expect(getOnlineMoveText({
      board: BOARD, rowIndex: 1, columnIndex: 2, you: 'yellow', players: PLAYERS,
    })).toBe('Tu as joué en colonne 3, ligne 2.');
  });

  it('names an opponent without a nickname by their color', () => {
    expect(getOnlineMoveText({
      board: BOARD, rowIndex: 1, columnIndex: 0, you: 'yellow', players: NAMELESS_PLAYERS,
    })).toBe('Rouge a joué en colonne 1, ligne 2.');
    expect(getOnlineMoveText({
      board: BOARD, rowIndex: 1, columnIndex: 2, you: 'red',
    })).toBe('Jaune a joué en colonne 3, ligne 2.');
  });

  it.each([
    ['an empty cell', { board: BOARD, rowIndex: 0, columnIndex: 0 }],
    ['a token of an unknown seat', { board: [['green']], rowIndex: 0, columnIndex: 0 }],
    ['a cell out of the board', { board: BOARD, rowIndex: 2, columnIndex: 0 }],
    ['a missing board', { rowIndex: 1, columnIndex: 0 }],
  ])('writes nothing for %s', (name, cell) => {
    expect(getOnlineMoveText({ ...cell, you: 'yellow', players: PLAYERS })).toBe('');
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
      .toBe('En attente de Karim…');
  });

  it('names an opponent without a nickname by their color', () => {
    expect(getOnlineStatusText({ game: PLAYING_GAME, you: 'red', players: NAMELESS_PLAYERS }))
      .toBe('En attente de Jaune…');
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
      chipLine: 'Toi · 18 jetons',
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
      chipLine: '18 jetons',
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
      chipLine: '1 jeton',
      presence: 'Hors ligne',
      isOnline: false,
    });
  });

  it('names the winner', () => {
    expect(getOnlinePlayerCardTexts({
      seat: 'red', you: 'red', players: PLAYERS, tokensLeft: 17, isWinner: true,
    })).toMatchObject({
      label: 'Issoufi, toi, rouge, victoire', pill: 'Victoire', chipLine: 'Victoire · 17 jetons',
    });
  });

  it('writes the tokens alone on the chip of an opponent online who waits (screen 10)', () => {
    expect(getOnlinePlayerCardTexts({
      seat: 'red', you: 'yellow', players: PLAYERS, tokensLeft: 17,
    })).toMatchObject({
      name: 'Issoufi', tokens: '17 jetons', chipLine: '17 jetons', isYou: false, isOnline: true,
    });
  });

  it('writes « Toi » on the chip of the player while the opponent plays', () => {
    expect(getOnlinePlayerCardTexts({
      seat: 'yellow', you: 'yellow', players: PLAYERS, tokensLeft: 18,
    })).toMatchObject({ tokens: 'Toi · 18 jetons', chipLine: 'Toi · 18 jetons' });
  });

  it.each([
    ['online, on their turn', PLAYERS, { isTurn: true }],
    ['away, on their turn', NAMELESS_PLAYERS, { isTurn: true }],
    ['once they won', PLAYERS, { isWinner: true }],
  ])('writes the tokens alone on the chip of an opponent %s (M14)', (_case, players, roles) => {
    expect(getOnlinePlayerCardTexts({
      seat: 'yellow', you: 'red', players, tokensLeft: 1, ...roles,
    }).chipLine).toBe('1 jeton');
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
      .toEqual({ pill: 'Jaune hors ligne', chip: 'Jaune est hors ligne', isWarning: true });
  });
});

describe('getHostPresence', () => {
  it('says that the host is online while their connection holds', () => {
    expect(getHostPresence('live')).toEqual({ text: 'Toi · en ligne', isWarning: false });
  });

  it.each([
    'reconnecting', 'connecting', 'closed', 'LIVE', '', null, undefined,
  ])('never says that the host is online while %s', (status) => {
    expect(getHostPresence(status)).toEqual({ text: 'Toi · reconnexion…', isWarning: true });
  });
});

describe('getOpponentAimText', () => {
  it('names the opponent and the column they aim at', () => {
    expect(getOpponentAimText({ players: PLAYERS, seat: 'yellow', columnIndex: 2 }))
      .toBe('Karim vise la colonne 3');
  });

  it.each([null, undefined, 1.5, '2'])('writes nothing for the column %s', (columnIndex) => {
    expect(getOpponentAimText({ players: PLAYERS, seat: 'yellow', columnIndex })).toBe('');
  });
});

describe('getOpponentMoveLine', () => {
  it('names the opponent and the column of their last token, numbered from 1', () => {
    expect(getOpponentMoveLine({ players: PLAYERS, seat: 'yellow', columnIndex: 4 }))
      .toBe('Karim a joué en colonne 5.');
    expect(getOpponentMoveLine({ players: PLAYERS, seat: 'red', columnIndex: 0 }))
      .toBe('Issoufi a joué en colonne 1.');
  });

  it.each([
    ['without a nickname', NAMELESS_PLAYERS],
    ['with an empty nickname', { yellow: { nickname: '', online: true } }],
    ['without players', undefined],
  ])('names the opponent by their color %s', (name, players) => {
    expect(getOpponentMoveLine({ players, seat: 'yellow', columnIndex: 4 }))
      .toBe('Jaune a joué en colonne 5.');
  });

  it.each([null, undefined, -1, 1.5, '2', Number.NaN])('writes nothing for the column %s', (columnIndex) => {
    expect(getOpponentMoveLine({ players: PLAYERS, seat: 'yellow', columnIndex })).toBe('');
  });
});

describe('getJoinTexts', () => {
  it('names the host who gave a nickname', () => {
    expect(getJoinTexts(PLAYERS)).toEqual({
      title: 'Issoufi t’invite à une partie',
      detail: 'Tu joueras les jaunes. Issoufi commence avec les rouges.',
      hostName: 'Issoufi',
    });
  });

  it.each([
    ['a host without a nickname', NAMELESS_PLAYERS],
    ['no players', undefined],
  ])('invites without a name for %s', (_case, players) => {
    expect(getJoinTexts(players)).toEqual({
      title: 'On t’invite à une partie',
      detail: 'Tu joueras les jaunes. Ton adversaire commence avec les rouges.',
      hostName: 'Rouge',
    });
  });
});

describe('the texts of the invitation', () => {
  it('names the opponent who left in the title and the text of its dialog (screen 13)', () => {
    expect(getOpponentLeftTexts({ players: PLAYERS, seat: 'yellow' })).toEqual({
      title: 'Karim a perdu la connexion',
      text: 'La partie est sauvegardée. Karim peut revenir avec le même lien, et vous reprendrez là où vous en étiez.',
    });
  });

  it('names an opponent without a nickname by their color in its dialog', () => {
    expect(getOpponentLeftTexts({ players: NAMELESS_PLAYERS, seat: 'yellow' }).title)
      .toBe('Jaune a perdu la connexion');
    expect(getOpponentLeftTexts({ players: undefined, seat: 'yellow' }).text)
      .toMatch(/^La partie est sauvegardée\. Jaune peut revenir/);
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

describe('getRoundResult', () => {
  it.each([
    ['a win', { state: 'won', winner: 'red' }, 'red', 'win'],
    ['a loss', { state: 'won', winner: 'red' }, 'yellow', 'loss'],
    ['a draw', { state: 'draw', winner: 'no winner' }, 'yellow', 'draw'],
    ['nothing while the round goes on', PLAYING_GAME, 'red', null],
    ['nothing for an unknown state', { state: 'paused' }, 'red', null],
    ['nothing without a game', undefined, 'red', null],
  ])('gives %s', (_case, game, you, expected) => {
    expect(getRoundResult({ game, you })).toBe(expected);
  });
});

describe('getScoreTexts', () => {
  it('writes the score from the side of red, the player first', () => {
    expect(getScoreTexts({ score: { red: 0, yellow: 1 }, you: 'red', players: PLAYERS })).toEqual({
      you: { name: 'Issoufi', seat: 'red' },
      opponent: { name: 'Karim', seat: 'yellow' },
      value: '0\u00a0: 1',
      label: 'Score\u00a0: Issoufi 0, Karim 1',
    });
  });

  it('writes the score from the side of yellow', () => {
    const texts = getScoreTexts({ score: { red: 0, yellow: 2 }, you: 'yellow', players: PLAYERS });

    expect(texts.value).toBe('2\u00a0: 0');
    expect(texts.you).toEqual({ name: 'Karim', seat: 'yellow' });
  });

  it('names the players by their color without a nickname', () => {
    expect(getScoreTexts({ score: { red: 1, yellow: 0 }, you: 'red', players: NAMELESS_PLAYERS })
      .label).toBe('Score\u00a0: Rouge 1, Jaune 0');
  });

  it.each([
    ['no score', undefined],
    ['a score without a seat', {}],
    ['counts that are not whole numbers from 0', { red: -1, yellow: 1.5 }],
    ['counts that are not numbers', { red: '2', yellow: null }],
  ])('counts 0 for %s', (_case, score) => {
    expect(getScoreTexts({ score, you: 'red', players: PLAYERS }).value).toBe('0\u00a0: 0');
  });
});

describe('isScoreShown', () => {
  it.each([
    ['during the first round', PLAYING_GAME, 1, false],
    ['at the end of the first round', { ...PLAYING_GAME, state: 'won', winner: 'red' }, 1, true],
    ['after a draw', { ...PLAYING_GAME, state: 'draw' }, 1, true],
    ['during a later round', PLAYING_GAME, 2, true],
    ['without a round, while the round goes on', PLAYING_GAME, undefined, false],
    ['for a round that is not a whole number', PLAYING_GAME, 2.5, false],
    ['for a round given as a text', PLAYING_GAME, '3', false],
  ])('tells whether the score shows %s', (_case, game, round, expected) => {
    expect(isScoreShown({ game, round })).toBe(expected);
  });
});

describe('getRematchTexts', () => {
  it('offers a rematch, and tells red that the opponent starts the next round', () => {
    expect(getRematchTexts({ you: 'red', players: PLAYERS })).toEqual({
      buttonText: 'Proposer une revanche',
      isWaiting: false,
      note: 'Les couleurs s\u2019inverseront\u00a0: Karim commencera avec les rouges.',
    });
  });

  it('tells yellow that they start the next round', () => {
    expect(getRematchTexts({ you: 'yellow', players: PLAYERS, offeredBy: null }).note)
      .toBe('Les couleurs s\u2019inverseront\u00a0: tu commenceras avec les rouges.');
  });

  it('waits for the opponent once the player offered', () => {
    const texts = getRematchTexts({ you: 'red', players: PLAYERS, offeredBy: 'red' });

    expect(texts.buttonText).toBe('En attente de Karim\u2026');
    expect(texts.isWaiting).toBe(true);
  });

  it.each([
    ['the opponent offered', 'yellow'],
    ['nobody offered', null],
    ['an unknown seat offered', 'green'],
  ])('does not wait when %s', (_case, offeredBy) => {
    expect(getRematchTexts({ you: 'red', players: PLAYERS, offeredBy }).isWaiting).toBe(false);
  });

  it('names the opponent by their color without a nickname', () => {
    expect(getRematchTexts({ you: 'red', players: NAMELESS_PLAYERS, offeredBy: 'red' }).buttonText)
      .toBe('En attente de Jaune\u2026');
  });
});

describe('getRematchOffer', () => {
  it('writes the offer of red to yellow, who starts the next round', () => {
    expect(getRematchOffer({ you: 'yellow', players: PLAYERS, offeredBy: 'red' })).toEqual({
      title: 'Issoufi propose une revanche',
      text: 'Les couleurs s\u2019inversent\u00a0: tu commences.',
      seat: 'red',
    });
  });

  it('writes the offer of yellow to red, whose opponent starts the next round', () => {
    expect(getRematchOffer({ you: 'red', players: PLAYERS, offeredBy: 'yellow' })).toEqual({
      title: 'Karim propose une revanche',
      text: 'Les couleurs s\u2019inversent\u00a0: Karim commence.',
      seat: 'yellow',
    });
  });

  it.each([
    ['the player offered', 'red', 'red'],
    ['nobody offered', 'red', null],
    ['nobody offered, by default', 'red', undefined],
    ['the seat of the player is unknown', 'green', 'red'],
  ])('gives no offer when %s', (_case, you, offeredBy) => {
    expect(getRematchOffer({ you, players: PLAYERS, offeredBy })).toBeNull();
  });
});

describe('getRematchDeclinedMessage', () => {
  it.each([
    ['a nickname', PLAYERS, 'Karim a d\u00e9clin\u00e9 la revanche.'],
    ['a color without a nickname', NAMELESS_PLAYERS, 'Jaune a d\u00e9clin\u00e9 la revanche.'],
  ])('names the opponent by %s', (_case, players, expected) => {
    expect(getRematchDeclinedMessage({ players, seat: 'yellow' })).toBe(expected);
  });
});

describe('the texts of a quit', () => {
  /** The game of a round that red quit: yellow wins by forfeit. */
  const YELLOW_WINS_BY_FORFEIT = {
    ...PLAYING_GAME, state: 'won', winner: 'yellow', winningCells: [], endReason: 'forfeit',
  };

  it.each([
    ['a game won by forfeit', YELLOW_WINS_BY_FORFEIT, true],
    ['a game won on a line', { ...YELLOW_WINS_BY_FORFEIT, endReason: 'alignment' }, false],
    ['a draw', { ...PLAYING_GAME, state: 'draw', endReason: 'draw' }, false],
    ['a forfeit that is not won', { ...PLAYING_GAME, endReason: 'forfeit' }, false],
    ['a game without a reason', { ...YELLOW_WINS_BY_FORFEIT, endReason: undefined }, false],
    ['no game', undefined, false],
  ])('tells whether a player quit %s', (_case, game, expected) => {
    expect(isForfeit(game)).toBe(expected);
  });

  it('writes the win by forfeit of the player whose opponent quit', () => {
    expect(getForfeitTexts({ game: YELLOW_WINS_BY_FORFEIT, you: 'yellow', players: PLAYERS }))
      .toEqual({
        eyebrow: 'Partie terminée',
        status: 'Issoufi a quitté la partie',
        detail: 'Tu gagnes par abandon. La victoire compte dans ton score.',
      });
  });

  it('writes the quit from the side of the player who quit', () => {
    expect(getForfeitTexts({ game: YELLOW_WINS_BY_FORFEIT, you: 'red', players: PLAYERS }))
      .toEqual({
        eyebrow: 'Partie terminée',
        status: 'Tu as quitté la partie',
        detail: 'Karim gagne par abandon.',
      });
  });

  it('names the players by their color without a nickname', () => {
    expect(getForfeitTexts({ game: YELLOW_WINS_BY_FORFEIT, you: 'yellow', players: NAMELESS_PLAYERS })
      .status).toBe('Rouge a quitté la partie');
    expect(getForfeitTexts({ game: YELLOW_WINS_BY_FORFEIT, you: 'red', players: undefined })
      .detail).toBe('Jaune gagne par abandon.');
  });

  it.each([
    ['a game won on a line', { ...YELLOW_WINS_BY_FORFEIT, endReason: 'alignment' }],
    ['a game that goes on', PLAYING_GAME],
    ['no game', undefined],
  ])('writes nothing for %s', (_case, game) => {
    expect(getForfeitTexts({ game, you: 'yellow', players: PLAYERS })).toBeNull();
  });

  it.each([
    ['the guest, to the host', 'red', PLAYERS, 'Karim'],
    ['the host, to the guest', 'yellow', PLAYERS, 'Issoufi'],
    ['a guest without a nickname', 'red', NAMELESS_PLAYERS, 'Jaune'],
  ])('names %s in the confirmation', (_case, you, players, name) => {
    expect(getQuitDialogText({ you, players }))
      .toBe(`${name} gagnera la partie par abandon. Elle ne pourra pas reprendre.`);
  });

  it('shows no score once a player quit', () => {
    expect(isScoreShown({ game: YELLOW_WINS_BY_FORFEIT, round: 1 })).toBe(false);
    expect(isScoreShown({ game: YELLOW_WINS_BY_FORFEIT, round: 3 })).toBe(false);
  });
});
