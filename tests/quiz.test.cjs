const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const script = fs.readFileSync(path.join(__dirname, '../quiz.js'), 'utf8');

function setup() {
  class Element {
    handlers = {};
    children = [];
    parts = new Map();
    addEventListener(name, handler) { this.handlers[name] = handler; }
    setAttribute(name, value) { this[name] = value; }
    focus(options) { assert.equal(options.preventScroll, true); }
    replaceChildren(...items) { this.children = items; }
    append(...items) { this.children.push(...items); }
    querySelector(selector) {
      if (!this.parts.has(selector)) this.parts.set(selector, new Element());
      return this.parts.get(selector);
    }
    querySelectorAll(selector) { return this.children.map(child => child.querySelector(selector)); }
    pause() { this.paused = true; }
    async play() { this.paused = false; this.handlers.play(); }
  }
  const page = new Element();
  const $ = id => page.querySelector(id);
  $('quiz-clip').content = { firstElementChild: { cloneNode: () => new Element() } };
  vm.runInNewContext(script, { document: { getElementById: $, createElement: () => new Element() } });
  const click = id => $('quiz-' + id).handlers.click();
  const cards = selector => $('quiz-clips').querySelectorAll(selector);
  function tick(index) {
    const input = cards('input')[index];
    input.checked = !input.checked;
    input.handlers.change();
  }
  return { $, click, cards, tick };
}

test('each round has three distinct clips, shows no early feedback and pauses the previous clip', () => {
  const { $, cards, click } = setup();
  for (const subject of ['man', 'woman', 'animals']) {
    assert.equal($('quiz-result').hidden, true);
    const videos = cards('video');
    assert.deepEqual(videos.map(v => v.src), [...'abc'].map(letter => `assets/quiz/${subject}-${letter}.mp4`));
    cards('.quiz-start')[0].handlers.click();
    assert.equal(videos[0].paused, false);
    cards('.quiz-switch')[1].handlers.click();
    assert.equal(videos[0].paused, true);
    assert.equal(videos[1].paused, false);
    click('next');
    assert.equal(videos[1].paused, true);
  }
  assert.equal($('quiz-title').textContent, 'You spotted 0 out of 9');
  assert.equal($('quiz-result').hidden, false);
  assert.equal(cards('video').length, 0);
});

test('answers survive navigation, edits count once and replay clears every round', () => {
  const { $, cards, click, tick } = setup();
  tick(0);
  tick(2);
  click('next');
  tick(1);
  click('back');
  assert.deepEqual(cards('input').map(item => item.checked), [true, false, true]);
  tick(0);
  click('next');
  assert.equal(cards('input')[1].checked, true);
  click('next');
  tick(0);
  tick(1);
  tick(2);
  click('next');
  assert.equal($('quiz-title').textContent, 'You spotted 5 out of 9');
  assert.deepEqual($('quiz-breakdown').children.map(item => item.children[1].textContent), ['1 of 3', '1 of 3', '3 of 3']);
  click('again');
  for (let i = 0; i < 3; i++) {
    assert.ok(cards('input').every(item => !item.checked));
    [0, 1, 2].forEach(tick);
    click('next');
  }
  assert.equal($('quiz-title').textContent, 'You spotted 9 out of 9');
});
