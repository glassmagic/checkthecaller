/* Loaded only when the video quiz opens. The offline build embeds the posters
   and points these same video paths at the files beside index.html. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const rounds = [
    { name: 'The man', title: 'On the hill', clips: [
      ['assets/quiz/man-a.mp4', 'assets/quiz/man-a.jpg'],
      ['assets/quiz/man-b.mp4', 'assets/quiz/man-b.jpg'],
      ['assets/quiz/man-c.mp4', 'assets/quiz/man-c.jpg'],
    ] },
    { name: 'The woman', title: 'On the beach', clips: [
      ['assets/quiz/woman-a.mp4', 'assets/quiz/woman-a.jpg'],
      ['assets/quiz/woman-b.mp4', 'assets/quiz/woman-b.jpg'],
      ['assets/quiz/woman-c.mp4', 'assets/quiz/woman-c.jpg'],
    ] },
    { name: 'The animals', title: 'In the village', clips: [
      ['assets/quiz/animals-a.mp4', 'assets/quiz/animals-a.jpg'],
      ['assets/quiz/animals-b.mp4', 'assets/quiz/animals-b.jpg'],
      ['assets/quiz/animals-c.mp4', 'assets/quiz/animals-c.jpg'],
    ] },
  ];
  const answers = rounds.map(() => new Set());
  let current = 0;
  const clips = $('quiz-clips');
  const title = $('quiz-title');
  const playAll = $('quiz-play-all');
  const guide = $('quiz-guide');
  const prompt = 'Tick any you think were made with AI.';
  let sequence = null;

  function thumbnail(src) {
    const image = document.createElement('img');
    image.alt = '';
    image.src = src;
    return image;
  }

  function showSelection() {
    const letters = [...'ABC'].filter((_, i) => answers[current].has(i));
    $('quiz-selection').textContent = letters.length
      ? 'You chose ' + new Intl.ListFormat('en-GB').format(letters)
      : 'No videos selected';
  }

  function showScreen(screen, heading, progress) {
    stopAll();
    pauseOthers();
    $('quiz-intro').hidden = $('quiz-preview').hidden = screen !== 'intro';
    $('quiz-round').hidden = $('quiz-meter').hidden = screen !== 'round';
    $('quiz-result').hidden = screen !== 'result';
    $('quiz-progress').textContent = progress;
    title.textContent = heading;
    title.focus({ preventScroll: true });
  }

  function pauseOthers(active) {
    for (const video of clips.querySelectorAll('video')) {
      if (video !== active) video.pause();
    }
  }

  // The last clip selected stays visible if the screen narrows to one player.
  function selectClip(tab) {
    for (const button of clips.querySelectorAll('.quiz-switch')) {
      button.setAttribute('aria-pressed', String(button === tab));
    }
  }

  function stopAll() {
    if (!sequence) return;
    sequence.pause();
    sequence.remove();
    sequence = null;
    guide.textContent = prompt;
    playAll.textContent = 'Play all';
    playAll.removeAttribute('data-playing');
  }

  function startAll() {
    pauseOthers();
    // Reuse the player started by the viewer's tap for all three soundtracks.
    const player = document.createElement('video');
    sequence = player;
    player.className = 'quiz-sequence';
    player.controls = true;
    player.playsInline = true;
    playAll.textContent = 'Stop';
    playAll.setAttribute('data-playing', '');
    let index = 0;

    function failed() {
      if (sequence !== player) return;
      stopAll();
      const card = clips.children[index];
      card.querySelector('.quiz-start').hidden = true;
      card.querySelector('.quiz-error').hidden = false;
    }

    function playNext() {
      if (sequence !== player) return;
      const card = clips.children[index];
      if (!card || $('quiz-experience').hidden) {
        stopAll();
        if (!card) guide.textContent = 'Tick your choices or replay a clip.';
        return;
      }
      const [src, poster] = rounds[current].clips[index];
      guide.textContent = `Playing ${'ABC'[index]} · Video ${index + 1} of 3`;
      selectClip(card.querySelector('.quiz-switch'));
      card.querySelector('.quiz-error').hidden = true;
      card.querySelector('.quiz-start').hidden = card.querySelector('video').controls;
      card.querySelector('.quiz-picture').append(player);
      player.setAttribute('aria-label', `${rounds[current].name}, Video ${'ABC'[index]}`);
      player.poster = poster;
      player.src = src;
      player.play().catch(reason => {
        if (reason.name !== 'AbortError') failed();
      });
    }
    player.addEventListener('error', failed);
    player.addEventListener('ended', () => {
      index++;
      playNext();
    });
    playNext();
  }

  playAll.addEventListener('click', () => {
    if (sequence) stopAll();
    else startAll();
  });
  window.addEventListener('hashchange', () => {
    if (window.location.hash !== '#quiz') stopAll();
  });

  function makeClip([src, poster], index) {
    const card = $('quiz-clip').content.firstElementChild.cloneNode(true);
    const video = card.querySelector('video');
    const start = card.querySelector('.quiz-start');
    const tab = card.querySelector('.quiz-switch');
    const error = card.querySelector('.quiz-error');
    const choice = card.querySelector('input');
    const letter = 'ABC'[index];
    const name = `Video ${letter}`;
    const selected = answers[current];

    card.querySelector('.quiz-switch span').textContent = letter;
    card.querySelector('.quiz-letter').textContent = letter;
    card.querySelector('label span').textContent = `${letter} is AI`;
    video.setAttribute('aria-label', `${rounds[current].name}, ${name}`);
    start.setAttribute('aria-label', `Play ${name}`);
    tab.setAttribute('aria-label', `Play ${name}`);
    tab.setAttribute('aria-pressed', String(index === 0));
    choice.checked = selected.has(index);
    choice.addEventListener('change', () => {
      if (choice.checked) selected.add(index);
      else selected.delete(index);
      showSelection();
    });

    function activate() {
      stopAll();
      pauseOthers(video);
      selectClip(tab);
      start.hidden = true;
      video.controls = true;
    }
    function unavailable() {
      error.hidden = false;
      start.hidden = true;
    }
    function play() {
      activate();
      if (video.error) video.load();
      error.hidden = true;
      video.play().catch(reason => {
        if (reason.name !== 'AbortError') unavailable();
      });
    }
    video.addEventListener('play', () => {
      // A queued event can arrive after a switch or a round change.
      if (!video.paused) activate();
    });
    video.addEventListener('error', unavailable);
    start.addEventListener('click', () => {
      play();
      video.focus({ preventScroll: true });
    });
    tab.addEventListener('click', play);
    error.querySelector('button').addEventListener('click', play);
    video.controls = false;
    video.poster = poster;
    video.src = src;
    return card;
  }

  function intro() {
    showScreen('intro', 'Can you spot AI?', 'Video quiz');
    clips.replaceChildren();
  }

  function showRound(index) {
    current = index;
    showScreen('round', rounds[index].title, `Round ${index + 1} of ${rounds.length}`);
    $('quiz-meter').setAttribute('data-round', index + 1);
    guide.textContent = prompt;
    clips.replaceChildren(...rounds[index].clips.map(makeClip));
    showSelection();
    $('quiz-next').textContent = index === rounds.length - 1 ? 'See answers' : 'Next round →';
  }

  function finish() {
    showScreen('result', 'All nine videos were made with AI.', 'The answer');
    clips.replaceChildren();
    $('quiz-gallery').replaceChildren(...rounds.flatMap(round => round.clips.map(([, poster]) => {
      const tile = document.createElement('div');
      tile.append(thumbnail(poster));
      return tile;
    })));
    // Every clip is AI. Count each checked clip once, including edited answers.
    const score = answers.reduce((total, round) => total + round.size, 0);
    $('quiz-score').textContent = `You spotted ${score} out of 9`;
    $('quiz-breakdown').replaceChildren(...rounds.map(({ name }, index) => {
      const item = document.createElement('li');
      const count = document.createElement('strong');
      count.textContent = `${answers[index].size} of 3`;
      item.append(name, count);
      return item;
    }));
  }

  $('quiz-begin').addEventListener('click', () => showRound(0));
  $('quiz-next').addEventListener('click', () => {
    if (current === rounds.length - 1) finish();
    else showRound(current + 1);
  });
  $('quiz-back').addEventListener('click', () => current === 0 ? intro() : showRound(current - 1));
  $('quiz-again').addEventListener('click', () => {
    for (const answer of answers) answer.clear();
    showRound(0);
  });
  // One still per round introduces the subjects without loading any videos.
  $('quiz-preview').append(thumbnail(rounds[0].clips[0][1]), thumbnail(rounds[1].clips[2][1]),
    thumbnail(rounds[2].clips[1][1]));
  intro();
})();
