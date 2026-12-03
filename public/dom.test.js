// @vitest-environment jsdom
import {
  beforeEach, describe, expect, it,
} from 'vitest';
import { setText } from './dom.js';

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
