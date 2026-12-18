(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduce.matches;
  const listeners = [];
  const onMotion = (fn) => listeners.push(fn);
  const setPaused = (v) => { paused = v; listeners.forEach((fn) => fn(paused)); };

  /* Load sequence */
  const start = () => document.body.classList.add('is-loaded');
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(start));
  setTimeout(start, 1200);

  /* Nav: stuck state, menu, current section */
  const nav = $('[data-nav]');
  const menu = $('[data-menu]');
  const onScroll = () => nav.classList.toggle('is-stuck', scrollY > 24);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  menu.addEventListener('click', () => {
    const open = !nav.classList.contains('is-open');
    nav.classList.toggle('is-open', open); menu.setAttribute('aria-expanded', String(open));
  });
  $$('.nav__links a').forEach((a) => a.addEventListener('click', () => { nav.classList.remove('is-open'); menu.setAttribute('aria-expanded', 'false'); }));
  const links = new Map($$('.nav__links a').map((a) => [a.getAttribute('href').slice(1), a]));
  const secIO = new IntersectionObserver((es) => es.forEach((e) => {
    const a = links.get(e.target.id); if (!a) return;
    if (e.isIntersecting) { links.forEach((l) => l.removeAttribute('aria-current')); a.setAttribute('aria-current', 'true'); }
  }), { rootMargin: '-45% 0px -50% 0px' });
  links.forEach((_, id) => { const s = document.getElementById(id); if (s) secIO.observe(s); });

  /* Motion toggle */
  const toggle = $('[data-motion-toggle]');
  const syncToggle = () => { toggle.textContent = paused ? 'Play motion' : 'Pause motion'; toggle.setAttribute('aria-pressed', String(paused)); };
  toggle.addEventListener('click', () => setPaused(!paused));
  onMotion(syncToggle); syncToggle();
  reduce.addEventListener('change', () => setPaused(reduce.matches));

  /* Hero: a live transmission grid */
  const canvas = $('[data-grid]');
  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    const css = getComputedStyle(document.documentElement);
    const col = (n) => css.getPropertyValue(n).trim();
    const C = { line: col('--color-rule-2'), node: col('--color-muted'), pulse: col('--color-ink-2'), hot: col('--color-accent') };
    let W = 0, H = 0, dpr = 1, nodes = [], edges = [], pulses = [], t0 = performance.now(), visible = true, raf = 0, trip = null, nextTrip = 6000;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const build = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const step = W < 700 ? 90 : 120; nodes = [];
      for (let y = step * 0.6; y < H; y += step * 0.8) for (let x = step * 0.4; x < W; x += step) {
        if (Math.random() < 0.22) continue;
        nodes.push({ x: x + rnd(-step * 0.3, step * 0.3), y: y + rnd(-step * 0.22, step * 0.22), flash: 0, adj: [] });
      }
      edges = [];
      nodes.forEach((n, i) => {
        const near = nodes.map((m, j) => [j, Math.hypot(m.x - n.x, m.y - n.y)]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 2);
        near.forEach(([j, d]) => {
          if (d > step * 1.7 || edges.some((e) => (e.a === i && e.b === j) || (e.a === j && e.b === i))) return;
          const e = { a: i, b: j, len: d, born: (n.x + nodes[j].x) / 2 / W, dead: 0 };
          edges.push(e); n.adj.push(e); nodes[j].adj.push(e);
        });
      });
      pulses = Array.from({ length: Math.min(36, Math.round(edges.length / 3)) }, spawn);
    };
    function spawn() { const e = edges[(Math.random() * edges.length) | 0]; return { e, from: e.a, t: Math.random(), v: rnd(0.0016, 0.0032), hot: Math.random() < 0.12 }; }
    const fade = (x) => Math.min(1, Math.max(0.18, (x / W - 0.18) * 1.6)); // quieter behind the headline
    const draw = (now) => {
      const age = now - t0; const grow = Math.min(1, age / 1600);
      ctx.clearRect(0, 0, W, H);
      ctx.lineWidth = 1;
      for (const e of edges) {
        const A = nodes[e.a], B = nodes[e.b]; if (e.born > grow * 1.1) continue;
        const k = Math.min(1, (grow * 1.1 - e.born) * 4);
        ctx.globalAlpha = 0.55 * fade((A.x + B.x) / 2) * (e.dead ? 0.15 : 1);
        ctx.strokeStyle = e === (trip && trip.e) && trip.flash > 0 ? C.hot : C.line;
        ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(A.x + (B.x - A.x) * k, A.y + (B.y - A.y) * k); ctx.stroke();
      }
      for (const n of nodes) {
        ctx.globalAlpha = Math.min(1, grow * 1.4) * fade(n.x) * (0.55 + n.flash * 0.45);
        ctx.fillStyle = n.flash > 0.05 ? C.pulse : C.node; ctx.fillRect(n.x - 2.5, n.y - 2.5, 5, 5);
        n.flash *= 0.94;
      }
      if (grow >= 1) for (const p of pulses) {
        const e = p.e; if (e.dead) continue;
        const A = nodes[p.from], B = nodes[p.from === e.a ? e.b : e.a];
        const x = A.x + (B.x - A.x) * p.t, y = A.y + (B.y - A.y) * p.t;
        ctx.globalAlpha = fade(x) * (p.hot ? 1 : 0.8);
        ctx.fillStyle = p.hot ? C.hot : C.pulse; ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      }
      ctx.globalAlpha = 1;
    };
    const tick = (now) => {
      raf = 0;
      const dt = Math.min(48, now - (tick.last || now)); tick.last = now;
      for (const p of pulses) {
        p.t += p.v * dt * (1 / Math.max(0.6, p.e.len / 100));
        if (p.t >= 1 || p.e.dead) {
          const at = p.from === p.e.a ? p.e.b : p.e.a; nodes[at].flash = 1;
          const next = nodes[at].adj.filter((e) => e !== p.e && !e.dead);
          if (next.length) { p.e = next[(Math.random() * next.length) | 0]; p.from = at; p.t = 0; } else Object.assign(p, spawn(), { t: 0 });
        }
      }
      nextTrip -= dt;
      if (!trip && nextTrip < 0 && edges.length) { const e = edges[(Math.random() * edges.length) | 0]; trip = { e, flash: 600, dark: 2400 }; }
      if (trip) {
        if (trip.flash > 0) { trip.flash -= dt; if (trip.flash <= 0) trip.e.dead = 1; }
        else { trip.dark -= dt; if (trip.dark <= 0) { trip.e.dead = 0; trip = null; nextTrip = 7000 + Math.random() * 5000; } }
      }
      draw(now);
      if (!paused && visible) raf = requestAnimationFrame(tick);
    };
    const run = () => { if (!raf && !paused && visible) { tick.last = 0; raf = requestAnimationFrame(tick); } };
    build();
    if (paused) { t0 = -1e9; draw(performance.now()); } else run();
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(canvas);
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { build(); t0 = -1e9; draw(performance.now()); run(); }, 150); });
    onMotion((p) => { if (p) { cancelAnimationFrame(raf); raf = 0; t0 = Math.min(t0, -1e9); draw(performance.now()); } else run(); });
  }

  /* Reveal once, and counters */
  const fmt = new Intl.NumberFormat('en-IN');
  const count = (el) => {
    const to = +el.dataset.count; if (paused) { el.textContent = fmt.format(to); return; }
    const t = performance.now();
    const f = (n) => { const k = Math.min(1, (n - t) / 1400); el.textContent = fmt.format(Math.round(to * (1 - Math.pow(1 - k, 4)))); if (k < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  };
  const revIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-seen'); $$('[data-count]', e.target).forEach(count); revIO.unobserve(e.target);
  }), { rootMargin: '0px 0px -12% 0px' });
  $$('[data-reveal]').forEach((el) => revIO.observe(el));

  /* Blackout chapter: the actual line runs with the scroll */
  const chapter = $('#blackout');
  const pinMQ = matchMedia('(min-width: 60.01rem)');
  if (chapter) {
    const clip = $('[data-clip]', chapter), steps = $$('[data-step]', chapter), notes = $$('[data-note]', chapter);
    const model = $('[data-model]', chapter);
    const marks = [0, 0.42, 0.714, 0.995];
    const full = clip.getAttribute('width');
    let ticking = false;
    const update = () => {
      ticking = false;
      const pinned = pinMQ.matches && !reduce.matches;
      chapter.classList.toggle('is-pinned', pinned);
      if (!pinned) { clip.setAttribute('width', full); steps.forEach((s) => s.classList.add('is-on')); notes.forEach((n) => n.classList.add('is-on')); return; }
      const r = chapter.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
      const f = Math.min(1, Math.max(0, (p - 0.04) / 0.82));
      clip.setAttribute('width', (full * f).toFixed(1));
      let now = 0; marks.forEach((m, i) => { if (f >= m) now = i; });
      steps.forEach((s, i) => { s.classList.toggle('is-on', i <= now); s.classList.toggle('is-now', i === now); });
      notes.forEach((n) => n.classList.toggle('is-on', +n.dataset.note <= now));
    };
    const req = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    addEventListener('scroll', req, { passive: true }); addEventListener('resize', req); pinMQ.addEventListener('change', req); update();
    if (model && model.getTotalLength && !reduce.matches) {
      const L = model.getTotalLength();
      model.style.strokeDasharray = `5 5`;
      new IntersectionObserver(([e], o) => {
        if (!e.isIntersecting) return; o.disconnect();
        model.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'cubic-bezier(0.16,1,0.3,1)', fill: 'both' });
      }, { threshold: 0.3 }).observe(model.closest('svg'));
    }
  }

  /* Architecture: alarms flowing */
  const flow = $('[data-flow]');
  if (flow) {
    const NS = 'http://www.w3.org/2000/svg', dots = $('[data-dots]', flow);
    $$('.flow__edges path', flow).forEach((p, i) => {
      for (let k = 0; k < 2; k++) {
        const c = document.createElementNS(NS, 'circle'); c.setAttribute('r', '3.5');
        const m = document.createElementNS(NS, 'animateMotion');
        const dur = 1.4 + (i % 3) * 0.3;
        m.setAttribute('dur', dur + 's'); m.setAttribute('begin', (k * dur / 2 + i * 0.25).toFixed(2) + 's');
        m.setAttribute('repeatCount', 'indefinite'); m.setAttribute('path', p.getAttribute('d'));
        c.appendChild(m); dots.appendChild(c);
      }
    });
    let inView = false;
    const sync = () => { if (paused || !inView) flow.pauseAnimations(); else flow.unpauseAnimations(); dots.style.display = paused && reduce.matches ? 'none' : ''; };
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync(); }).observe(flow);
    onMotion(sync); flow.pauseAnimations(); sync();
  }

  /* RAG replay */
  const rag = $('[data-rag]');
  if (rag) {
    const q = $('.rag__q', rag), status = $('[data-rag-status]', rag), src = $$('.rag__src li', rag), ans = $('[data-rag-answer]', rag), btn = $('[data-rag-replay]', rag);
    const text = ans.textContent.trim(); ans.setAttribute('aria-label', text);
    [q, status, ...src].forEach((el) => el.setAttribute('data-rag-step', ''));
    let timers = [], typing = 0;
    const later = (ms, fn) => timers.push(setTimeout(fn, ms));
    const play = () => {
      timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(typing);
      [q, status, ...src].forEach((el) => el.classList.remove('is-on')); ans.textContent = '';
      if (paused) { [q, status, ...src].forEach((el) => el.classList.add('is-on')); ans.textContent = text; return; }
      btn.disabled = true;
      later(150, () => q.classList.add('is-on'));
      later(900, () => status.classList.add('is-on'));
      src.forEach((el, i) => later(1500 + i * 140, () => el.classList.add('is-on')));
      later(2500, () => {
        const caret = document.createElement('span'); caret.className = 'caret';
        const t = performance.now();
        const step = (n) => {
          const k = Math.min(text.length, Math.floor((n - t) / 16));
          ans.textContent = text.slice(0, k); if (k < text.length) { ans.appendChild(caret); typing = requestAnimationFrame(step); } else btn.disabled = false;
        };
        typing = requestAnimationFrame(step);
      });
    };
    btn.addEventListener('click', play);
    new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); play(); } }, { threshold: 0.4 }).observe(rag);
  }

  /* Towers clip: plays once when it comes into view */
  const towers = $('[data-towers]');
  if (towers) {
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !paused && !towers.dataset.played) { towers.dataset.played = '1'; towers.preload = 'auto'; towers.play().catch(() => {}); }
    }, { threshold: 0.5 }).observe(towers);
  }

  /* Forecast lab: the DILLI·GRID model in the browser */
  const lab = $('[data-lab]');
  if (lab) {
    const out = $('[data-mw]', lab), daySvg = $('[data-day]', lab);
    let MODEL = null, CTX = null, shown = 0, anim = 0;
    const fr = Math.fround;
    const predict = (x) => {
      let s = MODEL.base_score;
      for (const t of MODEL.trees) { let i = 0; while (t.feat[i] !== -1) i = fr(x[t.feat[i]]) < fr(t.thr[i]) ? t.left[i] : t.right[i]; s += t.leaf[i]; }
      return s;
    };
    const feats = (month, dow, hour, temp, hum, hol) => {
      const f = {
        hour_sin: Math.sin(2 * Math.PI * hour / 24), hour_cos: Math.cos(2 * Math.PI * hour / 24),
        month_sin: Math.sin(2 * Math.PI * month / 12), month_cos: Math.cos(2 * Math.PI * month / 12),
        dayofweek: dow, is_weekend: dow >= 5 ? 1 : 0, is_holiday: hol ? 1 : 0, temp_c: temp, humidity: hum,
        cooling_dh: Math.max(temp - 24, 0), heating_dh: Math.max(18 - temp, 0), temp_x_humidity: temp * hum / 100,
      };
      return MODEL.features.map((k) => f[k]);
    };
    const clim = (m, h) => CTX.climatology[m + '-' + h] || [25, 55];
    const F = lab.elements;
    const paint = (el) => el.style.setProperty('--fill', ((el.value - el.min) / (el.max - el.min)) * 100 + '%');
    const typical = () => { const [t, h] = clim(+F.month.value, +F.hour.value); F.temp.value = Math.round(t * 2) / 2; F.hum.value = Math.round(h); };
    const tween = (to) => {
      cancelAnimationFrame(anim);
      if (paused || !shown) { shown = to; out.textContent = fmt.format(Math.round(to)); return; }
      const from = shown, t = performance.now();
      const f = (n) => { const k = Math.min(1, (n - t) / 500); shown = from + (to - from) * (1 - Math.pow(1 - k, 3)); out.textContent = fmt.format(Math.round(shown)); if (k < 1) anim = requestAnimationFrame(f); };
      anim = requestAnimationFrame(f);
    };
    const drawDay = (month, dow, hol, hourSel) => {
      const vals = Array.from({ length: 24 }, (_, h) => { const [t, m] = clim(month, h); return predict(feats(month, dow, h, t, m, hol)); });
      const sel = predict(feats(month, dow, hourSel, +F.temp.value, +F.hum.value, hol));
      const lo = 0, hi = 6000, X = (h) => 40 + h * (430 / 23), Y = (v) => 140 - (v - lo) / (hi - lo) * 128;
      const d = vals.map((v, h) => (h ? 'L' : 'M') + X(h).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
      let g = '';
      [0, 2000, 4000, 6000].forEach((v) => { g += `<line class="gl" x1="40" x2="470" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="32" y="${Y(v) + 4}" text-anchor="end">${v / 1000}k</text>`; });
      [0, 6, 12, 18, 23].forEach((h) => { g += `<text class="ax" x="${X(h)}" y="158" text-anchor="middle">${String(h).padStart(2, '0')}:00</text>`; });
      daySvg.innerHTML = g + `<path class="area" d="${d}L${X(23)} 140L${X(0)} 140Z"/><path class="ln" d="${d}"/><rect class="mark" x="${X(hourSel) - 4}" y="${Y(sel) - 4}" width="8" height="8"/>`;
    };
    const update = () => {
      if (!MODEL) return;
      [F.hour, F.temp, F.hum].forEach(paint);
      const month = +F.month.value, dow = +F.dow.value, hour = +F.hour.value, temp = +F.temp.value, hum = +F.hum.value, hol = F.holiday.checked;
      F.hourOut.value = String(hour).padStart(2, '0') + ':00'; F.tempOut.value = temp + ' °C'; F.humOut.value = hum + '%';
      tween(predict(feats(month, dow, hour, temp, hum, hol)));
      drawDay(month, dow, hol, hour);
    };
    lab.addEventListener('input', (e) => { if (e.target === F.month || e.target === F.hour) typical(); update(); });
    $('[data-typical]', lab).addEventListener('click', () => { typical(); update(); });
    [F.hour, F.temp, F.hum].forEach(paint);
    new IntersectionObserver(([e], o) => {
      if (!e.isIntersecting) return; o.disconnect();
      Promise.all([fetch('assets/model.json').then((r) => r.json()), fetch('assets/context.json').then((r) => r.json())])
        .then(([m, c]) => { MODEL = m; CTX = c; update(); })
        .catch(() => { out.textContent = 'Model failed to load'; });
    }, { rootMargin: '600px 0px' }).observe(lab);
  }
})();
