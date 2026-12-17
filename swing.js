/* ============================================================
   ANUSHA SESHADRI — "Swing by" mini game
   hold to web onto a telephone pole, release to fly
   ============================================================ */
(() => {
  const root = document.getElementById('swing');
  if (!root) return;
  const cv = root.querySelector('canvas');
  const ctx = cv.getContext('2d');

  const css = getComputedStyle(document.documentElement);
  const col = (v, f) => (css.getPropertyValue(v).trim() || f);
  const C = { paper: col('--paper', '#f3efe6'), ink: col('--ink', '#141414'), red: col('--red', '#d5281b'), mute: col('--mute', '#6f6a62') };
  const MONO = '"DotGothic16", "Courier New", monospace';
  const DISPLAY = '"Anton", Impact, sans-serif';

  const H = 300, GROUND = 268, RANGE = 330, G = 0.26;
  let W = 0;

  // the game world is always 300 units tall; scale it to whatever height the CSS gives the canvas
  function resize() {
    const cw = cv.clientWidth, ch = cv.clientHeight || H;
    const scale = ch / H;
    W = cw / scale;
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(cw * dpr);
    cv.height = Math.round(ch * dpr);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
  }
  resize();
  addEventListener('resize', () => { resize(); if (!running) draw(); });

  const rand = (a, b) => a + Math.random() * (b - a);
  const hash = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  let best = 0;
  try { best = +localStorage.getItem('swing-best') || 0; } catch (e) {}

  let state, poles, p, rope, camX, score, holding, miss, newBest, t;

  function reset() {
    state = 'ready';
    poles = [{ x: 210, top: 48 }];
    p = { x: 50, y: 150, vx: 0, vy: 0 };
    rope = null; camX = 0; score = 0; holding = false; miss = 0; newBest = false; t = 0;
    spawn();
  }

  function spawn() {
    let last = poles[poles.length - 1];
    while (last.x < camX + W + 400) {
      const gap = rand(130, 195) + Math.min(score * 2, 45);
      last = { x: last.x + gap, top: GROUND - rand(200, 238) };
      poles.push(last);
    }
    while (poles.length && poles[0].x < camX - 120) poles.shift();
  }

  function target() {
    let pick = null, bestScore = Infinity;
    for (const q of poles) {
      if (q.x < p.x - 30 || q.top > p.y + 60) continue;
      const d = Math.hypot(q.x - p.x, q.top - p.y);
      if (d > RANGE) continue;
      const s = Math.abs(q.x - (p.x + 110));
      if (s < bestScore) { bestScore = s; pick = q; }
    }
    return pick;
  }

  function press() {
    if (state !== 'play') {
      reset();
      state = 'play';
      p.vx = 4.2; p.vy = -6.5;
      return;
    }
    holding = true;
    const q = target();
    if (q) rope = { q, L: Math.hypot(p.x - q.x, p.y - q.top), max: GROUND - 45 - q.top };
    else miss = 14;
  }
  function release() {
    holding = false;
    if (rope) { rope = null; p.vx *= 1.03; }
  }

  // game speed: same swing paths, just slower; extra slow on narrow (phone) screens
  const speed = () => (cv.clientWidth < 640 ? 0.42 : 0.72);

  function step() {
    t++;
    const dt = speed();
    p.vy += G * dt;
    if (rope) rope.L = rope.L > rope.max ? Math.max(rope.max, rope.L - 7 * dt) : Math.max(55, rope.L - 0.5 * dt); // fast reel-in so the swing always clears the ground
    p.x += p.vx * dt; p.y += p.vy * dt;

    if (rope) {
      const a = rope.q;
      const dx = p.x - a.x, dy = p.y - a.top, d = Math.hypot(dx, dy) || 1;
      const nx = dx / d, ny = dy / d;
      if (d > rope.L) {
        p.x = a.x + nx * rope.L; p.y = a.top + ny * rope.L;
        const vr = p.vx * nx + p.vy * ny;
        if (vr > 0) { p.vx -= vr * nx; p.vy -= vr * ny; }
      }
      if (p.y > a.top) {
        const s = -ny >= 0 ? 1 : -1;
        p.vx += -ny * s * 0.1 * dt; p.vy += nx * s * 0.1 * dt;
      }
    }

    p.vx *= Math.pow(0.999, dt);
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > 15) { p.vx *= 15 / sp; p.vy *= 15 / sp; }
    if (p.y < 12) { p.y = 12; if (p.vy < 0) p.vy = 0; }

    for (const q of poles) if (!q.passed && q.x < p.x) { q.passed = true; score++; }

    camX += (p.x - W * 0.32 - camX) * 0.12 * dt;
    spawn();
    if (miss) miss--;

    if (p.y > GROUND - 14) {
      p.y = GROUND - 14;
      state = 'over'; rope = null;
      if (score > best) {
        best = score; newBest = true;
        try { localStorage.setItem('swing-best', best); } catch (e) {}
      }
    }
  }

  /* ── drawing ─────────────────────────────────────────────── */
  function text(str, x, y, { font = MONO, size = 13, color = C.ink, align = 'left' } = {}) {
    ctx.font = `${size * 1.25}px ${font}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(str, x, y);
  }

  function drawPlayer(x, y) {
    const lean = Math.max(-0.6, Math.min(0.6, p.vx * 0.05));
    ctx.save();
    ctx.translate(x, y);
    ctx.lineCap = 'round';

    // scarf
    const flap = Math.sin(t * 0.4) * 4;
    const bx = -p.vx * 1.6 - 6, by = -p.vy * 1.2 - 4;
    ctx.strokeStyle = C.red; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, -6);
    ctx.quadraticCurveTo(bx * 0.5, by * 0.5 - 8 + flap, bx, by - 6 - flap);
    ctx.stroke();

    ctx.rotate(lean);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 3;
    // body
    ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, 7); ctx.stroke();
    // legs
    const kick = state === 'play' ? Math.max(-5, Math.min(5, p.vy)) : 0;
    ctx.beginPath(); ctx.moveTo(0, 7); ctx.lineTo(-5, 15 + kick * 0.4); ctx.moveTo(0, 7); ctx.lineTo(5, 14 - kick * 0.6); ctx.stroke();
    // arms
    ctx.beginPath();
    if (rope) {
      const ax = rope.q.x - camX - x, ay = rope.q.top - y, d = Math.hypot(ax, ay) || 1;
      ctx.rotate(-lean);
      ctx.moveTo(0, -3); ctx.lineTo(ax / d * 11, ay / d * 11);
      ctx.rotate(lean);
      ctx.moveTo(0, -2); ctx.lineTo(-7, 3);
    } else {
      ctx.moveTo(0, -3); ctx.lineTo(-8, -7); ctx.moveTo(0, -3); ctx.lineTo(8, -7);
    }
    ctx.stroke();
    // head + mask slit
    ctx.fillStyle = C.ink;
    ctx.beginPath(); ctx.arc(0, -12, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.paper;
    ctx.fillRect(-1, -14, 6, 2);
    ctx.restore();
  }

  function draw() {
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, W, H);

    // far skyline
    ctx.fillStyle = C.ink;
    ctx.globalAlpha = 0.07;
    const px = camX * 0.3, bw = 56;
    for (let i = Math.floor(px / bw) - 1; i * bw - px < W + bw; i++) {
      const h = 40 + hash(i) * 110;
      ctx.fillRect(i * bw - px, GROUND - h, bw - 6, h);
    }
    ctx.globalAlpha = 1;

    // wires
    ctx.strokeStyle = C.mute; ctx.lineWidth = 1.4;
    for (let i = 0; i < poles.length - 1; i++) {
      const a = poles[i], b = poles[i + 1];
      for (const off of [-16, 16]) {
        const x1 = a.x + off - camX, y1 = a.top + 9, x2 = b.x + off - camX, y2 = b.top + 9;
        ctx.beginPath(); ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + 26, x2, y2);
        ctx.stroke();
      }
    }

    // poles
    ctx.fillStyle = C.ink;
    for (const q of poles) {
      const x = q.x - camX;
      if (x < -40 || x > W + 40) continue;
      ctx.fillRect(x - 3, q.top, 6, GROUND - q.top);
      ctx.fillRect(x - 20, q.top + 7, 40, 4);
      ctx.fillRect(x - 13, q.top + 17, 26, 3);
      ctx.beginPath(); ctx.arc(x - 16, q.top + 6, 2.6, 0, Math.PI * 2); ctx.arc(x + 16, q.top + 6, 2.6, 0, Math.PI * 2); ctx.fill();
    }

    // ground + road dashes
    ctx.fillStyle = C.ink;
    ctx.globalAlpha = 0.06; ctx.fillRect(0, GROUND, W, H - GROUND); ctx.globalAlpha = 1;
    ctx.fillRect(0, GROUND - 1.5, W, 3);
    for (let x = -((camX) % 40); x < W; x += 40) ctx.fillRect(x, GROUND + 14, 18, 3);

    // target hint
    if (state === 'play' && !rope) {
      const q = target();
      if (q) {
        ctx.strokeStyle = C.red; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.arc(q.x - camX, q.top, 10, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    const sx = p.x - camX, sy = p.y;

    // web
    if (rope) {
      ctx.strokeStyle = C.ink; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx, sy - 3); ctx.lineTo(rope.q.x - camX, rope.q.top); ctx.stroke();
    } else if (miss) {
      ctx.strokeStyle = C.mute; ctx.lineWidth = 1.5; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.moveTo(sx, sy - 3); ctx.lineTo(sx + 60 + (14 - miss) * 6, sy - 90 - (14 - miss) * 4); ctx.stroke();
      ctx.setLineDash([]);
    }

    drawPlayer(sx, sy);

    // HUD
    text(`POLES ${String(score).padStart(2, '0')}`, 16, 26, { size: 14 });
    text(`BEST ${String(best).padStart(2, '0')}`, W - 16, 26, { size: 14, align: 'right', color: C.mute });

    if (state !== 'play') {
      const bw = Math.min(W - 40, 420), bx = (W - bw) / 2;
      ctx.fillStyle = C.paper; ctx.fillRect(bx, 70, bw, 120);
      ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.strokeRect(bx, 70, bw, 120);
    }
    if (state === 'ready') {
      text('SWING BY', W / 2, 120, { font: DISPLAY, size: 44, align: 'center' });
      text('HOLD TO WEB A POLE · RELEASE TO FLY', W / 2, 150, { size: 13, align: 'center' });
      text('click, tap or press space to start', W / 2, 172, { size: 12, align: 'center', color: C.mute });
    } else if (state === 'over') {
      text('SPLAT.', W / 2, 118, { font: DISPLAY, size: 48, align: 'center', color: C.red });
      text(`${score} POLE${score === 1 ? '' : 'S'}${newBest ? ' · NEW BEST' : ''}`, W / 2, 148, { size: 14, align: 'center' });
      text('click, tap or space to go again', W / 2, 170, { size: 12, align: 'center', color: C.mute });
    }
  }

  /* ── loop (only while on screen) ─────────────────────────── */
  let running = false, visible = false, last = 0, acc = 0;
  function loop(now) {
    if (!visible) { running = false; return; }
    acc += Math.min(100, now - last); last = now;
    while (acc >= 1000 / 60) { if (state === 'play') step(); else t++; acc -= 1000 / 60; }
    draw();
    requestAnimationFrame(loop);
  }
  new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    if (visible && !running) { running = true; last = performance.now(); acc = 0; requestAnimationFrame(loop); }
  }).observe(cv);

  /* ── input ───────────────────────────────────────────────── */
  cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.focus({ preventScroll: true }); press(); });
  addEventListener('pointerup', () => holding && release());
  addEventListener('pointercancel', () => holding && release());
  cv.addEventListener('keydown', e => {
    if (e.code !== 'Space' && e.code !== 'ArrowUp' && e.code !== 'Enter') return;
    e.preventDefault();
    if (!e.repeat) press();
  });
  cv.addEventListener('keyup', e => { if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'Enter') release(); });
  cv.addEventListener('blur', () => holding && release());

  reset();
  if (document.fonts) document.fonts.ready.then(() => { if (!running) draw(); });
  draw();
})();
