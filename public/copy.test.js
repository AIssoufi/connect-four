// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { WORDS_TO_AVOID, WORDS_TO_AVOID_IN_PLACE } from '../design/words-to-avoid.js';
import NOT_FOUND_PAGE from '../routes/notFoundPage.js';
import * as COMPUTER_CONSTANTS from './computer-constants.js';
import * as CONSTANTS from './constants.js';
import * as ONLINE_CONSTANTS from './online-constants.js';
import * as PRIVACY_CONSTANTS from './privacy-constants.js';

/*
 * This test checks the first two rules of « Voice » of the copy guide, « tu » everywhere and the
 * typography, and that no text uses a word of `design/words-to-avoid.js`.
 */

/** Every HTML page of `public/`, by its path from this folder, such as `./index.html`. */
const PUBLIC_PAGES = import.meta.glob('./**/*.html', { query: '?raw', import: 'default', eager: true });

/** The attributes whose values a person reads or hears: link previews, labels, hints. */
const READ_ATTRIBUTES = ['content', 'alt', 'aria-label', 'title', 'placeholder'];

/** The elements whose content is code, not text. */
const CODE_ELEMENTS = new Set(['SCRIPT', 'STYLE']);

/**
 * The words of the two players together, the only place where the guide allows « vous »: « vous
 * reprendrez là où vous en étiez ».
 */
const TWO_PLAYER_PHRASES = ['vous reprendrez là où vous en étiez'];

/** The words that end in « -ez » without speaking to someone as « vous ». */
const WORDS_IN_EZ = new Set(['chez', 'assez']);

/** The non-breaking space that the guide asks before `:` `?` `!` `;` and inside « ». */
const NBSP = ' ';

/** The texts of the online game, which never say « Rejouer »: it is « Proposer une revanche ». */
const ONLINE_SOURCES = ['online-constants.js', './play.html'];

/** The elements that hold a whole text of a page, whatever the tags inside it. */
const TEXT_BLOCKS = 'p, li, dt, dd, label, h1, h2, h3, figcaption, summary';

/**
 * What a sentence says, in any order, when it claims that the nickname stays on the device: the
 * server keeps the nickname with the game, and the opponent sees it (#275).
 */
const DEVICE_ONLY_CLAIM = [
  /(?<!\p{L})(pseudo|surnom)s?(?!\p{L})/iu,
  /(?<!\p{L})(reste(nt)?|ne (quitte|sort)(nt)?|uniquement|seulement)(?!\p{L})/iu,
  /(?<!\p{L})(appareil|navigateur|téléphone)(?!\p{L})/iu,
];

/**
 * Finds the sentences that claim that the nickname stays on the device of the player.
 * @param {string} text - A text of the game.
 * @returns {string[]} The sentences, empty when the text claims nothing of the kind.
 */
const findDeviceOnlyClaims = (text) => text
  .split(/(?<=[.!?])\s+/)
  .filter((sentence) => DEVICE_ONLY_CLAIM.every((pattern) => pattern.test(sentence)));

/**
 * @param {string} text - A text.
 * @returns {string} The text without the words of the two players together.
 */
const removeTwoPlayerPhrases = (text) => TWO_PLAYER_PHRASES
  .reduce((rest, phrase) => rest.replaceAll(phrase, ''), text);

/**
 * @param {string} word - A word or a few words.
 * @returns {RegExp} A pattern that finds them as whole words, in the same case.
 */
const toWholeWordPattern = (word) => {
  const escapedWord = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<!\\p{L})${escapedWord}(?!\\p{L})`, 'u');
};

/**
 * Tells whether a word to avoid holds in one place only: it has a note in brackets that names the
 * place, or a `{name}`. No text would hold it as it is written.
 * @param {string} word - A word of `design/words-to-avoid.js`.
 * @returns {boolean} True for `Rejouer (online)` or `En attente de {pseudo}`.
 */
const holdsInOnePlace = (word) => /[({]/.test(word);

/**
 * Finds what a text breaks of the guide.
 * @param {object} params
 * @param {string} params.text - A text of the game.
 * @param {string[]} [params.forbiddenWords] - The words to avoid in every text.
 * @returns {string[]} The problems, such as `« vous »` for « vous », « votre » or « vos », empty
 *   when the text follows the guide.
 */
const findCopyProblems = ({ text, forbiddenWords = [] }) => {
  const problems = [];
  const textForTu = removeTwoPlayerPhrases(text);
  if (/(?<!\p{L})[Vv](ous|otre|os)(?!\p{L})/u.test(textForTu)) problems.push('« vous »');

  const vousVerbs = (textForTu.match(/\p{L}+ez(?!\p{L})/gu) ?? [])
    .filter((word) => !WORDS_IN_EZ.has(word.toLowerCase()));
  if (vousVerbs.length > 0) problems.push(`a verb of « vous »: ${vousVerbs.join(', ')}`);

  if (text.includes("'")) problems.push('a straight apostrophe');
  if (/ [:?!;]/.test(text)) problems.push('a plain space before : ? ! or ;');
  if (new RegExp(`«(?!${NBSP})|(?<!${NBSP})»`).test(text)) {
    problems.push('« » without non-breaking spaces');
  }

  forbiddenWords
    .filter((word) => toWholeWordPattern(word).test(text))
    .forEach((word) => problems.push(`« ${word} », which the guide says not`));
  return problems;
};

/**
 * Collects every string of a module of constants, in its objects and arrays too.
 * @param {object} params
 * @param {string} params.source - The name of the module.
 * @param {unknown} params.value - A value of the module.
 * @param {string} params.where - The name of the value, such as `RULES_TEXTS.title`.
 * @returns {{ source: string, where: string, text: string }[]} Its strings.
 */
const collectStrings = ({ source, value, where }) => {
  if (typeof value === 'string') return [{ source, where, text: value }];
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => collectStrings({ source, value: item, where: `${where}[${index}]` }));
  }
  if (value !== null && typeof value === 'object' && !(value instanceof RegExp)) {
    return Object.entries(value)
      .flatMap(([key, item]) => collectStrings({ source, value: item, where: `${where}.${key}` }));
  }
  return [];
};

/**
 * Collects the texts of a page that a person reads or hears: its text and the attributes of
 * `READ_ATTRIBUTES`, without its scripts and styles.
 * @param {object} params
 * @param {string} params.source - The name of the page.
 * @param {string} params.html - The page.
 * @returns {{ source: string, where: string, text: string }[]} Its texts.
 */
const collectPageTexts = ({ source, html }) => {
  const pageDocument = new DOMParser().parseFromString(html, 'text/html');
  const texts = [];
  const walker = pageDocument.createTreeWalker(pageDocument.documentElement, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const isCode = CODE_ELEMENTS.has(node.parentElement?.tagName);
    const text = node.textContent.trim();
    if (!isCode && text !== '') texts.push({ source, where: node.parentElement.tagName, text });
  }
  pageDocument.querySelectorAll(READ_ATTRIBUTES.map((name) => `[${name}]`).join(', '))
    .forEach((elem) => {
      READ_ATTRIBUTES.filter((name) => elem.hasAttribute(name)).forEach((name) => {
        texts.push({ source, where: `${elem.tagName}[${name}]`, text: elem.getAttribute(name) });
      });
    });
  return texts;
};

/**
 * Collects the whole texts of a page, block by block: a sentence stays whole when a part of it is
 * in bold or in a link.
 * @param {object} params
 * @param {string} params.source - The name of the page.
 * @param {string} params.html - The page.
 * @returns {{ source: string, where: string, text: string }[]} Its texts.
 */
const collectPageBlocks = ({ source, html }) => {
  const pageDocument = new DOMParser().parseFromString(html, 'text/html');
  return [...pageDocument.querySelectorAll(TEXT_BLOCKS)].map((elem) => ({
    source, where: elem.tagName, text: elem.textContent.replace(/\s+/g, ' ').trim(),
  }));
};

/** Every text of the game, with where it comes from. */
const GAME_TEXTS = [
  ...Object.entries({
    'constants.js': CONSTANTS,
    'online-constants.js': ONLINE_CONSTANTS,
    'computer-constants.js': COMPUTER_CONSTANTS,
    'privacy-constants.js': PRIVACY_CONSTANTS,
  }).flatMap(([source, module]) => Object.entries(module)
    .flatMap(([name, value]) => collectStrings({ source, value, where: name }))),
  ...Object.entries(PUBLIC_PAGES).flatMap(([source, html]) => collectPageTexts({ source, html })),
  ...collectPageTexts({ source: 'routes/notFoundPage.js', html: NOT_FOUND_PAGE }),
];

describe('the words to avoid', () => {
  it('lists the words that hold everywhere apart from those that hold in one place', () => {
    expect(WORDS_TO_AVOID).toEqual(expect.arrayContaining(['Comment jouer', 'Gagnant', 'IA']));
    expect(WORDS_TO_AVOID.filter(holdsInOnePlace)).toEqual([]);
    expect(WORDS_TO_AVOID_IN_PLACE).toEqual(expect.arrayContaining([
      'Rejouer (online)', 'En attente de {pseudo}',
    ]));
    expect(WORDS_TO_AVOID_IN_PLACE.every(holdsInOnePlace)).toBe(true);
  });

  it('finds each word that holds everywhere in a text that uses it', () => {
    const missedWords = WORDS_TO_AVOID.filter((word) => {
      const problems = findCopyProblems({ text: `Ici, ${word}`, forbiddenWords: [word] });
      return !problems.includes(`« ${word} », which the guide says not`);
    });

    expect(missedWords).toEqual([]);
  });

  it('refuses « gagnant » in the names that screen readers hear (T17)', () => {
    expect(WORDS_TO_AVOID).toContain('gagnant');
    expect(findCopyProblems({ text: 'Karim, jaune, gagnant', forbiddenWords: WORDS_TO_AVOID }))
      .toEqual(['« gagnant », which the guide says not']);
    expect(findCopyProblems({ text: 'Karim, jaune, victoire', forbiddenWords: WORDS_TO_AVOID }))
      .toEqual([]);
  });
});

describe('every text of the game', () => {
  it('reads the texts of the constants and of every page', () => {
    const sources = new Set(GAME_TEXTS.map(({ source }) => source));

    expect(sources).toEqual(new Set([
      'constants.js', 'online-constants.js', 'computer-constants.js', 'privacy-constants.js',
      ...Object.keys(PUBLIC_PAGES), 'routes/notFoundPage.js',
    ]));
    expect(GAME_TEXTS.length).toBeGreaterThan(300);
  });

  it('follows the copy guide', () => {
    const problems = GAME_TEXTS
      .map(({ source, where, text }) => ({
        source, where, text, problems: findCopyProblems({ text, forbiddenWords: WORDS_TO_AVOID }),
      }))
      .filter(({ problems: found }) => found.length > 0);

    expect(problems).toEqual([]);
  });

  it('says « en colonne » after « a joué »', () => {
    const texts = GAME_TEXTS.filter(({ text }) => /joué colonne/.test(text));

    expect(texts).toEqual([]);
  });

  it('ends « En attente de » a player with an ellipsis', () => {
    const texts = GAME_TEXTS.filter(({ text }) => /En attente de (?!.*…)/.test(text));

    expect(texts).toEqual([]);
  });

  it('offers a rematch online as « Proposer une revanche », never « Rejouer »', () => {
    const texts = GAME_TEXTS
      .filter(({ source, text }) => ONLINE_SOURCES.includes(source) && /\bRejouer\b/.test(text));

    expect(texts).toEqual([]);
  });

  it('never says that the nickname stays on the device (#275)', () => {
    const pageBlocks = Object.entries({ ...PUBLIC_PAGES, 'routes/notFoundPage.js': NOT_FOUND_PAGE })
      .flatMap(([source, html]) => collectPageBlocks({ source, html }));
    const texts = [...GAME_TEXTS, ...pageBlocks]
      .filter(({ text }) => findDeviceOnlyClaims(text).length > 0);

    expect(pageBlocks.length).toBeGreaterThan(50);
    expect(texts).toEqual([]);
  });
});

describe('findDeviceOnlyClaims', () => {
  it.each([
    'Pas de compte. Ton pseudo reste sur cet appareil.',
    'Ton pseudo et tes réglages restent dans ton navigateur.',
    'Ton surnom ne quitte jamais ton téléphone.',
    'Sur cet appareil seulement : ton pseudo.',
  ])('finds the claim of « %s »', (text) => {
    expect(findDeviceOnlyClaims(text)).toHaveLength(1);
  });

  it.each([
    'Pas de compte. Si tu mets un pseudo, ton adversaire le verra.',
    'Tes parties en ligne ne pourront pas être reprises sur cet appareil. Elles restent sur le serveur, avec ton pseudo.',
    'Ton pseudo est gardé dans ton navigateur, sans date de fin.',
    'Deux joueurs, un seul appareil, chacun son tour.',
    '',
  ])('lets « %s » pass', (text) => {
    expect(findDeviceOnlyClaims(text)).toEqual([]);
  });

  it('reads a sentence whose words are in several elements', () => {
    const [{ text }] = collectPageBlocks({
      source: 'a page', html: '<p><strong>Ton pseudo</strong>\n reste sur <em>cet appareil</em>.</p>',
    });

    expect(findDeviceOnlyClaims(text)).toEqual(['Ton pseudo reste sur cet appareil.']);
  });
});

describe('findCopyProblems', () => {
  it.each([
    ['Rechargez la page.', ['a verb of « vous »: Rechargez']],
    ['Vous jouez les rouges.', ['« vous »', 'a verb of « vous »: jouez']],
    ['La victoire compte dans votre score.', ['« vous »']],
    ['Vos jetons sont rouges.', ['« vous »']],
    ['Cette page n\'existe pas.', ['a straight apostrophe']],
    ['Le but : aligner quatre jetons.', ['a plain space before : ? ! or ;']],
    ['Qui commence ?', ['a plain space before : ? ! or ;']],
    ['Le titre « Aligne quatre jetons »', ['« » without non-breaking spaces']],
  ])('finds what « %s » breaks', (text, problems) => {
    expect(findCopyProblems({ text })).toEqual(problems);
  });

  it('finds a word to avoid, as a whole word in its case', () => {
    expect(findCopyProblems({ text: 'Gagnant', forbiddenWords: ['Gagnant'] }))
      .toEqual(['« Gagnant », which the guide says not']);
    expect(findCopyProblems({ text: 'Jetons gagnants', forbiddenWords: ['Gagnant'] })).toEqual([]);
    expect(findCopyProblems({ text: 'Documentation de l’API', forbiddenWords: ['Doc'] }))
      .toEqual([]);
  });

  it.each([
    'La partie revient à qui en aligne quatre en premier.',
    `Le but${NBSP}: aligner quatre jetons de ta couleur.`,
    `Qui commence${NBSP}?`,
    `Le titre «${NBSP}Aligne quatre jetons.${NBSP}»`,
    'Joue de chez toi, et vous reprendrez là où vous en étiez.',
    '',
  ])('lets « %s » pass', (text) => {
    expect(findCopyProblems({ text })).toEqual([]);
  });
});
