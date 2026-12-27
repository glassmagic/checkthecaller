// Keep the same globe and motion preference when opening the presentation.
(() => {
  'use strict';
  let host = document.getElementById('access-page');
  const cover = document.getElementById('cover-world');
  const canvas = document.getElementById('world-canvas');
  const c = canvas.getContext('2d');
  if (!c) return;
  const { sin, cos, PI, min, sqrt } = Math,
    TAU = PI * 2;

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
  const rad = PI / 180;
  // Keep the sampling density and geometry fixed. Only their projection changes.
  const grid = Array.from({ length: 17 }, (_, line) =>
    Array.from({ length: 121 }, (_, j) => {
      const angle = j * 3 - 180;
      return line < 9 ? globePoint(line * 20, angle) : globePoint(angle, (line - 13) * 20);
    }),
  );
  const earth = [];
  function sampleLand() {
    const regions = continents.map((shape) => ({
      shape,
      west: Math.min(...shape.map((p) => p[0])),
      east: Math.max(...shape.map((p) => p[0])),
      south: Math.min(...shape.map((p) => p[1])),
      north: Math.max(...shape.map((p) => p[1])),
    }));
    for (let v = -56; v <= 83; v += 1.7) {
      const row = regions.filter((region) => region.south <= v && v <= region.north);
      const step = 1.7 / cos(v * rad);
      for (let u = -180; u < 180; u += step) {
        if (row.some((region) => region.west <= u && u <= region.east && inside(u, v, region.shape))) {
          earth.push(globePoint(u, v));
        }
      }
    }
  }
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
    if (c.roundRect) c.roundRect(x, y, w, h, r);
    else {
      // arcTo works on older phones without roundRect.
      const [tl, tr, br, bl] = Array.isArray(r) ? r : Array(4).fill(min(r, w / 2, h / 2));
      c.moveTo(x + tl, y);
      c.arcTo(x + w, y, x + w, y + h, tr);
      c.arcTo(x + w, y + h, x, y + h, br);
      c.arcTo(x, y + h, x, y, bl);
      c.arcTo(x, y, x + w, y, tl);
      c.closePath();
    }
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
  function browserFrame(c) {
    const W = 406,
      H = 320;
    const x = -W / 2,
      y = -H / 2,
      r = W * 0.073;
    shadow(c, '#06193265', 26, 0, 18);
    box(c, x + 5, y + 7, W, H, r, linear(c, x, y, -x, -y, '#97edff6b', '#6fbed32b', '#47a6c983'), '#b8eef570', 2);
    off(c);
    box(c, x, y, W, H, r, linear(c, x, y, -x, -y, '#76b6cd88', '#368ab537', '#88b6d93d'));
    off(c);
    c.save();
    c.clip();

    // Reflections along the bevel and across the upper left of the glass.
    path(c, 'M-220 -180H32L-163 175H-220Z', linear(c, -200, -150, -60, 0, '#eeffff45', '#eeffff00'));
    box(c, x, y, W, H * 0.17, 0, linear(c, x, y, -x, y, '#ecffff9e', '#ffffff54'));
    box(c, x, y + H * 0.17, W, 1.5, 0, '#ffffffbd');
    for (let j = 0; j < 3; j++) oval(c, x + W * (0.066 + j * 0.058), y + H * 0.086, W * 0.014, W * 0.014, '#154564');
    // A single lock in the address bar leaves the globe unobstructed.
    at(c, W * 0.394, y + H * 0.085, 0, 1, () => {
      box(c, -7, -12, 14, 19, 7, null, '#153753', 3.8);
      box(c, -12, -3, 24, 17, 4, '#153753');
      path(c, 'M-5 5l3 3 7-7', null, '#ffdb89', 2.7);
    });
    box(c, x + W * 0.29, y + 0.065 * H, W * 0.47, H * 0.042, 10, '#ffffff88');
    c.restore();
    box(c, x, y, W, H, r, null, linear(c, x, y, -x, -y, '#ffffff', '#ffffffaa', '#ffffff60', '#ffffffee'), 2.4);
    box(c, x + 3, y + 3, W - 6, H - 6, r - 2, null, '#ffffff50', 1.35);
  }

  // Rasterise just the unchanging artwork, including its shadows, at the
  // canvas's actual pixel density. Keep tilt, parallax and steam independent.
  const layers = new Map();
  let density = 0;
  function layer(ctx, render, x, y, w, h) {
    if (reduced.matches) return render(ctx);
    let image = layers.get(render);
    if (!image) {
      image = document.createElement('canvas');
      image.width = Math.ceil(w * density);
      image.height = Math.ceil(h * density);
      const buffer = image.getContext('2d');
      if (!buffer) return render(ctx);
      buffer.scale(density, density);
      buffer.translate(-x, -y);
      render(buffer);
      layers.set(render, image);
    }
    ctx.drawImage(image, x, y, image.width / density, image.height / density);
  }

  function ocean(c) {
    const R = 140;
    shadow(c, '#00112caa', 26, 8, 15);
    oval(c, 0, 0, R, R, '#0a3153');
    off(c);
    shadow(c, '#4aebff75', 22, 0, 0);
    oval(
      c,
      0,
      0,
      R,
      R,
      radial(c, -R * 0.41, -R * 0.46, R * 1.6, '#32b4be', '#0a5a82', '#0a2856', '#041836'),
      '#a2ebdf',
      1.7,
    );
    off(c);
  }

  function globe(c, R, t, x, y) {
    if (!earth.length) sampleLand();
    const a = -0.075 - t * 0.046 + x * 0.27,
      b = 0.4 + y * 0.16,
      ca = cos(a),
      sa = sin(a),
      cb = cos(b),
      sb = sin(b);
    // Reuse the projection for thousands of grid and land points per frame.
    const pointBuffer = [];
    function project(p, out = []) {
      const z = p[2] * ca - p[0] * sa;
      out[0] = (p[0] * ca + p[2] * sa) * R;
      out[1] = (-p[1] * cb + z * sb) * R;
      out[2] = z * cb + p[1] * sb;
      return out;
    }
    layer(c, ocean, -190, -185, 390, 390);
    c.beginPath();
    c.arc(0, 0, R, 0, TAU);
    c.save();
    c.clip();
    for (const line of grid) {
      c.beginPath();
      let last = false;
      for (const p of line) {
        const [u, v, z] = project(p, pointBuffer);
        if (z > 0) {
          last ? c.lineTo(u, v) : c.moveTo(u, v);
        }
        last = z > 0;
      }
      paint(c, null, '#8addff36', 0.85);
    }
    c.fillStyle = linear(c, -R * 0.5, -R, R * 0.25, R, '#dbfff4', '#75edee', '#428dcb');
    c.beginPath();
    for (const p of earth) {
      const [u, v, z] = project(p, pointBuffer);
      if (z < 0) continue;
      const r = R * 0.0072 * (0.4 + 0.72 * z);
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
    oval(c, -R * 0.38, -R * 0.5, R * 0.46, R * 0.17, linear(c, -R, -R, 0, 0, '#c2ffff55', '#fff0'), null, 0, -0.58);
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
    // The glass, globe and foreground respond at different depths.
    const lift = sin(t * 0.64);
    at(c, -4 - 4 * x, -38 + 4 * lift - 3 * y, 0.075 + 0.019 * sin(t * 0.48) + 0.018 * x, 1, () => {
      layer(c, browserFrame, -245, -195, 500, 425);
    });
    at(c, -3 + 4 * x, -23 + 3 * lift + 4 * y, -0.11, 1, () => globe(c, 140, t, x, y));
    sparkle(c, -202, -115, 10 + 1.5 * sin(t), '#ffebae');
    sparkle(c, 217, 1, 9 + 1.4 * cos(t), '#b9eee8');
    sparkle(c, 149, -84, 6 + sin(t * 0.8), '#e4fbff');

    oval(c, 0, 187, 225, 23, '#06153355');
    at(c, 86 + 6 * x, 146 + 5 * y, -0.062, 1, () => {
      layer(c, books, -145, -90, 310, 165);
    });
    at(c, -125 + 9 * x, 94 + 6 * y, 0.018, 1, () => drawCuppa(c, t));
  }

  function books(c) {
    book(c, '#69e0bd', '#1c9b8c', '#0d5461');
    at(c, -17, -40, -0.024, 0.96, () => book(c, '#ffbe76', '#ed814c', '#a83d2a', true));
  }

  // Draw the top cover, two page edges and a rounded spine in local coordinates.
  function book(c, light, mid, dark, bookmark = false) {
    shadow(c, '#041b3966', 10, 0, 6);
    path(c, 'M-102 34L-70 11H134L101 42H-102Z', dark);
    off(c);
    path(c, 'M99 35L132 9V16L99 42Z', dark);
    path(c, 'M95 6L128 -19V12L95 37Z', linear(c, 95, 4, 124, 36, '#ae7751', '#ffda94', '#ba8459'));
    box(c, -93, 4, 189, 34, 2, linear(c, 0, 4, 0, 38, '#deb67c', '#fff2c9', '#fff7dc', '#eed29e'));
    for (let j = 0; j < 3; j++) {
      const v = 14 + j * 8;
      box(c, -88, v, 184, 1, 0, '#b2693038');
      path(c, 'M96 ' + v + 'l32 -25', null, '#99603e46');
    }
    path(
      c,
      'M-103 0L-74 -23Q-71 -25 -64 -25H130Q137 -24 133 -20L101 5H-103Z',
      linear(c, -98, 0, 117, -24, mid, light, mid),
    );
    path(c, 'M-83 3H-97Q-108 3 -108 21T-97 39H101', null, linear(c, -108, 18, 96, 18, dark, mid), 6);
    box(c, -99, 0, 202, 6, 3, linear(c, 0, 0, 0, 6, light, mid));
    box(c, -108, 1, 20, 40, [10, 2, 2, 10], linear(c, -108, 0, -88, 0, dark, mid, light, mid));
    if (bookmark) {
      shadow(c, '#81291166', 3, 2, 3);
      path(c, 'M41 18H65L63 77L52 68L40 76Z', linear(c, 41, 18, 43, 76, '#a23226', '#ff7758', '#e94b35'));
      off(c);
    }
  }

  function drawCuppa(c, t) {
    for (let j = 0; j < 2; j++) {
      const drift = 6 * sin(t * 1.25 + j * 2);
      at(c, j * 25 - 13, -35, 0, 1 - j * 0.21, () =>
        path(
          c,
          'M0 0 C-21 -29 ' + (24 + drift) + ' -38 0 -79',
          null,
          linear(c, 0, -79, 0, 0, '#fffdec00', '#fff9e4bc'),
          5,
        ),
      );
    }
    layer(c, cup, -130, -45, 270, 190);
  }

  function cup(c) {
    shadow(c, '#0417326b', 12, 5, 9);
    oval(c, 0, 91, 104, 16, linear(c, -104, 0, 104, 0, '#65adb3', '#dcffec', '#438b96'));
    off(c);
    oval(c, 0, 86, 105, 17, linear(c, 0, 69, 0, 102, '#ffefcc', '#fffdf5', '#c7ece4'), '#fffdf2', 2);
    oval(c, 2, 86, 76, 10, '#d1c2a3');
    oval(c, 9, 87, 54, 7, '#80512766');
    const handle = 'M58 4C113 -21 115 56 47 58';
    shadow(c, '#5c281576', 5, 3, 4);
    path(c, handle, null, linear(c, 46, 0, 98, 34, '#a24817', '#ffca6a', '#ed8c24'), 15);
    off(c);
    path(c, 'M66 0C95 -10 104 10 94 29', null, '#ffedaf', 3);
    shadow(c, '#984c2266', 7, 4, 4);
    path(
      c,
      'M-72 -15Q-70 84 -18 88H18Q70 84 72 -15Z',
      radial(c, -32, 8, 114, '#ffe9a0', '#ffcf66', '#f4a333', '#c15c1a'),
    );
    off(c);
    path(c, 'M-63 -3Q-61 35 -40 55Q-56 29 -53 0Z', '#fff8d589');
    oval(c, 0, -15, 72, 17, '#ffedbc', '#fff5ce', 1.5);
    oval(c, 0, -15, 65, 13, linear(c, 0, -28, 0, 0, '#b75720', '#ffd281'));
    oval(c, 0, -12, 60, 10, linear(c, 0, -22, 0, -2, '#6f3015', '#af5423', '#d57d38'));
    path(c, 'M-50 -12Q-38 -18 -16 -17', null, '#ffd492', 2);
    path(c, 'M0 63C-9 54 -34 39 -20 26Q-10 18 0 31Q10 18 20 26C34 39 9 54 0 63', '#fff9e8');
  }

  let seconds = 0;
  let x = 0,
    y = 0,
    targetX = 0,
    targetY = 0;
  let lastFrame = 0,
    request;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let w = 0,
    h = 0;
  function draw() {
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
    if (density !== scale * ratio) {
      layers.clear();
      density = scale * ratio;
    }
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
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (host.hidden || document.hidden || !w || !h) {
      layers.clear();
      return;
    }
    if (reduced.matches) layers.clear();
    draw();
    if (!reduced.matches) request = requestAnimationFrame(frame);
  }
  for (const surface of [host, cover]) {
    surface.addEventListener('pointermove', (event) => {
      if (reduced.matches || event.pointerType !== 'mouse') return;
      const bounds = surface.getBoundingClientRect();
      targetX = (2 * (event.clientX - bounds.left)) / bounds.width - 1;
      targetY = (2 * (event.clientY - bounds.top)) / bounds.height - 1;
    });
    surface.addEventListener('pointerleave', () => {
      targetX = targetY = 0;
    });
  }
  if (reduced.addEventListener) reduced.addEventListener('change', update);
  else reduced.addListener(update);
  document.addEventListener('visibilitychange', update);
  const observer = new MutationObserver(() => {
    if (!host.hidden) return;
    observer.disconnect();
    cover.append(canvas);
    host = cover;
    targetX = targetY = 0;
    update();
  });
  observer.observe(host, { attributes: true, attributeFilter: ['hidden'] });
  if (window.ResizeObserver) new ResizeObserver(update).observe(canvas);
  else {
    window.addEventListener('resize', update);
    const visibility = new MutationObserver(update);
    for (const id of ['presentation', 'slide-1']) {
      visibility.observe(document.getElementById(id), { attributes: true, attributeFilter: ['hidden'] });
    }
    update();
  }
})();
