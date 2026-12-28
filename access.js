/* Shared-code entry for the public site. Keep the verifier format and
   normalisation in sync with scripts/access-code.cjs. */
(() => {
  'use strict';
  const STORAGE_KEY = 'checkthecaller-access';
  const VERIFIER_URL = 'access-verifier.json';
  // Each section's script downloads only when that section is first opened, so
  // choosing the presentation never starts a video download.
  const SCRIPTS = { film: 'app.js', qr: 'qr.js', quiz: 'quiz.js', presentation: 'presentation.js' };
  const NAMES = { film: 'The film', qr: 'The QR code film', quiz: 'The video quiz', presentation: 'The presentation' };
  const $ = id => document.getElementById(id);
  const ready = new Set();
  let unlocked = false;
  let pending = null;
  // make local embeds only the verifier and deferred section initialisers.
  const offline = window.checkTheCallerOffline;
  let verifier = offline?.verifier ?? null;
  let checking = false;

  const normalise = code => code.trim().toUpperCase();
  const bytes = text => Uint8Array.from(window.atob(text), character => character.charCodeAt(0));
  async function loadVerifier() {
    if (verifier) return verifier;
    const response = await window.fetch(VERIFIER_URL);
    if (!response.ok) throw new Error('unavailable');
    verifier = await response.json();
    return verifier;
  }
  async function matchesCode(code) {
    const subtle = window.crypto?.subtle;
    if (!subtle) throw new Error('unsupported');
    const { kdf, iterations, salt, hash } = await loadVerifier();
    const saltBytes = bytes(salt);
    const expected = bytes(hash);
    if (kdf !== 'PBKDF2-SHA256' || iterations !== 300000 || saltBytes.length !== 16 || expected.length !== 32) {
      throw new Error('invalid verifier');
    }
    const material = await subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
    const result = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations }, material, 256);
    const actual = new Uint8Array(result);
    let difference = 0;
    for (let i = 0; i < actual.length; i++) difference |= actual[i] ^ expected[i];
    return difference === 0;
  }
  function messageFor(error) {
    if (error.message === 'unsupported') return 'This browser cannot open the site. Please use an up-to-date browser such as Safari, Chrome, Edge or Firefox.';
    return offline
      ? 'Could not check your code. Please reopen the HTML file and try again.'
      : 'Could not check your code. Check your connection and try again.';
  }
  function showError(message) {
    $('access-error').textContent = message;
    $('access-error').hidden = false;
  }
  function setEntryBusy(busy) {
    $('access-submit').disabled = busy;
    if (busy) $('access-submit').textContent = 'Checking your code…';
    else $('access-submit').innerHTML = 'Continue <span aria-hidden="true">→</span>';
  }
  async function tryCode(code, { quiet = false } = {}) {
    if (checking) return;
    checking = true;
    setEntryBusy(true);
    try {
      const candidate = normalise(code);
      if (await matchesCode(candidate)) {
        unlock(candidate);
      } else if (!quiet) {
        $('access-code').setAttribute('aria-invalid', 'true');
        showError('That code was not recognised. Please check it and try again.');
        $('access-code').focus({ preventScroll: true });
      }
    } catch (error) {
      if (!quiet) {
        $('access-code').setAttribute('aria-invalid', 'false');
        showError(messageFor(error));
        $('access-code').focus({ preventScroll: true });
      }
    } finally {
      checking = false;
      setEntryBusy(false);
    }
  }

  let lastSlide = '#slide-1';
  function sectionFor(hash) {
    if (hash === '#film') return 'film';
    if (hash === '#qr') return 'qr';
    if (hash === '#quiz') return 'quiz';
    return 'presentation';
  }
  function setNavBusy(busy) {
    for (const name of Object.keys(SCRIPTS)) $('open-' + name).disabled = busy;
  }
  function reveal(section) {
    for (const name of Object.keys(SCRIPTS)) {
      const item = $('open-' + name);
      if (name === section) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    }
    if (section === 'presentation') lastSlide = window.location.hash;
    $('presentation').hidden = section !== 'presentation';
    $('experience').hidden = section !== 'film';
    $('film-skip-link').hidden = section !== 'film';
    $('qr-experience').hidden = section !== 'qr';
    $('qr-skip-link').hidden = section !== 'qr';
    $('quiz-experience').hidden = section !== 'quiz';
    // A hidden video keeps playing its sound, so stop whichever film was just left.
    for (const video of document.querySelectorAll('video')) if (video.closest('[hidden]')) video.pause();
    const focus = {
      film: $('start-screen').hidden ? 'video-stage' : 'start',
      qr: $('qr-start-screen').hidden ? 'qr-stage' : 'qr-start',
      quiz: $('quiz-intro').hidden ? 'quiz-title' : 'quiz-intro-title',
      presentation: 'deck-stage',
    };
    $(focus[section]).focus({ preventScroll: true });
  }
  function load(section, onReady) {
    $('section-error').hidden = true;
    const src = SCRIPTS[section];
    if (!src || ready.has(src)) { onReady(); return; }
    if (offline) {
      offline.sections[section]();
      ready.add(src);
      onReady();
      return;
    }
    if (pending) return;
    setNavBusy(true);
    const script = document.createElement('script');
    script.src = src;
    pending = script;
    script.onload = () => {
      pending = null;
      ready.add(src);
      setNavBusy(false);
      onReady();
    };
    script.onerror = () => {
      pending = null;
      script.remove();
      setNavBusy(false);
      if (sectionFor(window.location.hash) !== section) { route(); return; }
      $('section-error').textContent = `${NAMES[section]} could not load. Check your connection and try again.`;
      $('section-error').hidden = false;
    };
    document.head.append(script);
  }
  // Normalise old menu and welcome bookmarks without adding an extra Back step.
  function route() {
    if (!unlocked) return;
    const section = sectionFor(window.location.hash);
    if (section === 'presentation' && !/^#slide-([1-9]|1[0-6])$/.test(window.location.hash)) {
      window.history.replaceState(null, '', lastSlide);
    }
    load(section, () => {
      if (sectionFor(window.location.hash) === section) reveal(section);
      else route(); // The viewer navigated away while the script was loading.
    });
  }
  function go(hash) {
    if (window.location.hash === hash) route();
    else window.location.hash = hash;
  }
  function unlock(code) {
    unlocked = true;
    $('access-page').hidden = true;
    $('site-header').hidden = false;
    $('access-code').value = '';
    try { window.sessionStorage.setItem(STORAGE_KEY, code); } catch (_error) { /* Storage is optional. */ }
    route();
  }

  $('access-form').addEventListener('submit', event => {
    event.preventDefault();
    const code = $('access-code').value;
    if (!normalise(code)) {
      $('access-code').setAttribute('aria-invalid', 'true');
      showError('Please enter your access code.');
      $('access-code').focus({ preventScroll: true });
      return undefined;
    }
    $('access-code').removeAttribute('aria-invalid');
    $('access-error').hidden = true;
    return tryCode(code);
  });
  $('access-code').addEventListener('input', () => {
    $('access-code').removeAttribute('aria-invalid');
    $('access-error').hidden = true;
  });
  for (const id of ['open-film', 'deck-open-film', 'slide-film-link']) $(id).addEventListener('click', () => go('#film'));
  for (const id of ['open-qr', 'deck-open-qr', 'qr-slide-film-link', 'qr-scams-film-link']) $(id).addEventListener('click', () => go('#qr'));
  for (const id of ['open-quiz', 'quiz-slide-link']) $(id).addEventListener('click', () => go('#quiz'));
  // Keep these links in step with the QR code and AI-powered scams pages.
  $('qr-open-presentation').addEventListener('click', () => go('#slide-11'));
  $('quiz-open-presentation').addEventListener('click', () => go('#slide-12'));
  for (const id of ['open-presentation', 'film-open-presentation']) $(id).addEventListener('click', () => go(lastSlide));
  $('deck-finish').addEventListener('click', () => go('#slide-1'));
  for (const [link, stage] of [['film-skip-link', 'video-stage'], ['qr-skip-link', 'qr-stage']]) {
    $(link).addEventListener('click', event => {
      event.preventDefault();
      const prefix = stage === 'qr-stage' ? 'qr-' : '';
      const target = $(prefix + 'start-screen').hidden ? stage : prefix + 'start';
      $(target).focus();
    });
  }
  window.addEventListener('hashchange', route);
  try {
    const saved = window.sessionStorage.getItem(STORAGE_KEY);
    if (saved) tryCode(saved, { quiet: true });
  } catch (_error) { /* Private browsing can disable storage; entry still works. */ }
})();
