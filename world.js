// Keep the same globe and motion preference when opening the presentation.
(() => {
  'use strict';
  let host = document.getElementById('access-page');
  const cover = document.getElementById('cover-world');
  const canvas = document.getElementById('world-canvas');
  const toggle = document.getElementById('motion-toggle');
  const c = canvas.getContext('2d');
  if (!c) return;
  const { sin, cos, PI, min, sqrt } = Math,
    TAU = PI * 2;
  const rgb = (r, g, b, a) => 'rgba(' + [r, g, b, a].join(',') + ')';

  // Simplified coastline polygons sampled once into dots on a unit sphere.
  // prettier-ignore
  const continents=[
   [[-168,66],[-161,72],[-145,70],[-129,70],[-110,75],[-80,72],[-78,63],[-90,59],[-78,53],[-67,59],[-52,48],[-65,43],[-73,41],[-81,31],[-80,25],[-87,30],[-97,26],[-91,19],[-85,21],[-83,11],[-78,8],[-85,9],[-92,15],[-106,21],[-117,32],[-124,43],[-124,51],[-135,58],[-153,60],[-164,55],[-159,63]],
   [[-79,9],[-70,12],[-60,9],[-50,2],[-35,-6],[-39,-18],[-50,-27],[-54,-35],[-64,-42],[-67,-54],[-74,-52],[-74,-36],[-71,-21],[-81,-4]],
   [[-52,60],[-63,70],[-70,78],[-45,84],[-18,82],[-21,70]],
   [[-17,15],[-15,27],[-7,35],[10,37],[12,33],[21,31],[33,32],[43,12],[51,12],[48,5],[41,-2],[39,-15],[32,-25],[27,-34],[18,-35],[11,-19],[13,-6],[9,4],[-4,5]],
   [[-10,36],[-9,43],[-1,44],[-5,49],[9,54],[12,58],[4,60],[5,64],[20,70],[30,71],[43,65],[67,69],[91,77],[110,75],[133,72],[149,71],[163,67],[177,66],[164,58],[158,61],[158,51],[146,58],[141,50],[133,42],[127,34],[120,39],[122,30],[116,22],[108,20],[106,9],[99,14],[103,1],[94,15],[91,23],[86,22],[78,7],[69,22],[60,25],[51,27],[57,21],[44,12],[34,29],[36,37],[26,41],[21,36],[13,44],[16,37],[11,44],[4,43],[2,37]],
   [[110,-22],[121,-15],[135,-12],[141,-17],[145,-10],[153,-27],[148,-38],[130,-32],[115,-35]],
   [[-6,50],[-4,54],[-7,58],[-3,59],[1,52]],[[-10,51],[-10,55],[-6,55],[-6,52]],[[46,-25],[44,-19],[50,-12],[49,-21]],[[130,32],[141,42],[145,44],[141,36]],[[95,5],[105,-5],[118,-9],[108,-8]],[[109,5],[119,6],[117,-4],[109,-3]]
 ];
  function inside(u, v, shape) {
    let yes = false;
    for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
      const [a, b] = shape[i],
        [d, e] = shape[j];
      if (b > v != e > v && u < ((d - a) * (v - b)) / (e - b) + a) yes = !yes;
    }
    return yes;
  }
  const earth = [],
    rad = PI / 180;
  function globePoint(a, b) {
    return [sin(a * rad) * cos(b * rad), sin(b * rad), cos(a * rad) * cos(b * rad)];
  }

  function gradient(g, stops) {
    stops.forEach((v, i) => g.addColorStop(i / (stops.length - 1), v));
    return g;
  }
  const linear = (c, x, y, u, v, ...colors) => gradient(c.createLinearGradient(x, y, u, v), colors);
  const radial = (c, x, y, r, ...colors) => gradient(c.createRadialGradient(x, y, 0, x, y, r), colors);
  function paint(c, f, s, b = 1, p) {
    if (f) {
      c.fillStyle = f;
      p ? c.fill(p) : c.fill();
    }
    if (s) {
      c.strokeStyle = s;
      c.lineWidth = b;
      p ? c.stroke(p) : c.stroke();
    }
  }
  const path = (c, d, f, s, b) => paint(c, f, s, b, new Path2D(d));
  function oval(c, x, y, r, v, f, s, b = 1, rot = 0) {
    c.beginPath();
    c.ellipse(x, y, r, v, rot, 0, TAU);
    paint(c, f, s, b);
  }
  function box(c, x, y, w, h, r, f, s, b) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    paint(c, f, s, b);
  }
  function at(c, x, y, a, k, draw) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.scale(k, k);
    draw();
    c.restore();
  }
  function shadow(c, col, blur, dx, dy) {
    const m = c.getTransform(),
      z = sqrt(m.a * m.a + m.b * m.b);
    c.shadowColor = col;
    c.shadowOffsetX = z * dx;
    c.shadowOffsetY = z * dy;
    c.shadowBlur = z * blur;
  }
  const off = (c) => (c.shadowColor = 'transparent');
  function sparkle(c, x, y, s, col) {
    at(c, x, y, 0, s, () => path(c, 'M0 -1Q.06 -.05 1 0Q.06 .05 0 1Q-.06 .05 -1 0Q-.06 -.05 0 -1', col));
  }
  function panel(c, W, H, col, ink, shade) {
    const x = -W / 2,
      y = -H / 2,
      r = W * 0.073;
    shadow(c, shade, 35, 4, 26);
    box(c, x, y, W, H, r, col);
    off(c);
    c.save();
    c.clip();

    box(c, x, y, W, H * 0.17, 0, '#ffffff5c');
    box(c, x, y + H * 0.17, W, 1.5, 0, '#ffffffbd');
    for (let j = 0; j < 3; j++) oval(c, x + W * (0.066 + j * 0.058), y + H * 0.086, W * 0.014, W * 0.014, ink);
    box(c, x + W * 0.31, y + 0.06 * H, W * 0.56, H * 0.053, 10, '#ffffff88');
    c.restore();
    box(c, x, y, W, H, r, null, linear(c, x, y, -x, -y, '#ffffff', '#ffffffaa', '#ffffff60', '#ffffffee'), 2.4);
    box(c, x + 3, y + 3, W - 6, H - 6, r - 2, null, '#ffffff50', 1.35);
  }

  function globe(c, R, t, x, y) {
    if (!earth.length)
      for (let v = -56; v <= 83; v += 1.65)
        for (let u = -180; u < 180; u += 1.65 / cos(v * rad))
          if (continents.some((shape) => inside(u, v, shape))) earth.push(globePoint(u, v));
    const a = -0.095 - t * 0.073 + x * 0.27,
      b = 0.4 + y * 0.16,
      ca = cos(a),
      sa = sin(a),
      cb = cos(b),
      sb = sin(b);
    function project(p) {
      const z = p[2] * ca - p[0] * sa;
      return [(p[0] * ca + p[2] * sa) * R, (-p[1] * cb + z * sb) * R, z * cb + p[1] * sb];
    }
    shadow(c, '#4aebff50', 26, 0, 0);
    oval(
      c,
      0,
      0,
      R,
      R,
      radial(c, -R * 0.41, -R * 0.46, R * 1.6, '#28788a', '#113e68', '#0c2344', '#050e2c'),
      '#a2ebdf',
      1.7,
    );
    off(c);
    c.save();
    c.clip();
    for (let line = 0; line < 17; line++) {
      c.beginPath();
      let last = false;
      for (let j = -180; j <= 180; j += 3) {
        const [u, v, z] = project(line < 9 ? globePoint(line * 20, j) : globePoint(j, (line - 13) * 20));
        if (z > 0) {
          last ? c.lineTo(u, v) : c.moveTo(u, v);
        }
        last = z > 0;
      }
      paint(c, null, '#8addff4a', 0.85);
    }
    c.fillStyle = '#7edfde';
    c.beginPath();
    for (const p of earth) {
      const [u, v, z] = project(p);
      if (z < 0) continue;
      const r = R * 0.0062 * (0.4 + 0.72 * z);
      c.moveTo(u + r, v);
      c.arc(u, v, r, 0, TAU);
    }
    c.fill();
    oval(
      c,
      0,
      0,
      R,
      R,
      gradient(c.createRadialGradient(0, 0, 0.75 * R, 0, 0, R), ['#bbffff00', '#bcffff12', '#9ff9ee77']),
    );
    c.restore();
    // Arcs join illustrative locations on the visible side of the globe.
    // prettier-ignore
    const routes=[[-1,52,-74,41],[-1,52,55,25],[55,25,103,1],[-1,52,18,-34],[-74,41,-46,-23],[-46,-23,18,-34],[103,1,139,36],[103,1,151,-34],[139,36,-122,38],[18,-34,77,28],[77,28,139,36]];
    routes.forEach(([a, b, d, e], i) => {
      const A = project(globePoint(a, b)),
        B = project(globePoint(d, e));
      if (A[2] < 0.01 || B[2] < 0.01) return;
      const q = (0.134 * t + i * 0.36) % 1;
      const point = (f) => {
        const u = A[0] * (1 - f) + B[0] * f,
          v = A[1] * (1 - f) + B[1] * f,
          z = A[2] * (1 - f) + B[2] * f;
        const l = (1 + sin(f * PI) * 0.185) / sqrt((u * u + v * v) / (R * R) + z * z);
        return [u * l, v * l];
      };
      c.beginPath();
      for (let j = 0; j <= 48; j++) c.lineTo(...point(j / 48));
      paint(c, null, '#ffe497bf', 1.3);
      for (const f of [0, q, 1]) {
        const [u, v] = point(f);
        oval(c, u, v, 7, 7, '#ffcd623e');
        oval(c, u, v, 3, 3, '#fff5bd');
      }
    });
  }
  function windowWorld(c, t, x, y) {
    c.translate(4 * x, 5 * sin(t * 0.65));
    for (let i = 0; i < 36; i++) {
      const u = 235 * cos(i * 2.4),
        v = 212 * sin(i * 3.7);
      oval(c, u, v, 1.2, 1.2, rgb(208, 253, 244, 0.55 + 0.4 * sin(i + t)));
    }
    at(c, -6, -2, 0.068 + 0.029 * sin(t * 0.41), 1, () => {
      panel(
        c,
        430,
        342,
        linear(c, -200, -130, 192, 179, '#478dab9a', '#75adce30', '#c2e7ff3a'),
        '#1d4b6a',
        '#03122466',
      );
    });
    at(c, -12, 11, 0, 1, () => globe(c, 158, t, x, y));
    at(c, 128, 111, -0.08 + 0.045 * sin(t * 0.54), 1, () => {
      panel(
        c,
        157,
        123,
        linear(c, -79, -48, 76, 72, '#f5fffe', '#c2f2f3ed', '#9fe7e3'),
        '#329790',
        '#01092980',
      );
      box(c, -18, -21, 36, 47, 17, null, '#0b475c', 8);
      box(c, -30, 0, 60, 41, 9, linear(c, -19, -3, 18, 39, '#177473', '#05354f'));
      path(c, 'M-12 19L-3 28L14 11', null, '#ffedac', 5.5);
    });
    sparkle(c, 136, -141, 12 + 4 * cos(t), '#ffe9ae');
    sparkle(c, -171, 102, 9 + 3 * sin(t), '#d8ffff');
  }

  let seconds = 0;
  let x = 0,
    y = 0,
    targetX = 0,
    targetY = 0;
  let lastFrame = 0,
    request;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduced.matches;
  function draw() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);
    c.translate(w / 2, h / 2);
    const scale = min(w / 510, h / 480);
    c.scale(scale, scale);
    windowWorld(c, seconds, x, y);
  }
  function frame(time) {
    request = requestAnimationFrame(frame);
    if (time - lastFrame < 1000 / 30) return;
    seconds += min(0.065, (time - lastFrame) / 1000);
    lastFrame = time;
    x += (targetX - x) * 0.08;
    y += (targetY - y) * 0.08;
    draw();
  }
  function update() {
    cancelAnimationFrame(request);
    if (host.hidden || document.hidden || !canvas.clientWidth) return;
    draw();
    if (!paused) request = requestAnimationFrame(frame);
    toggle.textContent = paused ? 'Play motion' : 'Pause motion';
    toggle.classList.toggle('paused', paused);
    toggle.hidden = false;
  }
  host.addEventListener('pointermove', (event) => {
    if (paused || event.pointerType !== 'mouse') return;
    const bounds = host.getBoundingClientRect();
    targetX = (2 * (event.clientX - bounds.left)) / bounds.width - 1;
    targetY = (2 * (event.clientY - bounds.top)) / bounds.height - 1;
  });
  host.addEventListener('pointerleave', () => {
    targetX = targetY = 0;
  });
  toggle.addEventListener('click', () => {
    paused = !paused;
    update();
  });
  reduced.addEventListener('change', () => {
    paused = reduced.matches;
    update();
  });
  document.addEventListener('visibilitychange', update);
  const observer = new MutationObserver(() => {
    if (!host.hidden) return;
    observer.disconnect();
    cover.append(canvas, toggle);
    host = cover;
    targetX = targetY = 0;
    update();
  });
  observer.observe(host, { attributes: true, attributeFilter: ['hidden'] });
  new ResizeObserver(update).observe(canvas);
  update();
})();
