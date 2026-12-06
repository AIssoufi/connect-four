// @vitest-environment jsdom
import {
  beforeEach, describe, expect, it,
} from 'vitest';
import {
  createElem, createIcon, setPlayerClass, setText,
} from './dom.js';

beforeEach(() => {
  document.body.innerHTML = '<p id="status">Au tour de rouge</p><div id="card"><p class="name"></p></div>';
});

describe('setText', () => {
  it('writes a new text', () => {
    setText({ selector: '#status', text: 'Au tour de jaune' });

    expect(document.querySelector('#status').textContent).toBe('Au tour de jaune');
  });

  it('leaves the text node of the same text in place, so that it is not announced again', () => {
    const textNode = document.querySelector('#status').firstChild;

    setText({ selector: '#status', text: 'Au tour de rouge' });

    expect(document.querySelector('#status').firstChild).toBe(textNode);
  });

  it('looks for the element in the root it is given', () => {
    setText({ root: document.querySelector('#card'), selector: '.name', text: 'Rouge' });

    expect(document.querySelector('#card .name').textContent).toBe('Rouge');
  });

  it('clears the text with an empty one', () => {
    setText({ selector: '#status', text: '' });

    expect(document.querySelector('#status').textContent).toBe('');
  });

  it('does nothing when no element matches', () => {
    expect(() => setText({ selector: '#missing', text: 'Rouge' })).not.toThrow();
  });
});

describe('createElem', () => {
  it('creates an element with its class names and its text', () => {
    const elem = createElem({ tagName: 'p', className: 'setup-lead lead', text: 'Choisis un niveau.' });

    expect(elem.tagName).toBe('P');
    expect(elem.className).toBe('setup-lead lead');
    expect(elem.textContent).toBe('Choisis un niveau.');
  });

  it('creates an element without class names nor text', () => {
    const elem = createElem({ tagName: 'div' });

    expect(elem.hasAttribute('class')).toBe(false);
    expect(elem.textContent).toBe('');
  });

  it('keeps an empty text', () => {
    expect(createElem({ tagName: 'span', text: '' }).textContent).toBe('');
  });
});

describe('createIcon', () => {
  it('draws each path in a 24 px box, with lines that screen readers skip', () => {
    const iconElem = createIcon({ className: 'icon setup-icon', paths: ['M4 4h16', 'M12 4v16'] });

    expect(iconElem.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(iconElem.getAttribute('class')).toBe('icon setup-icon');
    expect(iconElem.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(iconElem.getAttribute('stroke-width')).toBe('2');
    expect(iconElem.getAttribute('aria-hidden')).toBe('true');
    expect(iconElem.getAttribute('focusable')).toBe('false');
    expect([...iconElem.children].map((pathElem) => pathElem.getAttribute('d')))
      .toEqual(['M4 4h16', 'M12 4v16']);
  });

  it('takes the width of lines that it is given', () => {
    expect(createIcon({ className: 'icon', paths: [], strokeWidth: 2.2 }).getAttribute('stroke-width'))
      .toBe('2.2');
  });

  it('fills a mark, such as the one of GitHub, without lines', () => {
    const iconElem = createIcon({ className: 'icon', paths: ['M0 0h24v24H0z'], isFilled: true });

    expect(iconElem.getAttribute('fill')).toBe('currentColor');
    expect(['stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin']
      .filter((name) => iconElem.hasAttribute(name))).toEqual([]);
    expect(iconElem.getAttribute('aria-hidden')).toBe('true');
  });

  it('draws lines unless it is told to fill', () => {
    const iconElem = createIcon({ className: 'icon', paths: [], isFilled: false });

    expect(iconElem.getAttribute('fill')).toBe('none');
    expect(iconElem.getAttribute('stroke')).toBe('currentColor');
  });
});

describe('setPlayerClass', () => {
  it('gives the class of one player and takes the other one away', () => {
    const elem = document.querySelector('#status');
    setPlayerClass({ elem, seat: 'red' });
    setPlayerClass({ elem, seat: 'yellow' });

    expect(elem.className).toBe('yellow-player');
  });

  it('takes any end of class it is given', () => {
    const elem = document.querySelector('#status');
    setPlayerClass({ elem, seat: 'red', suffix: '-seat' });

    expect(elem.className).toBe('red-seat');
  });

  it.each([undefined, 'green', 'toString'])('takes every class away for the player %s', (seat) => {
    const elem = document.querySelector('#status');
    setPlayerClass({ elem, seat: 'red' });
    setPlayerClass({ elem, seat });

    expect(elem.className).toBe('');
  });

  it('does nothing without an element', () => {
    expect(() => setPlayerClass({ elem: null, seat: 'red' })).not.toThrow();
  });
});
