const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const script = fs.readFileSync(path.join(__dirname, '../quiz.js'), 'utf8');

function setup({ begin = true } = {}) {
  class Element {
    handlers = {};
    children = [];
    parts = new Map();
    addEventListener(name, handler) { this.handlers[name] = handler; }
    setAttribute(name, value) { this[name] = value; }
    removeAttribute(name) { delete this[name]; }
    remove() { this.removed = true; }
    focus(options) { assert.equal(options.preventScroll, true); }
    replaceChildren(...items) { this.children = items; }
    append(...items) { this.children.push(...items); }
    querySelector(selector) {
      if (!this.parts.has(selector)) this.parts.set(selector, new Element());
      return this.parts.get(selector);
    }
    querySelectorAll(selector) { return this.children.map(child => child.querySelector(selector)); }
    pause() { this.paused = true; }
    async play() { this.paused = false; this.handlers.play?.(); }
  }
  const page = new Element();
  const $ = id => page.querySelector(id);
  $('quiz-clip').content = { firstElementChild: { cloneNode: () => new Element() } };
  const window = new Element();
  window.location = { hash: '#quiz' };
  vm.runInNewContext(script, { window, document: { getElementById: $, createElement: () => new Element() } });
  const click = id => $('quiz-' + id).handlers.click();
  const cards = selector => $('quiz-clips').querySelectorAll(selector);
  function tick(index) {
    const input = cards('input')[index];
    input.checked = !input.checked;
    input.handlers.change();
  }
  if (begin) click('begin');
  return { $, click, cards, tick, window };
}

test('Play all plays A, B, C once per round and leaves answers and navigation to the viewer', () => {
  const { $, cards, click, tick } = setup();
  for (const subject of ['man', 'woman', 'animals']) {
    cards('.quiz-start')[2].handlers.click();
    click('play-all');
    assert.equal(cards('video')[2].paused, true);
    const player = cards('.quiz-picture')[0].children[0];
    tick(1);
    for (const [index, letter] of [...'abc'].entries()) {
      assert.equal($('quiz-play-all').textContent, 'Stop');
      assert.equal(player.src, `assets/quiz/${subject}-${letter}.mp4`);
      assert.equal(cards('.quiz-picture')[index].children[0], player);
      assert.equal(cards('.quiz-switch')[index]['aria-pressed'], 'true');
      player.handlers.ended();
    }
    assert.equal(player.removed, true);
    assert.equal($('quiz-play-all').textContent, 'Play all');
    assert.equal(cards('input')[1].checked, true);
    assert.equal($('quiz-result').hidden, true);
    click('next');
  }
  assert.equal($('quiz-score').textContent, 'You spotted 3 out of 9');
});

test('stopping, changing clips, leaving or failing cancels even a queued end event', () => {
  for (const action of ['stop', 'individual', 'next', 'menu', 'error']) {
    const { $, cards, click, window } = setup();
    click('play-all');
    const player = cards('.quiz-picture')[0].children[0];
    if (action === 'stop') click('play-all');
    if (action === 'individual') cards('.quiz-switch')[2].handlers.click();
    if (action === 'next') click('next');
    if (action === 'menu') {
      window.location.hash = '#menu';
      window.handlers.hashchange();
    }
    if (action === 'error') {
      player.handlers.error();
      assert.equal(cards('.quiz-error')[0].hidden, false);
    }
    player.handlers.ended();
    assert.equal(player.paused, true);
    assert.equal(player.removed, true);
    assert.equal(player.src, 'assets/quiz/man-a.mp4');
    assert.equal($('quiz-play-all').textContent, 'Play all');
  }
});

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
  assert.equal($('quiz-score').textContent, 'You spotted 0 out of 9');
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
  assert.equal($('quiz-score').textContent, 'You spotted 5 out of 9');
  assert.deepEqual($('quiz-breakdown').children.map(item => item.children[1].textContent), ['1 of 3', '1 of 3', '3 of 3']);
  click('again');
  for (let i = 0; i < 3; i++) {
    assert.ok(cards('input').every(item => !item.checked));
    [0, 1, 2].forEach(tick);
    click('next');
  }
  assert.equal($('quiz-score').textContent, 'You spotted 9 out of 9');
});

test('a guide introduces the quiz without video players and Back preserves choices', () => {
  const { $, cards, click, tick } = setup({ begin: false });
  assert.equal($('quiz-intro').hidden, false);
  assert.equal($('quiz-status').hidden, true);
  assert.equal($('quiz-panel').hidden, true);
  assert.equal($('quiz-result').hidden, true);
  assert.equal(cards('video').length, 0);
  click('begin');
  assert.equal($('quiz-status').hidden, false);
  assert.equal($('quiz-panel').hidden, false);
  assert.equal($('quiz-progress').textContent, 'Round 1 of 3');
  tick(2);
  tick(0);
  assert.equal($('quiz-selection').textContent, 'You chose A and C');
  click('back');
  assert.equal($('quiz-intro').hidden, false);
  assert.equal($('quiz-status').hidden, true);
  assert.equal($('quiz-panel').hidden, true);
  click('begin');
  assert.deepEqual(cards('input').map(input => input.checked), [true, false, true]);
  click('play-all');
  const player = cards('.quiz-picture')[0].children[0];
  assert.match($('quiz-guide').textContent, /Playing A/);
  player.handlers.ended();
  assert.match($('quiz-guide').textContent, /Playing B/);
  player.handlers.ended();
  player.handlers.ended();
  assert.match($('quiz-guide').textContent, /Tick your choices/);
});

test('the reveal leads with the answer and shows every clip, even with no selections', () => {
  const { $, click } = setup();
  for (let i = 0; i < 3; i++) {
    assert.doesNotMatch($('quiz-title').textContent, /All nine/);
    click('next');
  }
  assert.equal($('quiz-title').textContent, 'All nine videos were made with AI.');
  const images = $('quiz-gallery').children.map(tile => tile.children[0].src);
  assert.equal(new Set(images).size, 9);
  assert.equal($('quiz-score').textContent, 'You spotted 0 out of 9');
  click('again');
  assert.equal($('quiz-result').hidden, true);
  assert.equal($('quiz-selection').textContent, 'No videos selected');
});
