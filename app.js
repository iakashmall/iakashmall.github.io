(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = new Intl.NumberFormat('en-IN');
  const G = window.gsap, ST = window.ScrollTrigger, Split = window.SplitText;
  const motion = !reduce && G && ST && Split;

  /* Nav menu */
  const nav = $('[data-nav]'), menu = $('[data-menu]');
  menu.addEventListener('click', () => { const o = !nav.classList.contains('is-open'); nav.classList.toggle('is-open', o); menu.setAttribute('aria-expanded', String(o)); });

  const setStuck = () => nav.classList.toggle('is-stuck', scrollY > 40);
  addEventListener('scroll', setStuck, { passive: true }); setStuck();

  /* The load scale: one set of steps for every colour that stands for demand */
  const STEPS = ['--l0', '--l1', '--l2', '--l3', '--marigold'];
  const bin = (mw) => [2200, 2800, 3400, 4000].filter((t) => mw >= t).length;
  const heatOf = (mw) => `var(${STEPS[bin(mw)]})`;

  /* Exhibits draw once, when they come into view */
  const shown = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-shown'); shown.unobserve(e.target); } }), { threshold: 0.35 });
  $$('[data-seq]').forEach((el) => {
    const n = +el.dataset.seq, out = n === 24;
    for (let i = 0; i < n; i++) {
      const c = document.createElement('i'); c.style.setProperty('--d', out ? 1300 + i * 45 : i * 7);
      if (!out) c.style.setProperty('--k', Math.floor(i / 24)); el.appendChild(c);
    }
  });
  $$('.duel, .seq').forEach((el) => shown.observe(el));

  /* Skyline and heatmap, both from the DILLI·GRID load record */
  const bars = $('[data-skyline-bars]'), read = $('[data-skyline-read]'), heat = $('[data-heat]');
  let growSkyline = () => {};
  const loadData = fetch('assets/load.json').then((r) => r.json()).then(({ weeks, hm }) => {
    if (heat) {
      const mons = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      hm.forEach((row, m) => {
        const l = document.createElement('span'); l.textContent = mons[m]; heat.appendChild(l);
        row.forEach((v, h) => { const c = document.createElement('i'); c.style.setProperty('--c', heatOf(v)); c.style.setProperty('--d', (m + h) * 28); heat.appendChild(c); });
      });
      shown.observe(heat);
    }
    if (!bars) return;
    const top = Math.max(...weeks.map((w) => w[1]));
    const els = weeks.map(([, v]) => { const b = document.createElement('i'); b.style.setProperty('--h', (v / top).toFixed(4)); b.style.setProperty('--c', heatOf(v)); bars.appendChild(b); return b; });
    const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    const rest = () => { read.textContent = 'Peak week, 25 Jun 2012: 4,434 MW'; els.forEach((b) => { b.style.transform = ''; }); };
    rest();
    bars.addEventListener('pointermove', (e) => {
      const r = bars.getBoundingClientRect(), i = Math.min(els.length - 1, Math.max(0, Math.floor((e.clientX - r.left) / r.width * els.length)));
      read.textContent = `Week of ${day.format(new Date(weeks[i][0] + 'T00:00'))}: ${fmt.format(weeks[i][1])} MW`;
      if (motion) els.forEach((b, k) => { const n = Math.abs(k - i); b.style.transform = n < 9 ? `scaleY(${(1 + 0.16 * Math.cos(n / 9 * Math.PI / 2) ** 2).toFixed(3)})` : ''; });
    });
    bars.addEventListener('pointerleave', rest);
    if (motion) {
      G.set(els, { scaleY: 0 }); els.forEach((b) => { b.style.transition = 'none'; });
      growSkyline = () => G.to(els, { scaleY: 1, duration: 1.5, ease: 'expo.out', stagger: { amount: 1.1 }, onComplete: () => els.forEach((b) => { b.style.transform = ''; b.style.transition = ''; }) });
    }
  }).catch(() => { if (read) read.textContent = ''; });

  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();

  /* Architecture: alarms flowing */
  const flow = $('.flow');
  if (flow) {
    const NS = 'http://www.w3.org/2000/svg', dots = $('[data-dots]', flow);
    $$('.flow__edges path', flow).forEach((p, i) => {
      for (let k = 0; k < 2; k++) {
        const c = document.createElementNS(NS, 'circle'); c.setAttribute('r', '3');
        const m = document.createElementNS(NS, 'animateMotion'), dur = 1.5 + (i % 3) * 0.3;
        m.setAttribute('dur', dur + 's'); m.setAttribute('begin', (-k * dur / 2 - i * 0.25 - 0.01).toFixed(2) + 's');
        m.setAttribute('repeatCount', 'indefinite'); m.setAttribute('path', p.getAttribute('d'));
        c.appendChild(m); dots.appendChild(c);
      }
    });
    if (reduce) dots.remove();
    else new IntersectionObserver(([e]) => (e.isIntersecting ? flow.unpauseAnimations() : flow.pauseAnimations())).observe(flow);
  }

  /* AFILAR: a scan passes down the picture, the four checks light in turn */
  const scan = $('[data-scan]');
  if (scan) {
    const view = $('.scan__view', scan), marks = $$('li', scan);
    if (!motion) marks.forEach((m) => m.classList.add('is-on'));
    else {
      const t = G.timeline({ repeat: -1, repeatDelay: 1.8, paused: true });
      t.set(view, { '--y': 0, '--o': 1 }).call(() => marks.forEach((m) => m.classList.remove('is-on')), null, 0)
        .to(view, { '--y': 100, duration: 2.8, ease: 'none' }, 0.5).set(view, { '--o': 0 });
      marks.forEach((m, i) => t.call(() => m.classList.add('is-on'), null, 0.9 + i * 0.75));
      new IntersectionObserver(([e]) => (e.isIntersecting ? t.play() : t.pause()), { threshold: 0.3 }).observe(scan);
    }
  }

  /* RAG replay */
  const rag = $('[data-rag]');
  let playRag = () => {};
  if (rag) {
    const parts = [$('.rag__q', rag), $('.rag__status', rag), ...$$('.rag__src li', rag)];
    const ans = $('[data-rag-answer]', rag), btn = $('[data-rag-replay]', rag), text = ans.textContent.trim();
    ans.setAttribute('aria-label', text); parts.forEach((p) => p.setAttribute('data-rag-step', ''));
    let timers = [], raf = 0;
    playRag = () => {
      timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf);
      parts.forEach((p) => p.classList.remove('is-on')); ans.textContent = '';
      if (reduce) { parts.forEach((p) => p.classList.add('is-on')); ans.textContent = text; return; }
      btn.disabled = true;
      const at = (ms, fn) => timers.push(setTimeout(fn, ms));
      at(100, () => parts[0].classList.add('is-on')); at(800, () => parts[1].classList.add('is-on'));
      parts.slice(2).forEach((p, i) => at(1300 + i * 130, () => p.classList.add('is-on')));
      at(2200, () => {
        const caret = document.createElement('span'); caret.className = 'caret'; const t = performance.now();
        const step = (n) => { const k = Math.min(text.length, Math.floor((n - t) / 15)); ans.textContent = text.slice(0, k);
          if (k < text.length) { ans.appendChild(caret); raf = requestAnimationFrame(step); } else btn.disabled = false; };
        raf = requestAnimationFrame(step);
      });
    };
    btn.addEventListener('click', playRag);
    if (!motion || innerWidth <= 960) new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); playRag(); } }, { threshold: 0.4 }).observe(rag);
  }

  /* The working set */
  const glyphs = $('[data-glyphs]');
  if (glyphs) {
    const big = $('[data-glyph-big]', glyphs), cap = $('[data-glyph-cap]', glyphs), cells = $$('button', glyphs);
    const show = (b) => {
      cells.forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
      if (big.textContent === b.textContent) return;
      big.textContent = b.textContent; cap.textContent = b.dataset.g; big.parentElement.dataset.g = b.dataset.g;
      if (motion) G.fromTo(big, { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.6, ease: 'expo.out' });
    };
    cells.forEach((b) => { b.addEventListener('mouseenter', () => show(b)); b.addEventListener('focus', () => show(b)); b.addEventListener('click', () => show(b)); });
    cells[0].setAttribute('aria-pressed', 'true');
  }

  /* Forecast lab: the DILLI·GRID model in the browser */
  const lab = $('[data-lab]');
  if (lab) {
    const out = $('[data-mw]', lab), daySvg = $('[data-day]', lab), F = lab.elements, panel = $('.lab__out', lab), scale = $$('[data-scale] li', lab);
    let MODEL = null, CTX = null;
    const fr = Math.fround;
    const predict = (x) => { let s = MODEL.base_score; for (const t of MODEL.trees) { let i = 0; while (t.feat[i] !== -1) i = fr(x[t.feat[i]]) < fr(t.thr[i]) ? t.left[i] : t.right[i]; s += t.leaf[i]; } return s; };
    const feats = (month, dow, hour, temp, hum, hol) => {
      const f = { hour_sin: Math.sin(2 * Math.PI * hour / 24), hour_cos: Math.cos(2 * Math.PI * hour / 24), month_sin: Math.sin(2 * Math.PI * month / 12), month_cos: Math.cos(2 * Math.PI * month / 12),
        dayofweek: dow, is_weekend: dow >= 5 ? 1 : 0, is_holiday: hol ? 1 : 0, temp_c: temp, humidity: hum, cooling_dh: Math.max(temp - 24, 0), heating_dh: Math.max(18 - temp, 0), temp_x_humidity: temp * hum / 100 };
      return MODEL.features.map((k) => f[k]);
    };
    const clim = (m, h) => CTX.climatology[m + '-' + h] || [25, 55];
    const typical = () => { const [t, h] = clim(+F.month.value, +F.hour.value); F.temp.value = Math.round(t * 2) / 2; F.hum.value = Math.round(h); };
    const num = { v: 0 }, cur = { arr: null };
    const render = (arr, hourSel) => {
      const X = (h) => 40 + h * (430 / 23), Y = (v) => 140 - v / 6000 * 128;
      const d = arr.slice(0, 24).map((v, h) => (h ? 'L' : 'M') + X(h).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
      let g = '';
      [0, 2000, 4000, 6000].forEach((v) => { g += `<line class="gl" x1="40" x2="470" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="32" y="${Y(v) + 4}" text-anchor="end">${v / 1000}k</text>`; });
      [0, 6, 12, 18, 23].forEach((h) => { g += `<text class="ax" x="${X(h)}" y="158" text-anchor="middle">${String(h).padStart(2, '0')}:00</text>`; });
      daySvg.innerHTML = g + `<path class="area" d="${d}L${X(23)} 140L${X(0)} 140Z"/><path class="ln" d="${d}"/><rect class="mark" x="${X(hourSel) - 4}" y="${Y(arr[24]) - 4}" width="8" height="8"/>`;
    };
    const update = () => {
      if (!MODEL) return;
      const month = +F.month.value, dow = +F.dow.value, hour = +F.hour.value, temp = +F.temp.value, hum = +F.hum.value, hol = F.holiday.checked;
      F.hourOut.value = String(hour).padStart(2, '0') + ':00'; F.tempOut.value = temp + ' °C'; F.humOut.value = hum + '%';
      const mw = predict(feats(month, dow, hour, temp, hum, hol)), step = bin(mw);
      panel.dataset.load = step; scale.forEach((li, i) => li.classList.toggle('is-now', i === step));
      const target = [...Array.from({ length: 24 }, (_, h) => { const [t, m] = clim(month, h); return predict(feats(month, dow, h, t, m, hol)); }), mw];
      if (!motion || !cur.arr) { cur.arr = target; num.v = mw; out.textContent = fmt.format(Math.round(mw)); render(target, hour); return; }
      G.to(num, { v: mw, duration: 0.8, ease: 'expo.out', overwrite: true, onUpdate: () => { out.textContent = fmt.format(Math.round(num.v)); } });
      const from = cur.arr.slice(), k = { t: 0 };
      G.to(k, { t: 1, duration: 0.7, ease: 'power3.out', overwrite: true, onUpdate: () => { cur.arr = from.map((v, i) => v + (target[i] - v) * k.t); render(cur.arr, hour); } });
    };
    lab.addEventListener('input', (e) => { if (e.target === F.month || e.target === F.hour) typical(); update(); });
    $('[data-typical]', lab).addEventListener('click', () => { typical(); update(); });
    new IntersectionObserver(([e], o) => {
      if (!e.isIntersecting) return; o.disconnect();
      Promise.all([fetch('assets/model.json').then((r) => r.json()), fetch('assets/context.json').then((r) => r.json())])
        .then(([m, c]) => { MODEL = m; CTX = c; update(); }).catch(() => { out.textContent = 'Model failed to load'; });
    }, { rootMargin: '800px 0px' }).observe(lab);
  }

  /* Blackout chapter: shared painter, driven by a scroll progress */
  const chapter = $('[data-chapter]');
  let paintChapter = () => {};
  if (chapter) {
    const svg = $('.chart__svg', chapter), clip = $('[data-clip]', chapter), steps = $$('[data-step]', chapter), notes = $$('[data-note]', chapter);
    const nowG = $('[data-now]', chapter), nowT = $('[data-now-t]', chapter), nowV = $('[data-now-v]', chapter);
    if (nowG) svg.appendChild(nowG);
    const full = +clip.getAttribute('width'), marks = [0, 0.42, 0.714, 0.995], X0 = 56, X1 = 704, mon = { '07': 'Jul', '08': 'Aug' };
    let DATA = null; fetch('assets/blackout.json').then((r) => r.json()).then((d) => { DATA = d; });
    paintChapter = (f) => {
      clip.setAttribute('width', (full * f).toFixed(1));
      let now = 0; marks.forEach((m, i) => { if (f >= m) now = i; });
      steps.forEach((s, i) => { s.classList.toggle('is-on', i <= now); s.classList.toggle('is-now', i === now); });
      notes.forEach((n) => n.classList.toggle('is-on', +n.dataset.note <= now));
      if (DATA && nowG) {
        const i = Math.min(DATA.length - 1, Math.round(f * (DATA.length - 1))), row = DATA[i];
        const x = X0 + (X1 - X0) * i / (DATA.length - 1), tx = Math.min(X1 - 52, Math.max(X0 + 52, x));
        nowG.setAttribute('transform', `translate(${tx.toFixed(1)} 0)`);
        $('line', nowG).setAttribute('transform', `translate(${(x - tx).toFixed(1)} 0)`);
        const [d, h] = row[0].split('T'), [, m, dd] = d.split('-');
        nowT.textContent = `${+dd} ${mon[m]} ${h}:00`; nowV.textContent = row[1] == null ? 'no reading' : fmt.format(row[1]) + ' MW';
        nowG.classList.toggle('is-on', f > 0.005 && f < 0.995);
        chapter.classList.toggle('is-out', chapter.classList.contains('is-scrubbing') && (row[1] == null || row[1] < 1500));
      }
    };
  }

  if (!motion) { paintChapter(1); const L = $('[data-loader]'); if (L) L.remove(); return; }

  /* ===== Cinematic layer ===== */
  G.registerPlugin(ST, Split);
  const lenis = new window.Lenis({ lerp: 0.09, wheelMultiplier: 0.95 });
  lenis.on('scroll', ST.update);
  G.ticker.add((t) => lenis.raf(t * 1000)); G.ticker.lagSmoothing(0);
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href'); if (id.length < 2) return; const t = $(id); if (!t) return;
    e.preventDefault(); nav.classList.remove('is-open'); menu.setAttribute('aria-expanded', 'false');
    lenis.scrollTo(t, { offset: id === '#top' ? 0 : -68, duration: 1.6 });
  }));

  /* Progress, and a nav that steps aside while reading */
  G.to('[data-progress]', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true } });
  let lastY = 0;
  lenis.on('scroll', ({ scroll }) => { nav.classList.toggle('is-hidden', scroll > lastY && scroll > 400 && !nav.classList.contains('is-open')); lastY = scroll; });
  fontsReady.then(() => {

    /* Hero: the specimen sets itself */
    const name = new Split('.poster__name', { type: 'chars', charsClass: 'split-char', mask: 'chars' });
    const stmt = new Split('.hero__statement', { type: 'lines', linesClass: 'split-line', mask: 'lines' });
    const tl = G.timeline({ defaults: { ease: 'expo.out' }, paused: true });
    tl.from(name.chars, { yPercent: 115, duration: 1.4, stagger: 0.045 }, 0.35)
      .from(stmt.lines, { yPercent: 110, duration: 1.2, stagger: 0.1 }, 0.9)
      .from('.hero__side', { y: 30, opacity: 0, duration: 1.2 }, 1.1);
    G.to('.poster', { yPercent: -18, scale: 0.94, transformOrigin: 'left bottom', ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    const mm = G.matchMedia();
    mm.add('(min-width: 60.01rem) and (min-height: 560px)', () => {
      /* Blackout: pinned while the actual line runs */
      if (chapter) {
        chapter.classList.add('is-scrubbing'); paintChapter(0);
        ST.create({ trigger: '[data-chapter-pin]', start: 'top top', end: '+=260%', pin: true, scrub: true, anticipatePin: 1,
          onUpdate: (self) => paintChapter(Math.min(1, Math.max(0, (self.progress - 0.05) / 0.85))) });
      }
      /* Work: cards stick and pile; the one underneath steps back */
      const panels = $$('.work .panel'), count = $('[data-work-n]');
      panels.forEach((p, i) => {
        p.style.setProperty('--i', i);
        ST.create({ trigger: p, start: 'top 55%', end: 'bottom 55%', onToggle: (self) => { if (self.isActive) count.textContent = String(i + 1).padStart(2, '0'); } });
        const next = panels[i + 1];
        if (next) G.fromTo(p, { scale: 1 }, { scale: 0.93, ease: 'none', immediateRender: false, scrollTrigger: { trigger: next, start: 'top bottom', end: 'top 25%', scrub: true } });
        G.from(p.querySelectorAll('.panel__title, .panel__role, .panel__text > p:not([class]), .figs, .stack, .link'), { y: 40, opacity: 0, stagger: 0.06, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: p, start: 'top 75%' } });
        const m = $('.panel__media > *', p);
        if (m && !p.matches('.panel--rag')) G.fromTo(m, { yPercent: 10, scale: 0.94 }, { yPercent: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: p, start: 'top bottom', end: 'top top', scrub: true } });
      });
      const ragPanel = rag && rag.closest('.panel');
      if (ragPanel) ST.create({ trigger: ragPanel, start: 'top 60%', once: true, onEnter: playRag });
      return () => { chapter && chapter.classList.remove('is-scrubbing'); paintChapter(1); };
    });
    mm.add('(max-width: 60rem), (max-height: 559px)', () => { paintChapter(1); });

    /* Heads: lines rise out of their own baseline */
    $$('[data-split-lines]').forEach((el) => {
      if (el.classList.contains('hero__statement')) return;
      const s = new Split(el, { type: 'lines', linesClass: 'split-line', mask: 'lines' });
      G.from(s.lines, { yPercent: 110, duration: 1.2, stagger: 0.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%' } });
    });
    $$('[data-split-chars]').forEach((el) => {
      if (el.classList.contains('poster__name')) return;
      const s = new Split(el, { type: 'chars', charsClass: 'split-char', mask: 'chars' });
      G.from(s.chars, { yPercent: 110, duration: 1.1, stagger: 0.035, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%' } });
    });
    $$('[data-rise]').forEach((el) => G.from(el, { y: 36, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } }));

    /* Bands: each colour wipes across, its line following */
    $$('.band').forEach((li, i) => {
      const from = i % 2 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)';
      G.fromTo(li, { clipPath: from }, { clipPath: 'inset(0 0% 0 0%)', ease: 'none', scrollTrigger: { trigger: li, start: 'top 100%', end: 'top 68%', scrub: 0.4 } });
      G.fromTo($('.fall__line > span', li), { xPercent: i % 2 ? 14 : -14 }, { xPercent: 0, ease: 'none', scrollTrigger: { trigger: li, start: 'top 100%', end: 'top 60%', scrub: 0.6 } });
    });

    /* The plate: printed from the bottom edge, then settles */
    G.fromTo('.plate__frame', { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 1.6, ease: 'expo.inOut', scrollTrigger: { trigger: '.plate', start: 'top 80%' } });
    G.fromTo('.plate__frame img', { scale: 1.25 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.plate', start: 'top bottom', end: 'bottom top', scrub: true } });

    /* Character set cells fall into place */
    G.from('.glyphs__grid button', { opacity: 0, scale: 0.4, duration: 0.7, ease: 'expo.out', clearProps: 'transform', stagger: { each: 0.03, from: 'random' }, scrollTrigger: { trigger: '.glyphs__grid', start: 'top 80%' } });

    /* Lab panel */
    G.from('.lab__panel', { y: 60, opacity: 0, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: '.lab__panel', start: 'top 85%' } });

    /* Contact: the email rises after the head */
    G.from('.contact__mail', { y: 40, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.contact__mail', start: 'top 92%' } });

    /* Intro: words darken as the statement scrolls through */
    $$('[data-fill]').forEach((el) => {
      const words = el.textContent.trim().split(/\s+/); el.setAttribute('aria-label', el.textContent.trim()); el.textContent = '';
      const spans = words.map((w, i) => { const s = document.createElement('span'); s.className = 'w'; s.setAttribute('aria-hidden', 'true'); s.textContent = w; el.appendChild(s); if (i < words.length - 1) el.appendChild(document.createTextNode(' ')); return s; });
      ST.create({ trigger: el, start: 'top 80%', end: 'bottom 40%', scrub: true, onUpdate: (self) => { const n = Math.round(self.progress * spans.length); spans.forEach((s, i) => s.classList.toggle('is-on', i < n)); } });
    });

    /* Which section the nav marks */
    const links = $$('.nav__links a');
    ['work', 'model', 'path', 'contact'].forEach((id, i) => {
      const s = document.getElementById(id); if (!s) return;
      ST.create({ trigger: s, start: 'top 50%', end: 'bottom 50%', onToggle: (self) => { if (self.isActive) { links.forEach((l) => l.removeAttribute('aria-current')); links[i].setAttribute('aria-current', 'true'); } else links[i].removeAttribute('aria-current'); } });
    });

    /* Footer: the name rises letter by letter */
    const giant = $('[data-giant]');
    if (giant) {
      const gs = new Split(giant, { type: 'chars', charsClass: 'split-char', mask: 'chars' });
      G.from(gs.chars, { yPercent: 105, stagger: 0.05, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: giant, start: 'top 95%' } });
    }

    /* Loader: the name builds in tints, the count runs, the curtain lifts, then the hero sets */
    const loader = $('[data-loader]');
    const seen = (() => { try { return sessionStorage.getItem('am-seen'); } catch (e) { return null; } })();
    if (loader) {
      const cols = $$('.loader__cols i', loader), letters = $$('.loader__name span', loader), n = $('[data-load-n]', loader), c = { v: 0 };
      const lt = G.timeline({ onComplete: () => { loader.remove(); try { sessionStorage.setItem('am-seen', '1'); } catch (e) {} } });
      lenis.stop();
      lt.to(letters, { opacity: 0.25, duration: 0.25, stagger: 0.05 })
        .to(letters, { opacity: 0.6, duration: 0.25, stagger: 0.05 }, 0.2)
        .to(letters, { opacity: 1, duration: 0.3, stagger: 0.05 }, 0.45)
        .to(c, { v: 100, duration: 1.3, ease: 'power2.inOut', onUpdate: () => { n.textContent = Math.round(c.v); } }, 0)
        .to(cols, { scaleY: 1, duration: 0.7, ease: 'expo.inOut', stagger: 0.045 }, '-=0.25')
        .to($$('.loader__name, .loader__count, .loader__line', loader), { opacity: 0, duration: 0.2 }, '<0.35')
        .add(() => { loader.classList.add('is-lifting'); G.set(cols, { transformOrigin: 'top' }); })
        .to(cols, { scaleY: 0, duration: 0.8, ease: 'expo.inOut', stagger: 0.045, onStart: () => { tl.play(); loadData.then(() => growSkyline()); lenis.start(); } });
      if (seen) lt.timeScale(2.2);
    } else { tl.play(); loadData.then(() => growSkyline()); }

    ST.refresh();
  });

  /* Pointer effects: only for a fine pointer */
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.documentElement.classList.add('has-cursor');
    const cur = $('[data-cursor]'), label = $('[data-cursor-label]');
    const xTo = G.quickTo(cur, 'x', { duration: 0.35, ease: 'power3' }), yTo = G.quickTo(cur, 'y', { duration: 0.35, ease: 'power3' });
    addEventListener('pointermove', (e) => { xTo(e.clientX); yTo(e.clientY); cur.classList.add('is-on'); }, { passive: true });
    document.addEventListener('pointerleave', () => cur.classList.remove('is-on'));
    document.addEventListener('pointerover', (e) => {
      const t = e.target.closest('[data-cursor-text]'), l = e.target.closest('a, button, select, input, label');
      cur.classList.toggle('is-big', !!t && !l); label.textContent = t ? t.dataset.cursorText : '';
      cur.classList.toggle('is-link', !!l);
      const dark = !!e.target.closest('.hero, .nav, .intro, .glyphs, .panel--oms .panel__media, .panel--dilli .panel__media, .panel--iex .panel__media, .panel--plt .panel__media, .chapter.is-out, .band--4, .band--5, .lab__out[data-load="0"], .lab__out[data-load="1"]');
      const hot = !dark && !!e.target.closest('.contact, .band, .chapter, .lab__out, .panel__media');
      cur.classList.toggle('is-dark', dark); cur.classList.toggle('is-night', hot);
    });

    /* Magnetic buttons */
    $$('[data-magnetic]').forEach((b) => {
      b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); G.to(b, { x: (e.clientX - r.left - r.width / 2) * 0.3, y: (e.clientY - r.top - r.height / 2) * 0.4, duration: 0.4, ease: 'power3.out' }); });
      b.addEventListener('pointerleave', () => G.to(b, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.4)' }));
    });

    /* Hero: pictures trail the pointer */
    const trail = $('[data-trail]'), hero = $('.hero');
    if (trail && hero) {
      const srcs = [1, 2, 3, 4, 5, 6, 7].map((i) => `assets/trail/t${i}.jpg`);
      const pool = srcs.map((s) => { const im = new Image(); im.src = s; im.alt = ''; im.decoding = 'async'; im.style.opacity = 0; trail.appendChild(im); return im; });
      let k = 0, lx = 0, ly = 0, z = 1;
      hero.addEventListener('pointermove', (e) => {
        if (e.target.closest('a, button, .skyline, .hero__foot')) return;
        const r = hero.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        if (Math.hypot(x - lx, y - ly) < 110) return; lx = x; ly = y;
        const im = pool[k++ % pool.length], w = im.offsetWidth || 180, h = im.offsetHeight || 225;
        G.killTweensOf(im); im.style.zIndex = z++;
        G.fromTo(im, { x: x - w / 2, y: y - h / 2, scale: 0.55, opacity: 0, rotation: G.utils.random(-9, 9) },
          { scale: 1, opacity: 1, rotation: G.utils.random(-4, 4), duration: 0.5, ease: 'expo.out' });
        G.to(im, { opacity: 0, scale: 0.85, y: '+=40', duration: 0.8, ease: 'power2.in', delay: 0.7 });
      });
    }
  }
})();
