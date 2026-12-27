/* Page-by-page navigation. The 16 slide addresses stay the same on every device. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const stage = $('deck-stage');
  const pages = Array.from(stage.querySelectorAll('.slide'));
  const total = pages.length;
  const jump = $('deck-jump');
  pages.forEach((page, index) => {
    const option = document.createElement('option');
    option.textContent = (index + 1) + '. ' + page.querySelector('h2').textContent;
    jump.append(option);
  });
  jump.addEventListener('change', () => goTo(jump.selectedIndex));

  // Keep each card, example or link intact. A panel heading repeats when its
  // examples continue on another screen. Never copy interactive elements.
  const blocks = [
    '.slide-welcome a', '.trace', '.trace + .stack > *', '.berg-row', '.iceberg + .stack > *',
    '.route li', '.route-end', '.phone-mock', '.detail-list li', '.photo-slide > .card',
    '.branch-card', '.response', '.strip', '.step', '.howto', '.qr-card', '.never-list li',
    '.scam-examples li', '.other-scams', '.habit', '.advice-list li', '.closing-line', '.closing-actions',
  ].join(', ');
  let current = -1;
  let part = 0;
  let parts = [0];
  let items = [];
  let backwards = false;

  function showRange(start, end) {
    items.forEach((item, index) => {
      const hidden = index < start || index >= end;
      if (item.hidden !== hidden) item.hidden = hidden;
    });
  }

  // Restart the CSS sequence on this screen only. Leave its links, focus,
  // page position and hash alone, even when the viewer replays mid-animation.
  function replay() {
    const page = pages[current];
    page.classList.add('restarting');
    void page.offsetWidth;
    page.classList.remove('restarting');
  }
  $('deck-replay').addEventListener('click', replay);

  function displayPart() {
    showRange(parts[part], parts[part + 1] ?? items.length);
    $('deck-back').disabled = current === 0 && part === 0;
    $('deck-next').hidden = current === total - 1 && part === parts.length - 1;
    $('deck-count').textContent = `${current + 1} of ${total}`;
    $('deck-part').textContent = parts.length > 1 ? `Screen ${part + 1}/${parts.length}` : '';
  }

  // A full first screen can leave a lone example or link on the next one.
  // Move whole items forward only if both screens fit and are better balanced.
  function balanceParts(height, room) {
    for (let i = parts.length - 1; i > 0; i--) {
      const start = parts[i - 1];
      const end = parts[i + 1] ?? items.length;
      let best = Infinity;
      for (let split = parts[i]; split > start; split--) {
        const right = height(split, end);
        if (right > room) break;
        const left = height(start, split);
        if (left > room) continue;
        // Prefer a break between groups, e.g. the two phone security panels.
        const sameGroup = items[split - 1].parentElement === items[split].parentElement;
        const cost = Math.abs(left - right) + (sameGroup ? room * .15 : 0);
        if (cost < best) {
          parts[i] = split;
          best = cost;
        }
        if (right >= left) break;
      }
    }
  }

  function layout() {
    if (current < 0 || !stage.clientWidth) return;
    const page = pages[current];
    const room = Math.floor(window.innerHeight - $('site-header').offsetHeight -
      $('deck-controls').offsetHeight - $('deck-progress').offsetHeight -
      parseFloat(window.getComputedStyle($('deck-progress')).marginBottom));
    stage.style.setProperty('--frame', Math.max(0, room) + 'px');
    const anchor = parts[part];
    parts = [0];
    page.classList.remove('continued');
    showRange(0, items.length);
    if (page.offsetHeight > room && items.length > 1) {
      page.classList.add('continued');
      page.classList.add('measuring');
      // Balancing often needs the same line-wrapped groups as the first pass.
      // Share measurements only during this layout so zoom and font changes
      // always get fresh sizes.
      const heights = new Map();
      function height(start, end) {
        const key = start * (items.length + 1) + end;
        if (!heights.has(key)) {
          showRange(start, end);
          heights.set(key, page.offsetHeight);
        }
        return heights.get(key);
      }
      let first = 0;
      for (let index = 1; index < items.length; index++) {
        if (height(first, index + 1) > room) {
          first = index;
          parts.push(first);
        }
      }
      balanceParts(height, room);
      page.classList.remove('measuring');
    }
    part = parts.length - 1;
    while (part > 0 && parts[part] > anchor) part--;
    displayPart();
  }

  const fromHash = () => {
    const match = /^#slide-(\d+)$/.exec(window.location.hash);
    return match ? Math.min(total, Math.max(1, Number(match[1]))) - 1 : null;
  };
  function show(index) {
    if (index === current) return;
    current = index;
    jump.selectedIndex = index;
    $('deck-progress').value = index + 1;
    pages.forEach((page, position) => { page.hidden = position !== index; });
    items = Array.from(pages[index].querySelectorAll(blocks));
    parts = [0];
    part = 0;
    displayPart();
    layout();
    if (backwards) {
      part = parts.length - 1;
      backwards = false;
      displayPart();
    }
    stage.scrollTop = 0;
    pages[index].querySelector('h2').focus({ preventScroll: true });
  }
  function goTo(index, last = false) {
    const target = Math.max(0, Math.min(total - 1, index));
    if (target === current) {
      part = last ? parts.length - 1 : 0;
      displayPart();
      return;
    }
    backwards = last;
    window.location.hash = '#slide-' + (target + 1);
  }
  function move(delta) {
    if (part + delta >= 0 && part + delta < parts.length) {
      part += delta;
      displayPart();
      replay();
      pages[current].querySelector('h2').focus({ preventScroll: true });
    } else if (current + delta >= 0 && current + delta < total) {
      goTo(current + delta, delta < 0);
    }
  }
  window.addEventListener('hashchange', () => {
    const index = fromHash();
    if (index !== null) show(index);
  });
  $('deck-back').addEventListener('click', () => move(-1));
  $('deck-next').addEventListener('click', () => move(1));
  document.addEventListener('keydown', event => {
    if ($('presentation').hidden || event.altKey || event.ctrlKey || event.metaKey) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target?.tagName)) return;
    if (['ArrowRight', 'PageDown'].includes(event.key)) move(1);
    else if (['ArrowLeft', 'PageUp'].includes(event.key)) move(-1);
    else if (event.key === 'Home') goTo(0);
    else if (event.key === 'End') goTo(total - 1, true);
    else return;
    event.preventDefault();
  });
  show(fromHash() ?? 0);
  // The initial script can run while access.js still has the deck hidden.
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(layout);
    for (const element of [stage, $('site-header'), $('deck-controls')]) observer.observe(element);
  } else {
    new MutationObserver(layout).observe($('presentation'), { attributes: true, attributeFilter: ['hidden'] });
  }
  window.addEventListener('resize', layout);
  document.fonts?.addEventListener?.('loadingdone', layout);
})();
