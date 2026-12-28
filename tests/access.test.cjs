const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const { createVerifier } = require('../scripts/access-code.cjs');
const script = fs.readFileSync(path.join(__dirname, '../access.js'), 'utf8');

// Only a throwaway code is used here, independent of the published verifier.
const CODE = 'TEST-CODE';
const verifier = createVerifier(CODE);

test('the verifier contains only a salted code hash and its parameters', () => {
  assert.deepEqual(Object.keys(verifier).sort(), ['hash', 'iterations', 'kdf', 'salt']);
  assert.equal(verifier.kdf, 'PBKDF2-SHA256');
  assert.equal(verifier.iterations, 300000);
  assert.equal(Buffer.from(verifier.salt, 'base64').length, 16);
  assert.equal(Buffer.from(verifier.hash, 'base64').length, 32);
  const another = createVerifier(CODE);
  assert.notEqual(another.salt, verifier.salt);
  assert.notEqual(another.hash, verifier.hash);
  assert.throws(() => createVerifier('   '), /required/);
});

const IDS = ['start-screen', 'qr-start-screen', 'video-stage', 'qr-stage', 'access-form', 'access-code', 'access-error', 'access-submit', 'access-page', 'site-header', 'section-error',
  'open-film', 'open-presentation', 'presentation', 'deck-stage', 'deck-finish', 'slide-film-link', 'deck-open-film', 'deck-open-qr',
  'experience', 'film-open-presentation', 'film-skip-link', 'start',
  'open-quiz', 'quiz-experience', 'quiz-intro', 'quiz-intro-title', 'quiz-title', 'quiz-open-presentation', 'quiz-slide-link',
  'open-qr', 'qr-experience', 'qr-skip-link', 'qr-start', 'qr-open-presentation', 'qr-slide-film-link', 'qr-scams-film-link'];
const HIDDEN = ['site-header', 'presentation', 'experience', 'film-skip-link', 'qr-experience', 'qr-skip-link', 'quiz-experience', 'access-error', 'section-error'];
// Unlocking awaits WebCrypto PBKDF2, which runs off the event loop, so allow real
// time as well as a run of event-loop turns before the assertions look at the DOM.
const settle = async (ms = 400) => {
  const deadline = Date.now() + ms;
  do {
    for (let i = 0; i < 20; i++) await new Promise(resolve => setImmediate(resolve));
  } while (Date.now() < deadline);
};

function setup({ saved = null, blockedStorage = false, hash = '', fetchOk = true, crypto = webcrypto, offline } = {}) {
  const elements = new Map();
  const scripts = [];
  const listeners = {};
  let focused;
  for (const id of IDS) {
    elements.set(id, { value: '', hidden: HIDDEN.includes(id), disabled: false, textContent: '', innerHTML: '', handlers: {}, attributes: {},
      addEventListener(event, fn) { this.handlers[event] = fn; },
      setAttribute(name, value) { this.attributes[name] = value; },
      removeAttribute(name) { delete this.attributes[name]; },
      focus(options) { assert.equal(options.preventScroll, true); focused = id; },
    });
  }
  const $ = id => elements.get(id);
  const videos = ['experience', 'qr-experience', 'quiz-experience'].map(section => ({
    section, paused: false,
    pause() { this.paused = true; },
    closest(selector) { assert.equal(selector, '[hidden]'); return $(this.section).hidden ? $(this.section) : null; },
  }));
  const storage = {
    getItem() { if (blockedStorage) throw new Error('blocked'); return saved; },
    setItem(_key, value) { if (blockedStorage) throw new Error('blocked'); saved = value; },
  };
  // Assigning location.hash fires hashchange, as a browser does.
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
  let fetches = 0;
  const fetch = async url => {
    assert.equal(url, 'access-verifier.json');
    fetches++;
    if (!fetchOk) throw new TypeError('Failed to fetch');
    return { ok: true, json: async () => verifier };
  };
  vm.runInNewContext(script, {
    TextEncoder,
    window: {
      history: { replaceState(_state, _title, hash) { location.current = hash; } },
      checkTheCallerOffline: offline, sessionStorage: storage, location, fetch, crypto, atob: text => Buffer.from(text, 'base64').toString('binary'), addEventListener(event, fn) { (listeners[event] ??= []).push(fn); } },
    document: { getElementById: $, head: { append(node) { scripts.push(node); } },
      querySelectorAll(selector) {
        assert.equal(selector, 'video');
        return videos;
      },
      createElement(tag) { assert.equal(tag, 'script'); return { remove() { this.removed = true; } }; },
    },
  });
  async function enter(code) {
    $('access-code').value = code;
    let prevented = false;
    await $('access-form').handlers.submit({ preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
  }
  const click = id => { assert.equal($(id).disabled, false, `${id} is disabled`); $(id).handlers.click(); };
  const visible = () => IDS.filter(id => ['access-page', 'presentation', 'experience', 'qr-experience', 'quiz-experience'].includes(id) && !$(id).hidden);
  return { $, scripts, videos, enter, click, visible, location, fetches: () => fetches, focused: () => focused, saved: () => saved };
}

test('entry starts locked: no personal details, no player, no presentation, no video', async () => {
  const { visible, scripts, fetches } = setup();
  await settle();
  assert.deepEqual(visible(), ['access-page']);
  assert.equal(scripts.length, 0);
  assert.equal(fetches(), 0);
});

test('offline entry checks the embedded verifier and starts each section only on demand', async () => {
  const started = [];
  const offline = { verifier, sections: {
    film: () => started.push('film'), qr: () => started.push('qr'), presentation: () => started.push('presentation'),
    quiz: () => started.push('quiz'),
  } };
  const page = setup({ offline, fetchOk: false, blockedStorage: true });
  await page.enter('wrong');
  assert.deepEqual(page.visible(), ['access-page']);
  await page.enter(CODE);
  assert.deepEqual(page.visible(), ['presentation']);
  assert.deepEqual(started, ['presentation']);
  page.click('open-film');
  assert.deepEqual(page.visible(), ['experience']);
  assert.deepEqual(started, ['presentation', 'film']);
  page.click('open-qr');
  assert.deepEqual(page.visible(), ['qr-experience']);
  assert.deepEqual(started, ['presentation', 'film', 'qr']);
  page.click('open-quiz');
  assert.deepEqual(page.visible(), ['quiz-experience']);
  assert.deepEqual(started, ['presentation', 'film', 'qr', 'quiz']);
  assert.equal(page.fetches(), 0);
  assert.equal(page.scripts.length, 0);
});

test('the quiz loads on demand, pauses on exit and reuses its script', async () => {
  const { $, enter, click, scripts, visible, location, focused, videos } = setup({ hash: '#quiz' });
  await enter(CODE);
  assert.equal(location.hash, '#quiz');
  assert.equal($('open-quiz').disabled, true);
  assert.equal(scripts[0].src, 'quiz.js');
  scripts[0].onload();
  assert.deepEqual(visible(), ['quiz-experience']);
  assert.equal(focused(), 'quiz-intro-title');
  $('quiz-intro').hidden = true;
  videos[2].paused = false;
  click('open-presentation');
  assert.equal(scripts[1].src, 'presentation.js');
  scripts[1].onload();
  assert.deepEqual(visible(), ['presentation']);
  assert.equal(videos[2].paused, true);
  click('open-quiz');
  assert.equal(focused(), 'quiz-title');
  assert.equal(scripts.length, 2);
});

test('empty and incorrect codes give a readable error and keep everything else hidden', async () => {
  const { $, scripts, enter, visible, focused } = setup();
  await enter('   ');
  assert.match($('access-error').textContent, /enter your access code/);
  await enter('incorrect');
  assert.match($('access-error').textContent, /not recognised/);
  assert.equal($('access-code').attributes['aria-invalid'], 'true');
  assert.equal(focused(), 'access-code');
  assert.equal($('access-submit').disabled, false);
  assert.equal(scripts.length, 0);
  assert.deepEqual(visible(), ['access-page']);
  $('access-code').handlers.input();
  assert.equal($('access-error').hidden, true);
});

test('the code ignores case and outer spaces, opens the deck and remembers this session', async () => {
  const { scripts, enter, visible, saved, focused } = setup();
  await enter(' test-code ');
  assert.deepEqual(scripts.map(s => s.src), ['presentation.js']);
  scripts[0].onload();
  assert.deepEqual(visible(), ['presentation']);
  assert.equal(saved(), CODE);
  assert.equal(focused(), 'deck-stage');
});

test('the verifier is fetched once per page and a network failure is reported without revealing anything', async () => {
  const offline = setup({ fetchOk: false });
  await offline.enter(CODE);
  assert.match(offline.$('access-error').textContent, /Could not check your code/);
  assert.notEqual(offline.$('access-code').attributes['aria-invalid'], 'true');
  assert.deepEqual(offline.visible(), ['access-page']);
  const online = setup();
  await online.enter('wrong');
  await online.enter(CODE);
  assert.equal(online.fetches(), 1);
});

test('a malformed or legacy verifier cannot unlock the site', async () => {
  for (const invalid of [{ data: 'legacy' }, { ...verifier, hash: '' }, { ...verifier, iterations: 0 }]) {
    const page = setup({ offline: { verifier: invalid } });
    await page.enter(CODE);
    assert.deepEqual(page.visible(), ['access-page']);
    assert.match(page.$('access-error').textContent, /Could not check your code/);
    assert.equal(page.saved(), null);
  }
});

test('a browser without Web Crypto is told so', async () => {
  const { $, enter, visible } = setup({ crypto: {} });
  await enter(CODE);
  assert.match($('access-error').textContent, /up-to-date browser/);
  assert.deepEqual(visible(), ['access-page']);
});

test('choosing the film loads the player once, shows it, and the presentation button returns', async () => {
  const { $, scripts, enter, click, visible, location, focused } = setup({ hash: '#film' });
  await enter(CODE);
  assert.equal(location.hash, '#film');
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].src, 'app.js');
  assert.deepEqual(visible(), [], 'wait for the player script');
  assert.equal($('open-film').disabled, true);
  assert.equal($('open-presentation').disabled, true);
  scripts[0].onload();
  assert.deepEqual(visible(), ['experience']);
  assert.equal($('film-skip-link').hidden, false);
  assert.equal(focused(), 'start');
  click('open-presentation');
  assert.equal(scripts[1].src, 'presentation.js');
  scripts[1].onload();
  assert.equal(location.hash, '#slide-1');
  assert.deepEqual(visible(), ['presentation']);
  assert.equal($('film-skip-link').hidden, true);
  assert.equal(focused(), 'deck-stage');
  click('open-film');
  assert.equal(scripts.length, 2, 'the player is not downloaded twice');
  assert.deepEqual(visible(), ['experience']);
});

test('choosing the presentation loads its script rather than the film, and the two link to each other', async () => {
  const { scripts, enter, click, visible, location, focused } = setup();
  await enter(CODE);
  assert.equal(location.hash, '#slide-1');
  assert.equal(scripts[0].src, 'presentation.js');
  scripts[0].onload();
  assert.deepEqual(visible(), ['presentation']);
  assert.equal(focused(), 'deck-stage');
  click('slide-film-link');
  assert.equal(scripts[1].src, 'app.js');
  scripts[1].onload();
  assert.deepEqual(visible(), ['experience']);
  click('film-open-presentation');
  assert.equal(scripts.length, 2);
  assert.deepEqual(visible(), ['presentation']);
  location.hash = '#slide-16';
  click('deck-finish');
  assert.equal(location.hash, '#slide-1');
});

test('the closing page offers both films and a way back', async () => {
  const { scripts, enter, click, visible, location } = setup();
  await enter(CODE);
  scripts[0].onload();
  location.hash = '#slide-16';
  assert.deepEqual(visible(), ['presentation']);
  click('deck-open-film');
  assert.equal(scripts[1].src, 'app.js');
  scripts[1].onload();
  assert.deepEqual(visible(), ['experience']);
  click('open-presentation');
  assert.equal(location.hash, '#slide-16');
  click('deck-open-qr');
  assert.equal(scripts[2].src, 'qr.js');
  scripts[2].onload();
  assert.deepEqual(visible(), ['qr-experience']);
  assert.equal(location.hash, '#qr');
});

test('a link straight to a page or to the film opens it once the code is entered', async () => {
  const pageLink = setup({ hash: '#slide-4' });
  await pageLink.enter(CODE);
  assert.equal(pageLink.scripts[0].src, 'presentation.js');
  pageLink.scripts[0].onload();
  assert.deepEqual(pageLink.visible(), ['presentation']);
  const filmLink = setup({ hash: '#film' });
  await filmLink.enter(CODE);
  assert.equal(filmLink.scripts[0].src, 'app.js');
});

test('a remembered session reopens the deck only if its code matches the current verifier', async () => {
  const remembered = setup({ saved: CODE });
  await settle();
  assert.equal(remembered.scripts[0].src, 'presentation.js');
  remembered.scripts[0].onload();
  assert.deepEqual(remembered.visible(), ['presentation']);
  const stale = setup({ saved: 'OLD-CODE' });
  await settle();
  assert.deepEqual(stale.visible(), ['access-page']);
  assert.equal(stale.$('access-error').hidden, true, 'a stale session fails quietly');
  assert.equal(stale.$('access-submit').disabled, false);
});

test('entry works when browser storage is unavailable', async () => {
  const { enter, click, scripts, visible } = setup({ blockedStorage: true });
  await enter(CODE);
  scripts[0].onload();
  assert.deepEqual(visible(), ['presentation']);
  click('open-film');
  scripts[1].onload();
  assert.deepEqual(visible(), ['experience']);
});

test('choosing the QR film loads only its own script, shows it, and the presentation button returns', async () => {
  const { $, scripts, enter, click, visible, location, focused } = setup({ hash: '#qr' });
  await enter(CODE);
  assert.equal(location.hash, '#qr');
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].src, 'qr.js', 'neither the phone film nor the presentation is downloaded');
  assert.deepEqual(visible(), [], 'wait for the QR script');
  assert.equal($('open-qr').disabled, true);
  assert.equal($('open-film').disabled, true);
  scripts[0].onload();
  assert.deepEqual(visible(), ['qr-experience']);
  assert.equal($('qr-skip-link').hidden, false);
  assert.equal($('film-skip-link').hidden, true);
  assert.equal(focused(), 'qr-start');
  click('open-presentation');
  assert.equal(scripts[1].src, 'presentation.js');
  scripts[1].onload();
  assert.equal(location.hash, '#slide-1');
  assert.deepEqual(visible(), ['presentation']);
  assert.equal($('qr-skip-link').hidden, true);
  click('open-qr');
  assert.equal(scripts.length, 2, 'the QR script is not downloaded twice');
  assert.deepEqual(visible(), ['qr-experience']);
});

test('a link straight to the QR film opens it once the code is entered', async () => {
  const page = setup({ hash: '#qr' });
  await page.enter(CODE);
  assert.equal(page.scripts[0].src, 'qr.js');
  page.scripts[0].onload();
  assert.deepEqual(page.visible(), ['qr-experience']);
});

test('the QR film links across to the presentation page about QR codes', async () => {
  const { enter, click, scripts, location, visible } = setup({ hash: '#qr' });
  await enter(CODE);
  scripts[0].onload();
  click('qr-open-presentation');
  assert.equal(location.hash, '#slide-11');
  assert.equal(scripts[1].src, 'presentation.js');
  scripts[1].onload();
  assert.deepEqual(visible(), ['presentation']);
  click('qr-slide-film-link');
  assert.equal(location.hash, '#qr');
  assert.deepEqual(visible(), ['qr-experience']);
});

test('the two scams slide also links to the QR film', async () => {
  const { enter, click, location, scripts, visible } = setup({ hash: '#slide-12' });
  await enter(CODE);
  scripts[0].onload();
  click('qr-scams-film-link');
  assert.equal(location.hash, '#qr');
  assert.equal(scripts[1].src, 'qr.js');
  scripts[1].onload();
  assert.deepEqual(visible(), ['qr-experience']);
});

test('the quiz lesson and the AI-powered scams slide link to each other', async () => {
  const { enter, click, location, visible, scripts } = setup({ hash: '#quiz' });
  await enter(CODE);
  scripts[0].onload();
  click('quiz-open-presentation');
  assert.equal(location.hash, '#slide-12');
  assert.equal(scripts[1].src, 'presentation.js');
  scripts[1].onload();
  assert.deepEqual(visible(), ['presentation']);
  click('quiz-slide-link');
  assert.equal(location.hash, '#quiz');
  assert.deepEqual(visible(), ['quiz-experience']);
  assert.equal(scripts.length, 2);
});


test('old entry and menu bookmarks open slide one directly after entry', async () => {
  for (const hash of ['', '#projects', '#guide', '#menu', '#welcome']) {
    const page = setup({ hash });
    assert.equal(page.$('site-header').hidden, true);
    await page.enter(CODE);
    assert.equal(page.location.hash, '#slide-1');
    assert.equal(page.$('site-header').hidden, false);
    assert.deepEqual(page.scripts.map(script => script.src), ['presentation.js']);
    page.scripts[0].onload();
    assert.deepEqual(page.visible(), ['presentation']);
  }
});

test('each activity pauses on departure and Presentation resumes the last slide', async () => {
  const { $, enter, click, location, scripts, videos, visible } = setup();
  await enter(CODE);
  scripts[0].onload();
  for (const [i, name] of ['film', 'qr', 'quiz'].entries()) {
    const slide = '#slide-' + [8, 11, 12][i];
    location.hash = slide;
    click('open-' + name);
    scripts[i + 1].onload();
    assert.equal($('open-' + name).attributes['aria-current'], 'page');
    assert.equal($('open-presentation').attributes['aria-current'], undefined);
    videos[i].paused = false;
    click('open-presentation');
    assert.equal(videos[i].paused, true);
    assert.equal(location.hash, slide);
    assert.deepEqual(visible(), ['presentation']);
    assert.equal($('open-presentation').attributes['aria-current'], 'page');
  }
});

test('failed downloads keep navigation available and allow retry on the same hash', async () => {
  const { $, enter, click, scripts, visible } = setup();
  await enter(CODE);
  scripts[0].onerror();
  assert.equal(scripts[0].removed, true);
  assert.equal($('site-header').hidden, false);
  assert.match($('section-error').textContent, /presentation could not load/);
  click('open-presentation');
  scripts[1].onload();
  for (const [name, label] of [['film', 'film'], ['qr', 'QR code film'], ['quiz', 'video quiz']]) {
    click('open-' + name);
    scripts.at(-1).onerror();
    assert.deepEqual(visible(), ['presentation']);
    assert.match($('section-error').textContent, new RegExp(label + ' could not load'));
    click('open-' + name);
    assert.equal($('section-error').hidden, true);
    scripts.at(-1).onload();
    click('open-presentation');
  }
});

test('a pending script cannot take the viewer away from their selected slide', async () => {
  const { enter, click, scripts, location, visible } = setup();
  await enter(CODE);
  scripts[0].onload();
  click('open-qr');
  location.hash = '#slide-8';
  scripts[1].onload();
  assert.deepEqual(visible(), ['presentation']);
  click('open-film');
  location.hash = '#slide-11';
  scripts[2].onerror();
  assert.deepEqual(visible(), ['presentation']);
});

test('the shared code is masked by a native password field', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  assert.match(html, /<input id="access-code"[^>]*type="password"/);
});
