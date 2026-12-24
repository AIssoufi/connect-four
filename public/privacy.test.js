// @vitest-environment jsdom
import {
  afterEach, describe, expect, it, vi,
} from 'vitest';
import { GAME_TTL_MS } from '../worker/constants.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** How long the server keeps a game, in days, as the texts say it. */
const GAME_TTL_DAYS = GAME_TTL_MS / DAY_MS;

/** The pages of the site, by their path from this folder, such as `./index.html`. */
const PUBLIC_PAGES = import.meta.glob('./**/*.html', { query: '?raw', import: 'default', eager: true });

/** The only page that loads files from another company. */
const API_DOCS_FILE = './api/v1/index.html';

/** The elements that load a file as the page opens, unlike a link that the player follows. */
const LOADED_FILE_SELECTOR = 'script[src], link[rel="stylesheet"], link[rel="preload"], link[rel="icon"], img[src]';

const privacyHtml = PUBLIC_PAGES['./privacy.html'];

/**
 * @param {string} html - A page.
 * @returns {Document} The page, parsed without running its scripts.
 */
const parsePage = (html) => new DOMParser().parseFromString(html, 'text/html');

/**
 * @param {string} html - A page.
 * @returns {string} The text of its content, every run of spaces read as one plain space.
 */
const readText = (html) => [...parsePage(html).querySelectorAll('main')]
  .map((mainElem) => mainElem.textContent.replace(/\s+/g, ' ').trim())
  .join(' ');

/**
 * @param {string} html - A page.
 * @returns {string[]} The hosts of the other sites whose files the page loads.
 */
const findOtherHosts = (html) => [...parsePage(html).querySelectorAll(LOADED_FILE_SELECTOR)]
  .map((elem) => elem.getAttribute('src') ?? elem.getAttribute('href'))
  .filter((url) => /^(https?:)?\/\//.test(url))
  .map((url) => new URL(url, 'https://site.test').host);

const privacyText = readText(privacyHtml);

afterEach(() => {
  vi.resetModules();
  document.body.innerHTML = '';
});

describe('the text of the privacy page', () => {
  it('is whole in the HTML, with nothing hidden but the card that needs JavaScript', () => {
    const page = parsePage(privacyHtml);

    expect([...page.querySelectorAll('h1, h2, h3')].map((elem) => `${elem.tagName} ${elem.textContent}`))
      .toEqual([
        'H1 Confidentialité',
        'H2 Ce que garde le serveur',
        'H3 Une partie en ligne',
        'H3 Une partie sur le même écran ou contre l’ordinateur',
        'H2 Ce que garde ton navigateur',
        'H2 Effacer ce que garde ton navigateur',
        'H2 Ton adresse IP',
        'H2 L’hébergeur',
        'H2 La documentation de l’API',
        'H2 Responsable et contact',
        'H2 Effacer de ce navigateur\u00a0?',
      ]);
    expect([...page.querySelectorAll('noscript, [hidden], main [aria-hidden]')].map((elem) => elem.id))
      .toEqual(['forget-card']);
  });

  it('gives a game the days that the server keeps it, as the screens of an online game do', () => {
    const playText = readText(PUBLIC_PAGES['./play.html']);

    expect(privacyText).toContain(`supprimée ${GAME_TTL_DAYS} jours après la dernière action :`);
    expect(privacyText).toContain(`supprimée ${GAME_TTL_DAYS} jours après son début ou son dernier coup.`);
    expect(playText).toContain(`Le lien reste valable ${GAME_TTL_DAYS} jours après la dernière action.`);
    expect(playText).toContain(`ou le lien a expiré après ${GAME_TTL_DAYS} jours sans action.`);
  });

  it('lists the actions that move the deletion of an online game, as decided on #294', () => {
    expect(privacyText).toContain(
      'la créer, la rejoindre, jouer, proposer une revanche, y répondre ou l’annuler, quitter la partie avant la fin d’une manche. La regarder ne compte pas. Si tu annules l’invitation avant l’arrivée de ton adversaire, la partie est supprimée dès que le serveur reçoit l’annulation.',
    );
  });

  it('says what the logs of the host may keep after a failure, as the owner decided on #292', () => {
    expect(privacyText).toContain(
      'En cas de panne, l’adresse de la partie peut rester jusqu’à 7 jours dans les journaux de l’hébergeur, sans adresse IP.',
    );
  });

  it('lists all that the browser keeps, the erasing mark at the end, as decided on #341', () => {
    const titleElem = [...parsePage(privacyHtml).querySelectorAll('h2')]
      .find((elem) => elem.textContent === 'Ce que garde ton navigateur');
    const items = [...titleElem.closest('section').querySelectorAll('li')]
      .map((elem) => elem.textContent.replace(/\s+/g, ' '));

    expect(items).toEqual([
      expect.stringMatching(/^Ton pseudo et tes derniers réglages contre l’ordinateur : /),
      expect.stringMatching(/^Ta place dans chaque partie en ligne : /),
      expect.stringMatching(/^Ton score contre l’ordinateur : /),
      'La date et l’heure où tu as quitté une page avec un pseudo tapé mais pas gardé : sans date de fin. Ce repère ne contient pas le pseudo et n’est envoyé nulle part. Il sert à oublier aussi ce pseudo après « Effacer de ce navigateur », qui supprime le repère.',
    ]);
  });

  it('gives the address of the person responsible as a link that opens a message', () => {
    const linkElems = [...parsePage(privacyHtml).querySelectorAll('main a')];

    expect(privacyText).toContain('Le responsable du traitement est Issoufi Adam.');
    expect(linkElems.map((elem) => [elem.textContent, elem.getAttribute('href')]))
      .toEqual([['contact@issoufi.fr', 'mailto:contact@issoufi.fr']]);
  });

  it('leaves no text to write', () => {
    expect(parsePage(privacyHtml).body.innerHTML).not.toMatch(/\[|\]|provisoire/i);
  });

  it('is right that the API docs alone load files from another company, jsDelivr', () => {
    const otherHosts = Object.entries(PUBLIC_PAGES)
      .flatMap(([file, html]) => findOtherHosts(html).map((host) => `${file} ${host}`));

    expect([...new Set(otherHosts)]).toEqual([`${API_DOCS_FILE} cdn.jsdelivr.net`]);
  });
});

describe('the script of the privacy page', () => {
  it('fills the header, shows the card of the erasing and leaves the text as it is', async () => {
    document.body.innerHTML = parsePage(privacyHtml).body.innerHTML;
    const textBefore = document.querySelector('main').textContent;

    await import('./privacy.js');
    document.dispatchEvent(new Event('DOMContentLoaded'));

    expect(document.querySelector('.site-header .brand')).not.toBeNull();
    expect(document.querySelector('main').textContent).toBe(textBefore);
    expect(document.querySelectorAll('main [hidden]')).toHaveLength(0);
  });
});
