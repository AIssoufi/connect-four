import { describe, expect, it } from 'vitest';
import {
  describeComputerGameMove, getComputerCardTexts, getComputerEyebrow, getComputerMoveText,
  getComputerScoreTexts, getComputerStatusText, getComputerTouchAimHint, getLevelName,
} from './computer-texts.js';

/** A board of 2 rows and 3 columns where red played the first column and yellow the second. */
const BOARD = [[0, 0, 0], ['red', 'yellow', 0]];

/** A game on red's turn, after a move of each side. */
const PLAYING_GAME = {
  id: 'abc',
  players: ['red', 'yellow'],
  lastPlayerWhoPlayed: 'yellow',
  winner: 'no winner',
  state: 'playing',
  board: BOARD,
};

/** The same game on yellow's turn. */
const YELLOW_TURN_GAME = { ...PLAYING_GAME, lastPlayerWhoPlayed: 'red' };

/** A game that yellow won. */
const YELLOW_WON_GAME = {
  ...PLAYING_GAME, lastPlayerWhoPlayed: 'yellow', winner: 'yellow', state: 'won',
};

/** A game that ended in a draw. */
const DRAW_GAME = { ...PLAYING_GAME, state: 'draw' };

describe('getLevelName', () => {
  it.each([
    ['easy', 'Facile'],
    ['medium', 'Moyen'],
    ['hard', 'Difficile'],
    ['expert', ''],
    ['toString', ''],
    [undefined, ''],
  ])('names the level %s « %s »', (level, name) => {
    expect(getLevelName(level)).toBe(name);
  });
});

describe('getComputerStatusText', () => {
  it.each([
    ['the turn of the player', PLAYING_GAME, 'red', 'À toi de jouer'],
    ['the turn of the computer', YELLOW_TURN_GAME, 'red', 'L’ordinateur réfléchit'],
    ['a win of the player', YELLOW_WON_GAME, 'yellow', 'Tu as gagné'],
    ['a win of the computer', YELLOW_WON_GAME, 'red', 'L’ordinateur a gagné'],
    ['a draw', DRAW_GAME, 'red', 'Match nul'],
  ])('writes %s', (name, game, you, text) => {
    expect(getComputerStatusText({ game, you })).toBe(text);
  });

  it.each([
    ['no game', undefined],
    ['an unknown state', { ...PLAYING_GAME, state: 'paused' }],
    ['an unknown winner', { ...YELLOW_WON_GAME, winner: 'green' }],
    ['a game without players', { ...PLAYING_GAME, players: undefined }],
  ])('writes nothing for %s', (name, game) => {
    expect(getComputerStatusText({ game, you: 'red' })).toBe('');
  });
});

describe('getComputerEyebrow', () => {
  it('numbers the move to play and names the level', () => {
    expect(getComputerEyebrow({ game: PLAYING_GAME, level: 'medium' }))
      .toBe('Coup n°\u00a03 · Niveau moyen');
  });

  it.each([YELLOW_WON_GAME, DRAW_GAME])('says that the game is over at the level', (game) => {
    expect(getComputerEyebrow({ game, level: 'hard' })).toBe('Partie terminée · Niveau difficile');
  });

  it('writes nothing for a game that it cannot describe', () => {
    expect(getComputerEyebrow({ game: undefined, level: 'easy' })).toBe('');
  });
});

describe('describeComputerGameMove', () => {
  it('writes the move of the player from their side', () => {
    const describeMove = describeComputerGameMove('red');

    expect(describeMove({ board: BOARD, rowIndex: 1, columnIndex: 0 }))
      .toBe('Tu as joué en colonne 1, ligne 2.');
  });

  it('writes the move of the computer', () => {
    const describeMove = describeComputerGameMove('red');

    expect(describeMove({ board: BOARD, rowIndex: 1, columnIndex: 1 }))
      .toBe('L’ordinateur a joué en colonne 2, ligne 2.');
  });

  it.each([
    ['an empty cell', { board: BOARD, rowIndex: 0, columnIndex: 0 }],
    ['a cell out of the board', { board: BOARD, rowIndex: 5, columnIndex: 9 }],
    ['no board', { rowIndex: 0, columnIndex: 0 }],
  ])('writes nothing for %s', (name, cell) => {
    expect(describeComputerGameMove('red')(cell)).toBe('');
  });
});

describe('getComputerMoveText', () => {
  it('says the column of the computer from 1', () => {
    expect(getComputerMoveText(4)).toBe('L’ordinateur a joué en colonne 5.');
  });

  it.each([null, undefined, 1.5, '4'])('writes nothing for %s', (columnIndex) => {
    expect(getComputerMoveText(columnIndex)).toBe('');
  });
});

describe('getComputerCardTexts', () => {
  const getTexts = getComputerCardTexts({ you: 'red', level: 'medium' });

  it('writes the card of the player on their turn, named by their color (M3, screens 22, 23)', () => {
    expect(getTexts({
      player: 'red', tokensLeft: 17, isTurn: true, isWinner: false,
    })).toEqual({
      name: 'Rouge',
      label: 'Toi, rouge, à ton tour',
      pill: 'À toi',
      tokens: 'Toi · 17 jetons',
      chipLine: 'Toi · 17 jetons',
      isComputer: false,
    });
  });

  it('writes the card of the player while the computer plays', () => {
    expect(getTexts({ player: 'red', tokensLeft: 1 })).toEqual({
      name: 'Rouge',
      label: 'Toi, rouge',
      pill: '',
      tokens: 'Toi · 1 jeton',
      chipLine: 'Toi · 1 jeton',
      isComputer: false,
    });
  });

  it('names the card of the player by the nickname of the device', () => {
    const texts = getComputerCardTexts({ you: 'yellow', level: 'easy', yourName: ' Issoufi ' })({
      player: 'yellow', tokensLeft: 20,
    });

    expect(texts).toMatchObject({ name: 'Issoufi', tokens: 'Toi · 20 jetons', isComputer: false });
  });

  it.each([
    ['an empty nickname', ''],
    ['a nickname of spaces', '   '],
    ['no string', 42],
    ['null', null],
  ])('names the card of the player by their color for %s', (name, yourName) => {
    const texts = getComputerCardTexts({ you: 'yellow', level: 'easy', yourName })({
      player: 'yellow', tokensLeft: 20,
    });

    expect(texts.name).toBe('Jaune');
  });

  it('keeps « Ordinateur » on the card of the computer, whatever the nickname', () => {
    const texts = getComputerCardTexts({ you: 'red', level: 'easy', yourName: 'Issoufi' })({
      player: 'yellow', tokensLeft: 20,
    });

    expect(texts).toMatchObject({ name: 'Ordinateur', tokens: '20 jetons' });
  });

  it('writes the card of the computer while it thinks, with its level', () => {
    expect(getTexts({ player: 'yellow', tokensLeft: 18, isTurn: true })).toEqual({
      name: 'Ordinateur',
      label: 'Ordinateur, jaune, niveau moyen, réfléchit',
      pill: 'Moyen',
      tokens: '18 jetons',
      chipLine: 'Moyen · 18 jetons',
      isComputer: true,
    });
  });

  it('keeps the level on the card of the computer on the turn of the player', () => {
    expect(getTexts({ player: 'yellow', tokensLeft: 17 })).toMatchObject({
      label: 'Ordinateur, jaune, niveau moyen',
      pill: 'Moyen',
      chipLine: 'Moyen · 17 jetons',
    });
  });

  it.each([
    ['red', 'Toi, rouge, victoire'],
    ['yellow', 'Ordinateur, jaune, niveau moyen, victoire'],
  ])('writes the card of the winner %s', (player, label) => {
    expect(getTexts({ player, tokensLeft: 15, isWinner: true })).toMatchObject({
      label, pill: 'Victoire', chipLine: 'Victoire · 15 jetons',
    });
  });

  it('gives the computer the red card when the player plays yellow', () => {
    const texts = getComputerCardTexts({ you: 'yellow', level: 'hard' })({ player: 'red', tokensLeft: 21 });

    expect(texts).toMatchObject({ name: 'Ordinateur', pill: 'Difficile', isComputer: true });
  });

  it.each([undefined, 'green', 'toString'])('writes nothing for the player %s', (player) => {
    expect(getTexts({ player, tokensLeft: 21 })).toEqual({
      name: '', label: '', pill: '', tokens: '', chipLine: '', isComputer: false,
    });
  });
});

describe('getComputerScoreTexts', () => {
  it('writes the score of the session, the player first', () => {
    expect(getComputerScoreTexts({
      score: { you: 1, computer: 2 }, colors: { you: 'red', computer: 'yellow' },
    })).toEqual({
      you: { name: 'Toi', seat: 'red' },
      computer: { name: 'Ordinateur', seat: 'yellow' },
      value: '1\u00a0: 2',
      label: 'Score de la session\u00a0: toi 1, ordinateur 2',
    });
  });
});

describe('getComputerTouchAimHint', () => {
  it('names the column aimed at, from 1', () => {
    expect(getComputerTouchAimHint(2)).toBe('Touche encore la colonne 3 pour lâcher ton jeton.');
  });
});
