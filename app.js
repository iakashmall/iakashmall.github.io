(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduce.matches;
  const listeners = [];
  const onMotion = (fn) => listeners.push(fn);
  const setPaused = (v) => { paused = v; listeners.forEach((fn) => fn(paused)); };

  /* Springs, in the model Astryx's motion layer uses (WWDC23 duration and bounce):
     mass 1, stiffness (2π/d)², damping (1 − bounce)·4π/d. One loop drives every spring. */
  const springs = new Set();
  let sraf = 0;
  const loop = (now) => {
    const dt = Math.min(0.032, (now - (loop.t || now)) / 1000); loop.t = now;
    for (const sp of springs) {
      const a = -sp.k * (sp.x - sp.to) - sp.c * sp.v; sp.v += a * dt; sp.x += sp.v * dt;
      if (Math.abs(sp.v) < sp.eps && Math.abs(sp.x - sp.to) < sp.eps) { sp.x = sp.to; sp.v = 0; springs.delete(sp); }
      sp.on(sp.x);
    }
    sraf = springs.size ? requestAnimationFrame(loop) : 0; if (!sraf) loop.t = 0;
  };
  const spring = (x, on, { duration = 0.5, bounce = 0, eps = 0.01 } = {}) => {
    const sp = { x, v: 0, to: x, on, eps, k: (2 * Math.PI / duration) ** 2, c: (1 - bounce) * 4 * Math.PI / duration };
    sp.set = (to) => { sp.to = to; if (paused) { sp.x = to; sp.v = 0; on(to); return; } springs.add(sp); if (!sraf) sraf = requestAnimationFrame(loop); };
    sp.jump = (to) => { sp.to = sp.x = to; sp.v = 0; on(to); };
    return sp;
  };

  /* Split the headline into letters that rise out of their lines */
  let ci = 0;
  $$('[data-split] .line').forEach((line) => {
    const t = line.textContent; line.textContent = ''; line.setAttribute('aria-hidden', 'true');
    for (const ch of t) { const s = document.createElement('span'); s.className = 'ch'; s.style.setProperty('--c', ci++); s.textContent = ch; line.appendChild(s); }
  });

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
  const ind = $('[data-ind]');
  let indX = 0, indW = 0;
  const paintInd = () => { ind.style.transform = `translateX(${indX}px) scaleX(${Math.max(0, indW) / 100})`; };
  const sx = spring(0, (v) => { indX = v; paintInd(); }, { duration: 0.55, bounce: 0.12 });
  const sw = spring(0, (v) => { indW = v; paintInd(); }, { duration: 0.55, bounce: 0.12 });
  const moveInd = (a) => {
    if (!a) { sw.set(0); return; }
    const L = a.parentElement.parentElement.getBoundingClientRect(), r = a.getBoundingClientRect();
    if (indW < 1) sx.jump(r.left - L.left); else sx.set(r.left - L.left);
    sw.set(r.width);
  };
  const links = new Map($$('.nav__links a').map((a) => [a.getAttribute('href').slice(1), a]));
  const secIO = new IntersectionObserver((es) => es.forEach((e) => {
    const a = links.get(e.target.id); if (!a) return;
    if (e.isIntersecting) { links.forEach((l) => l.removeAttribute('aria-current')); a.setAttribute('aria-current', 'true'); moveInd(a); }
    else if (a.getAttribute('aria-current') && e.boundingClientRect.top > 0) { a.removeAttribute('aria-current'); moveInd(null); }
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
    let mx = -1e4, my = -1e4, pIn = 0; const P = spring(0, (v) => { pIn = v; }, { duration: 0.6 });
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
    const near = (x, y) => { const d = Math.hypot(x - mx, y - my); return pIn * Math.max(0, 1 - d / 220); };
    const hero = canvas.parentElement;
    hero.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; P.set(1); run(); });
    hero.addEventListener('pointerleave', () => P.set(0));
    hero.addEventListener('click', (e) => {
      if (e.target.closest('a, button')) return;
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      let best = null, bd = 40;
      for (const ed of edges) {
        const A = nodes[ed.a], B = nodes[ed.b], dx = B.x - A.x, dy = B.y - A.y;
        const t = Math.max(0, Math.min(1, ((x - A.x) * dx + (y - A.y) * dy) / (dx * dx + dy * dy)));
        const d = Math.hypot(A.x + dx * t - x, A.y + dy * t - y); if (d < bd) { bd = d; best = ed; }
      }
      if (best && !best.dead) { if (trip) trip.e.dead = 0; trip = { e: best, flash: 500, dark: 2600 }; nodes[best.a].flash = nodes[best.b].flash = 1; run(); }
    });
    const fade = (x) => Math.min(1, Math.max(0.18, (x / W - 0.18) * 1.6)); // quieter behind the headline
    const draw = (now) => {
      const age = now - t0; const grow = Math.min(1, age / 1600);
      ctx.clearRect(0, 0, W, H);
      ctx.lineWidth = 1;
      for (const e of edges) {
        const A = nodes[e.a], B = nodes[e.b]; if (e.born > grow * 1.1) continue;
        const k = Math.min(1, (grow * 1.1 - e.born) * 4);
        const nb = near((A.x + B.x) / 2, (A.y + B.y) / 2);
        ctx.globalAlpha = Math.min(1, 0.55 * fade((A.x + B.x) / 2) + nb * 0.6) * (e.dead ? 0.15 : 1);
        ctx.strokeStyle = e === (trip && trip.e) && trip.flash > 0 ? C.hot : C.line; ctx.lineWidth = e === (trip && trip.e) && trip.flash > 0 ? 2 : 1;
        ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(A.x + (B.x - A.x) * k, A.y + (B.y - A.y) * k); ctx.stroke();
      }
      for (const n of nodes) {
        const nn = near(n.x, n.y), sz = 5 + nn * 4;
        ctx.globalAlpha = Math.min(1, Math.min(1, grow * 1.4) * fade(n.x) * (0.55 + n.flash * 0.45) + nn * 0.7);
        ctx.fillStyle = n.flash > 0.05 || nn > 0.3 ? C.pulse : C.node; ctx.fillRect(n.x - sz / 2, n.y - sz / 2, sz, sz);
        n.flash *= 0.94;
      }
      if (grow >= 1) for (const p of pulses) {
        const e = p.e; if (e.dead) continue;
        const A = nodes[p.from], B = nodes[p.from === e.a ? e.b : e.a];
        const x = A.x + (B.x - A.x) * p.t, y = A.y + (B.y - A.y) * p.t;
        ctx.globalAlpha = Math.min(1, fade(x) * (p.hot ? 1 : 0.8) + near(x, y));
        ctx.fillStyle = p.hot ? C.hot : C.pulse; ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      }
      ctx.globalAlpha = 1;
    };
    const tick = (now) => {
      raf = 0;
      const dt = Math.min(48, now - (tick.last || now)); tick.last = now;
      for (const p of pulses) {
        { const A = nodes[p.e.a]; p.t += p.v * dt * (1 + 2.5 * near(A.x, A.y)) * (1 / Math.max(0.6, p.e.len / 100)); }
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

  /* Spine: a bus bar with a node per section */
  const spine = $('[data-spine]');
  if (spine) {
    const fill = $('.spine__fill', spine);
    const secs = ['blackout', 'work', 'model', 'path', 'contact'].map((id) => document.getElementById(id)).filter(Boolean);
    const nodesEl = secs.map(() => { const n = document.createElement('span'); n.className = 'spine__node'; spine.appendChild(n); return n; });
    let tops = [];
    const measure = () => { const max = document.documentElement.scrollHeight - innerHeight; tops = secs.map((s) => Math.min(1, s.offsetTop / max)); nodesEl.forEach((n, i) => { n.style.top = (tops[i] * 100).toFixed(2) + '%'; }); };
    const fs = spring(0, (v) => { fill.style.transform = `scaleY(${v})`; }, { duration: 0.5 });
    const upd = () => {
      const max = document.documentElement.scrollHeight - innerHeight, p = Math.min(1, scrollY / max);
      fs.set(p); spine.classList.toggle('is-on', scrollY > innerHeight * 0.6);
      nodesEl.forEach((n, i) => n.classList.toggle('is-past', p >= tops[i] - 0.002));
    };
    measure(); upd();
    addEventListener('scroll', upd, { passive: true }); addEventListener('resize', () => { measure(); upd(); });
    addEventListener('load', () => { measure(); upd(); });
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
  $$('[data-reveal], [data-wipe], [data-wipe-head]').forEach((el) => revIO.observe(el));

  /* Blackout chapter: the actual line runs with the scroll */
  const chapter = $('#blackout');
  const pinMQ = matchMedia('(min-width: 60.01rem)');
  if (chapter) {
    const clip = $('[data-clip]', chapter), steps = $$('[data-step]', chapter), notes = $$('[data-note]', chapter);
    const model = $('[data-model]', chapter);
    const marks = [0, 0.42, 0.714, 0.995];
    const nowG = $('[data-now]', chapter), nowT = $('[data-now-t]', chapter), nowV = $('[data-now-v]', chapter);
    nowG.parentNode.appendChild(nowG);
    let DATA = null; fetch('assets/blackout.json').then((r) => r.json()).then((d) => { DATA = d; req(); });
    const X0 = 56, X1 = 704, months = { '07': 'Jul', '08': 'Aug' };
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
      if (DATA) {
        const i = Math.min(DATA.length - 1, Math.round(f * (DATA.length - 1))), row = DATA[i];
        const x = X0 + (X1 - X0) * i / (DATA.length - 1);
        nowG.setAttribute('transform', `translate(${Math.min(X1 - 52, Math.max(X0 + 52, x)).toFixed(1)} 0)`);
        $('line', nowG).setAttribute('transform', `translate(${(x - Math.min(X1 - 52, Math.max(X0 + 52, x))).toFixed(1)} 0)`);
        const [d, h] = row[0].split('T'); const [, m, dd] = d.split('-');
        nowT.textContent = `${+dd} ${months[m]} ${h}:00`;
        nowV.textContent = row[1] == null ? 'no reading' : fmt.format(row[1]) + ' MW';
        nowG.classList.toggle('is-on', f > 0.005 && f < 0.995);
      }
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
    const numS = spring(0, (v) => { out.textContent = fmt.format(Math.round(v)); }, { duration: 0.7, eps: 0.5 });
    let curve = null, curveFrom = null, curveTo = null, mk = 0;
    const tween = (to) => { if (!shown) { shown = 1; numS.jump(to); } else numS.set(to); };
    const morph = spring(1, (k) => { if (curveFrom) { curve = curveFrom.map((v, i) => v + (curveTo[i] - v) * k); renderDay(curve, mk); } }, { duration: 0.6, bounce: 0.05, eps: 0.002 });
    const drawDay = (month, dow, hol, hourSel) => {
      const vals = Array.from({ length: 24 }, (_, h) => { const [t, m] = clim(month, h); return predict(feats(month, dow, h, t, m, hol)); });
      const sel = predict(feats(month, dow, hourSel, +F.temp.value, +F.hum.value, hol));
      const target = [...vals, sel]; mk = hourSel;
      curveFrom = curve ? curve.slice() : target; curveTo = target;
      if (!curve) curve = target;
      morph.jump(0); morph.set(1);
    };
    const renderDay = (arr, hourSel) => {
      const vals = arr.slice(0, 24), sel = arr[24];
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
