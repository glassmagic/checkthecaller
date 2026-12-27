/* A shared-code entry screen, not authentication: the pages and videos remain public.
   The presenter's personal details are the exception: they are published only as
   speaker.enc.json, sealed with the code (PBKDF2-SHA256 then AES-GCM, see
   scripts/private.cjs). Entering the code is the decryption, so the code itself is
   stored nowhere in the site. Keep this file and scripts/private.cjs in step. */
(() => {
  'use strict';
  const STORAGE_KEY = 'checkthecaller-access';
  const PRIVATE_URL = 'speaker.enc.json';
  // Each section's script downloads only when that section is first opened, so
  // choosing the presentation never starts a video download.
  const SCRIPTS = { film: 'app.js', qr: 'qr.js', quiz: 'quiz.js', presentation: 'presentation.js' };
  const NAMES = { film: 'The film', qr: 'The QR code film', quiz: 'The video quiz', presentation: 'The presentation' };
  const $ = id => document.getElementById(id);
  const ready = new Set();
  let unlocked = false;
  let pending = null;
  // make local embeds only the sealed payload and deferred section initialisers.
  const offline = window.checkTheCallerOffline;
  let payload = offline?.payload ?? null;
  let checking = false;

  const normalise = code => code.trim().toUpperCase();
  const bytes = text => Uint8Array.from(window.atob(text), character => character.charCodeAt(0));
  async function loadPayload() {
    if (payload) return payload;
    const response = await window.fetch(PRIVATE_URL);
    if (!response.ok) throw new Error('unavailable');
    payload = await response.json();
    return payload;
  }
  async function unseal(code) {
    const subtle = window.crypto?.subtle;
    if (!subtle) throw new Error('unsupported');
    const sealed = await loadPayload();
    const material = await subtle.importKey('raw', new TextEncoder().encode(normalise(code)), 'PBKDF2', false, ['deriveKey']);
    const key = await subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(sealed.salt), iterations: sealed.iterations }, material, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const plain = await subtle.decrypt({ name: 'AES-GCM', iv: bytes(sealed.iv) }, key, bytes(sealed.data));
    return JSON.parse(new TextDecoder().decode(plain));
  }
  function fill(fields) {
    for (const element of document.querySelectorAll('[data-private]')) element.textContent = fields[element.getAttribute('data-private')] ?? '';
  }
  function messageFor(error) {
    if (error.name === 'OperationError') return 'That code was not recognised. Please check it and try again.';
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
      fill(await unseal(code));
      unlock(normalise(code));
    } catch (error) {
      if (!quiet) {
        $('access-code').setAttribute('aria-invalid', String(error.name === 'OperationError'));
        showError(messageFor(error));
        $('access-code').focus({ preventScroll: true });
      }
    } finally {
      checking = false;
      setEntryBusy(false);
    }
  }

  function sectionFor(hash) {
    if (!hash || hash === '#projects') return 'projects';
    if (hash === '#welcome') return 'welcome';
    if (hash === '#guide') return 'guide';
    if (hash === '#film') return 'film';
    if (hash === '#qr') return 'qr';
    if (hash === '#quiz') return 'quiz';
    if (/^#slide-\d+$/.test(hash)) return 'presentation';
    return 'hub';
  }
  function setHubBusy(busy) {
    for (const id of ['open-film', 'open-qr', 'open-quiz', 'open-presentation', 'start-slides', 'guide-start']) $(id).disabled = busy;
  }
  function reveal(section) {
    $('world-entry').hidden = section !== 'projects' && section !== 'welcome';
    $('project-home').hidden = section !== 'projects';
    $('welcome-page').hidden = section !== 'welcome';
    $('access-page').hidden = section !== 'access';
    $('guide-page').hidden = section !== 'guide';
    if (section === 'guide') prepareGuide();
    $('hub').hidden = section !== 'hub';
    $('presentation').hidden = section !== 'presentation';
    $('experience').hidden = section !== 'film';
    $('film-skip-link').hidden = section !== 'film';
    $('qr-experience').hidden = section !== 'qr';
    $('qr-skip-link').hidden = section !== 'qr';
    $('quiz-experience').hidden = section !== 'quiz';
    // A hidden video keeps playing its sound, so stop whichever film was just left.
    for (const video of document.querySelectorAll('video')) if (video.closest('[hidden]')) video.pause();
    const focus = {
      projects: 'project-title', welcome: 'welcome-title', access: 'access-title', guide: 'guide-title',
      hub: 'hub-title', film: 'start', qr: 'qr-start', quiz: 'quiz-title', presentation: 'deck-stage',
    };
    $(focus[section]).focus({ preventScroll: true });
  }
  function load(section, onReady) {
    const src = SCRIPTS[section];
    if (!src || ready.has(src)) { onReady(); return; }
    if (offline) {
      offline.sections[section]();
      ready.add(src);
      onReady();
      return;
    }
    if (pending) return;
    $('hub-error').hidden = true;
    setHubBusy(true);
    const script = document.createElement('script');
    script.src = src;
    pending = script;
    script.onload = () => {
      pending = null;
      ready.add(src);
      setHubBusy(false);
      onReady();
    };
    script.onerror = () => {
      pending = null;
      script.remove();
      setHubBusy(false);
      if (sectionFor(window.location.hash) !== section) { route(); return; }
      reveal('hub');
      $('hub-error').textContent = `${NAMES[section]} could not load. Check your connection and try again.`;
      $('hub-error').hidden = false;
    };
    document.head.append(script);
  }
  // The address bar hash is the single source of truth for which section is open,
  // so the browser's Back button returns to the menu or the previous page.
  function route() {
    const section = sectionFor(window.location.hash);
    if (section !== 'projects' && !unlocked) { reveal('access'); return; }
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
  const guide = $('guide-video');
  function prepareGuide() {
    if (!guide.src) guide.src = 'assets/opening-links.mp4';
  }
  function playGuide() {
    prepareGuide();
    // Keep the play request in the click gesture. Native controls remain available
    // if a browser requires a second tap or if someone follows a direct link.
    guide.play().catch(() => {});
  }
  guide.addEventListener('error', () => { $('guide-retry').hidden = false; });
  $('guide-retry').addEventListener('click', () => {
    $('guide-retry').hidden = true;
    guide.load();
    playGuide();
  });
  $('open-guide').addEventListener('click', () => {
    go('#guide');
    playGuide();
  });
  for (const id of ['access-projects', 'welcome-projects']) $(id).addEventListener('click', () => go('#projects'));
  for (const id of ['open-project', 'guide-back', 'hub-welcome']) $(id).addEventListener('click', () => go('#welcome'));
  for (const id of ['open-film', 'deck-open-film', 'slide-film-link']) $(id).addEventListener('click', () => go('#film'));
  for (const id of ['open-qr', 'deck-open-qr', 'qr-slide-film-link']) $(id).addEventListener('click', () => go('#qr'));
  for (const id of ['open-quiz', 'quiz-slide-link']) $(id).addEventListener('click', () => go('#quiz'));
  // Keep these links in step with the QR code and AI-powered scams pages.
  $('qr-open-presentation').addEventListener('click', () => go('#slide-11'));
  $('quiz-open-presentation').addEventListener('click', () => go('#slide-12'));
  for (const id of ['open-presentation', 'film-open-presentation', 'start-slides', 'guide-start']) $(id).addEventListener('click', () => go('#slide-1'));
  for (const id of ['deck-menu', 'film-menu', 'qr-menu', 'quiz-menu', 'deck-finish', 'welcome-menu']) $(id).addEventListener('click', () => go('#menu'));
  window.addEventListener('hashchange', route);
  // The public home is already visible. Keep initial keyboard focus at the top.
  if (window.location.hash) route();
  try {
    const saved = window.sessionStorage.getItem(STORAGE_KEY);
    if (saved) tryCode(saved, { quiet: true });
  } catch (_error) { /* Private browsing can disable storage; entry still works. */ }
})();
