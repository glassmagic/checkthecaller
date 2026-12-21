/* Loaded only when the video quiz opens. The offline build embeds the posters
   and points these same video paths at the files beside index.html. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const rounds = [
    { name: 'The man', clips: [
      ['assets/quiz/man-a.mp4', 'assets/quiz/man-a.jpg'],
      ['assets/quiz/man-b.mp4', 'assets/quiz/man-b.jpg'],
      ['assets/quiz/man-c.mp4', 'assets/quiz/man-c.jpg'],
    ] },
    { name: 'The woman', clips: [
      ['assets/quiz/woman-a.mp4', 'assets/quiz/woman-a.jpg'],
      ['assets/quiz/woman-b.mp4', 'assets/quiz/woman-b.jpg'],
      ['assets/quiz/woman-c.mp4', 'assets/quiz/woman-c.jpg'],
    ] },
    { name: 'The animals', clips: [
      ['assets/quiz/animals-a.mp4', 'assets/quiz/animals-a.jpg'],
      ['assets/quiz/animals-b.mp4', 'assets/quiz/animals-b.jpg'],
      ['assets/quiz/animals-c.mp4', 'assets/quiz/animals-c.jpg'],
    ] },
  ];
  const answers = rounds.map(() => new Set());
  let current = 0;
  const clips = $('quiz-clips');
  const title = $('quiz-title');

  function pauseOthers(active) {
    for (const video of clips.querySelectorAll('video')) {
      if (video !== active) video.pause();
    }
  }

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
    card.querySelector('label span').textContent = `${letter} is AI`;
    video.setAttribute('aria-label', `${rounds[current].name}, ${name}`);
    start.setAttribute('aria-label', `Play ${name}`);
    tab.setAttribute('aria-label', `Play ${name}`);
    tab.setAttribute('aria-pressed', String(index === 0));
    choice.checked = selected.has(index);
    choice.addEventListener('change', () => {
      if (choice.checked) selected.add(index);
      else selected.delete(index);
    });

    // The last video played stays visible if the screen narrows to one player.
    function activate() {
      pauseOthers(video);
      for (const button of clips.querySelectorAll('.quiz-switch')) {
        button.setAttribute('aria-pressed', String(button === tab));
      }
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

  function showRound(index) {
    pauseOthers();
    current = index;
    $('quiz-result').hidden = true;
    $('quiz-round').hidden = false;
    $('quiz-progress').textContent = `Round ${index + 1} of ${rounds.length} · ${rounds[index].name}`;
    title.textContent = 'Which videos are AI?';
    clips.replaceChildren(...rounds[index].clips.map(makeClip));
    $('quiz-back').hidden = index === 0;
    $('quiz-next').textContent = index === rounds.length - 1 ? 'See my score' : 'Next round →';
    title.focus({ preventScroll: true });
  }

  function finish() {
    pauseOthers();
    clips.replaceChildren();
    $('quiz-round').hidden = true;
    $('quiz-result').hidden = false;
    $('quiz-progress').textContent = 'Your score';
    // Every clip is AI. Count each checked clip once, including edited answers.
    const score = answers.reduce((total, round) => total + round.size, 0);
    title.textContent = `You spotted ${score} out of 9`;
    $('quiz-breakdown').replaceChildren(...rounds.map(({ name }, index) => {
      const item = document.createElement('li');
      const count = document.createElement('strong');
      count.textContent = `${answers[index].size} of 3`;
      item.append(name, count);
      return item;
    }));
    title.focus({ preventScroll: true });
  }

  $('quiz-next').addEventListener('click', () => {
    if (current === rounds.length - 1) finish();
    else showRound(current + 1);
  });
  $('quiz-back').addEventListener('click', () => showRound(current - 1));
  $('quiz-again').addEventListener('click', () => {
    for (const answer of answers) answer.clear();
    showRound(0);
  });
  showRound(0);
})();
