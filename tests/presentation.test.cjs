const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'presentation.js'), 'utf8');
const PAGE_IDS = [...html.matchAll(/<article class="slide[^"]*" id="(slide-\d+)"/g)].map(match => match[1]);

function setup({ hash = '', room = 600, blocks = {} } = {}) {
  const listeners = {};
  let focused;
  const pages = PAGE_IDS.map(id => ({
    id, hidden: id !== 'slide-1',
    heading: { textContent: id, focus(options) { assert.equal(options.preventScroll, true); focused = id; } },
    classList: { add() {}, remove() {} },
    get offsetHeight() { return this.querySelectorAll().reduce((height, item) => height + (item.hidden ? 0 : item.height), 0); },
    querySelectorAll() { return blocks[id] || []; },
    querySelector(selector) { assert.equal(selector, 'h2'); return this.heading; },
  }));
  const stage = { scrollTop: 40, clientWidth: 960, style: { setProperty(name, value) { this[name] = value; } }, querySelectorAll(selector) { assert.equal(selector, '.slide'); return pages; } };
  const elements = {
    'deck-stage': stage,
    'deck-jump': { options: [], handlers: {}, append(option) { this.options.push(option); }, addEventListener(event, fn) { this.handlers[event] = fn; } },
    'deck-progress': { value: 1, offsetHeight: 5 },
    'deck-back': { disabled: false, handlers: {}, addEventListener(event, fn) { this.handlers[event] = fn; } },
    'deck-replay': { handlers: {}, addEventListener(event, fn) { this.handlers[event] = fn; } },
    'deck-next': { hidden: false, handlers: {}, addEventListener(event, fn) { this.handlers[event] = fn; } },
    'deck-count': { textContent: '' },
    'deck-part': { textContent: '' },
    'deck-controls': { offsetHeight: 65 }, 'site-header': { offsetHeight: 80 },
    presentation: { hidden: false },
  };
  const location = {
    current: hash,
    get hash() { return this.current; },
    set hash(value) {
      const next = value.startsWith('#') ? value : `#${value}`;
      if (next === this.current) return;
      this.current = next;
      for (const fn of listeners.hashchange || []) fn();
    },
  };
  vm.runInNewContext(script, {
    ResizeObserver: class { observe() {} },
    window: { location, innerHeight: room + 160, getComputedStyle() { return { marginBottom: "10px" }; }, addEventListener(event, fn) { (listeners[event] ??= []).push(fn); } },
    document: {
      fonts: { addEventListener() {} },
      createElement(tag) { assert.equal(tag, 'option'); return {}; },
      getElementById(id) { assert.ok(id in elements, `Missing element: ${id}`); return elements[id]; },
      addEventListener(event, fn) { (listeners[event] ??= []).push(fn); },
    },
  });
  const shown = () => pages.filter(page => !page.hidden).map(page => page.id);
  const key = (name, extra = {}) => {
    const event = { key: name, target: { tagName: 'DIV' }, prevented: false, preventDefault() { this.prevented = true; }, ...extra };
    for (const fn of listeners.keydown) fn(event);
    return event;
  };
  return { $: id => elements[id], pages, stage, shown, key, location, focused: () => focused, resize: () => listeners.resize[0]() };
}

test('sixteen pages, starting on the first', () => {
  const { $, pages, stage, shown, focused } = setup();
  assert.equal(pages.length, 16);
  assert.deepEqual(PAGE_IDS, Array.from({ length: 16 }, (_, i) => `slide-${i + 1}`));
  assert.deepEqual(shown(), ['slide-1']);
  assert.equal($('deck-count').textContent, '1 of 16');
  assert.equal($('deck-back').disabled, true);
  assert.equal($('deck-next').hidden, false);
  assert.equal(focused(), 'slide-1');
  assert.equal(stage.scrollTop, 0);
});

test('Next and Back move one page, update the address and focus the new heading', () => {
  const { $, shown, location, focused } = setup();
  $('deck-next').handlers.click();
  assert.equal(location.hash, '#slide-2');
  assert.deepEqual(shown(), ['slide-2']);
  assert.equal($('deck-count').textContent, '2 of 16');
  assert.equal($('deck-back').disabled, false);
  assert.equal(focused(), 'slide-2');
  $('deck-back').handlers.click();
  assert.equal(location.hash, '#slide-1');
  assert.deepEqual(shown(), ['slide-1']);
  $('deck-back').handlers.click();
  assert.deepEqual(shown(), ['slide-1'], 'Back stops at the first page');
});

test('the repeated email page leads to the closing page, which hides Next', () => {
  const { $, shown, location } = setup({ hash: '#slide-13' });
  assert.deepEqual(shown(), ['slide-13']);
  assert.equal($('deck-next').hidden, false);
  $('deck-next').handlers.click();
  assert.deepEqual(shown(), ['slide-14']);
  assert.equal($('deck-count').textContent, '14 of 16');
  assert.equal($('deck-next').hidden, false);
  $('deck-next').handlers.click();
  assert.deepEqual(shown(), ['slide-15']);
  assert.equal($('deck-count').textContent, '15 of 16');
  assert.equal($('deck-next').hidden, false);
  $('deck-next').handlers.click();
  assert.deepEqual(shown(), ['slide-16']);
  assert.equal($('deck-count').textContent, '16 of 16');
  assert.equal($('deck-next').hidden, true);
  $('deck-next').handlers.click();
  assert.equal(location.hash, '#slide-16');
  assert.deepEqual(shown(), ['slide-16']);
  $('deck-back').handlers.click();
  assert.deepEqual(shown(), ['slide-15']);
  assert.equal($('deck-next').hidden, false);
});

test('arrow, page and Home/End keys move between pages', () => {
  const { shown, key } = setup();
  assert.equal(key('ArrowRight').prevented, true);
  assert.deepEqual(shown(), ['slide-2']);
  key('PageDown');
  assert.deepEqual(shown(), ['slide-3']);
  key('ArrowLeft');
  assert.deepEqual(shown(), ['slide-2']);
  key('PageUp');
  assert.deepEqual(shown(), ['slide-1']);
  key('End');
  assert.deepEqual(shown(), ['slide-16']);
  key('Home');
  assert.deepEqual(shown(), ['slide-1']);
  assert.equal(key('Enter').prevented, false, 'other keys are left alone');
});

test('keys are ignored while typing, with modifiers, or when the presentation is hidden', () => {
  const { $, shown, key } = setup();
  assert.equal(key('ArrowRight', { target: { tagName: 'INPUT' } }).prevented, false);
  assert.equal(key('ArrowRight', { ctrlKey: true }).prevented, false);
  $('presentation').hidden = true;
  assert.equal(key('ArrowRight').prevented, false);
  assert.deepEqual(shown(), ['slide-1']);
});

test('page numbers in the address are clamped and other addresses leave the page alone', () => {
  assert.deepEqual(setup({ hash: '#slide-99' }).shown(), ['slide-16']);
  assert.deepEqual(setup({ hash: '#slide-0' }).shown(), ['slide-1']);
  const { shown, location } = setup({ hash: '#slide-5' });
  assert.deepEqual(shown(), ['slide-5']);
  location.hash = '#film';
  assert.deepEqual(shown(), ['slide-5']);
  location.hash = '#slide-7';
  assert.deepEqual(shown(), ['slide-7']);
});

test('the slide list and progress follow jumps and keyboard navigation', () => {
  const { $, shown, key } = setup();
  const jump = $('deck-jump');
  assert.equal(jump.options.length, 16);
  assert.equal(jump.options[11].textContent, '12. slide-12');
  jump.selectedIndex = 11;
  jump.handlers.change();
  assert.deepEqual(shown(), ['slide-12']);
  assert.equal($('deck-progress').value, 12);
  key('ArrowRight');
  assert.equal(jump.selectedIndex, 12);
  assert.equal($('deck-progress').value, 13);
});

test('Back and Next step through whole blocks before changing slides', () => {
  const items = [180, 205, 300].map(height => ({ height }));
  const { $, key, stage, location, resize } = setup({ room: 400, hash: '#slide-8', blocks: { 'slide-8': items } });
  assert.equal(stage.style['--frame'], '400px');
  assert.deepEqual(items.map(item => item.hidden), [false, false, true]);
  assert.equal($('deck-part').textContent, 'Screen 1/2');
  $('deck-next').handlers.click();
  assert.equal(location.hash, '#slide-8');
  assert.deepEqual(items.map(item => item.hidden), [true, true, false]);
  key('ArrowRight');
  assert.equal(location.hash, '#slide-9');
  assert.equal($('deck-part').textContent, '');
  $('deck-back').handlers.click();
  assert.equal(location.hash, '#slide-8');
  assert.equal($('deck-part').textContent, 'Screen 2/2');
  items[0].height = 300;
  resize();
  assert.equal($('deck-part').textContent, 'Screen 3/3');
  key('ArrowLeft');
  assert.deepEqual(items.map(item => item.hidden), [true, false, true]);
});

test('a short last screen shares the preceding examples when both groups fit', () => {
  const items = [130, 130, 130, 90].map(height => ({ height }));
  const { $, key } = setup({ room: 400, hash: '#slide-12', blocks: { 'slide-12': items } });
  assert.equal($('deck-part').textContent, 'Screen 1/2');
  assert.deepEqual(items.map(item => item.hidden), [false, false, true, true]);
  key('ArrowRight');
  assert.deepEqual(items.map(item => item.hidden), [true, true, false, false]);
});

test('the last slide keeps Next until the last screen, and arrow keys stop there', () => {
  const { $, key } = setup({ hash: '#slide-16', blocks: { 'slide-16': [{ height: 400 }, { height: 300 }] } });
  assert.equal($('deck-next').hidden, false);
  key('ArrowRight');
  assert.equal($('deck-next').hidden, true);
  key('ArrowRight');
  assert.equal($('deck-part').textContent, 'Screen 2/2');
});

test('replaying a demonstration only restarts the visible slide and keeps its address', () => {
  const { $, pages, location, shown } = setup({ hash: '#slide-10' });
  const calls = [];
  pages[9].classList = { add: name => calls.push('+' + name), remove: name => calls.push('-' + name) };
  $('deck-replay').handlers.click();
  assert.deepEqual(calls, ['+restarting', '-restarting']);
  assert.deepEqual(shown(), ['slide-10']);
  assert.equal(location.hash, '#slide-10');
});
