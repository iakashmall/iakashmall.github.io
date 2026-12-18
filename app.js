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

  /* The poster's metric guides sit on the face's real cap height, x-height and baseline */
  const poster = $('[data-poster]');
  const placeGuides = () => {
    const h1 = $('.poster__name', poster), fs = parseFloat(getComputedStyle(h1).fontSize);
    const probe = document.createElement('span'); probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    h1.appendChild(probe); const base = probe.offsetTop; probe.remove();
    const c = document.createElement('canvas').getContext('2d'); c.font = `400 ${fs}px "Bodoni Moda"`;
    const cap = c.measureText('H').actualBoundingBoxAscent, xh = c.measureText('x').actualBoundingBoxAscent;
    const top = h1.offsetTop;
    $('.guide--asc', poster).style.top = top + base - cap + 'px';
    $('.guide--x', poster).style.top = top + base - xh + 'px';
    $('.guide--base', poster).style.top = top + base + 'px';
  };
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  fontsReady.then(placeGuides); addEventListener('resize', placeGuides);

  /* Architecture: alarms flowing */
  const flow = $('.flow');
  if (flow) {
    const NS = 'http://www.w3.org/2000/svg', dots = $('[data-dots]', flow);
    $$('.flow__edges path', flow).forEach((p, i) => {
      for (let k = 0; k < 2; k++) {
        const c = document.createElementNS(NS, 'circle'); c.setAttribute('r', '3');
        const m = document.createElementNS(NS, 'animateMotion'), dur = 1.5 + (i % 3) * 0.3;
        m.setAttribute('dur', dur + 's'); m.setAttribute('begin', (k * dur / 2 + i * 0.25).toFixed(2) + 's');
        m.setAttribute('repeatCount', 'indefinite'); m.setAttribute('path', p.getAttribute('d'));
        c.appendChild(m); dots.appendChild(c);
      }
    });
    if (reduce) dots.remove();
    else new IntersectionObserver(([e]) => (e.isIntersecting ? flow.unpauseAnimations() : flow.pauseAnimations())).observe(flow);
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
      big.textContent = b.textContent; cap.textContent = b.dataset.g;
      if (motion) G.fromTo(big, { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.6, ease: 'expo.out' });
    };
    cells.forEach((b) => { b.addEventListener('mouseenter', () => show(b)); b.addEventListener('focus', () => show(b)); b.addEventListener('click', () => show(b)); });
    cells[0].setAttribute('aria-pressed', 'true');
  }

  /* Forecast lab: the DILLI·GRID model in the browser */
  const lab = $('[data-lab]');
  if (lab) {
    const out = $('[data-mw]', lab), daySvg = $('[data-day]', lab), F = lab.elements;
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
      const mw = predict(feats(month, dow, hour, temp, hum, hol));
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
      }
    };
  }

  if (!motion) { paintChapter(1); return; }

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
  const links = $$('.nav__links a');
  ['work', 'model', 'path', 'contact'].forEach((id, i) => {
    const s = document.getElementById(id); if (!s) return;
    ST.create({ trigger: s, start: 'top 50%', end: 'bottom 50%', onToggle: (self) => { if (self.isActive) { links.forEach((l) => l.removeAttribute('aria-current')); links[i].setAttribute('aria-current', 'true'); } else links[i].removeAttribute('aria-current'); } });
  });

  fontsReady.then(() => {
    placeGuides();

    /* Hero: the specimen sets itself */
    const name = new Split('.poster__name', { type: 'chars', charsClass: 'split-char', mask: 'chars' });
    const stmt = new Split('.hero__statement', { type: 'lines', linesClass: 'split-line', mask: 'lines' });
    const tl = G.timeline({ defaults: { ease: 'expo.out' } });
    tl.from('.guide', { scaleX: 0, duration: 1.6, stagger: 0.14, ease: 'expo.inOut' })
      .from('.guide em', { opacity: 0, y: 6, duration: 0.6, stagger: 0.1 }, '-=0.6')
      .from(name.chars, { yPercent: 115, duration: 1.4, stagger: 0.045 }, 0.35)
      .from(stmt.lines, { yPercent: 110, duration: 1.2, stagger: 0.1 }, 0.9)
      .from('.hero__side', { y: 30, opacity: 0, duration: 1.2 }, 1.1);
    G.to('.poster', { yPercent: -18, scale: 0.94, transformOrigin: 'left bottom', ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    G.to('.guide', { scaleX: 0.6, opacity: 0.4, ease: 'none', stagger: 0.05, scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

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

    /* Waterfall: each line slides in at its size as it falls into view */
    $$('.fall li').forEach((li) => {
      G.fromTo($('.fall__line span', li), { xPercent: -24, opacity: 0 }, { xPercent: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: li, start: 'top 95%', end: 'top 60%', scrub: 0.6 } });
      G.from([$('.fall__size', li), $('.fall__note', li)], { opacity: 0, y: 10, duration: 0.8, ease: 'expo.out', scrollTrigger: { trigger: li, start: 'top 80%' } });
    });

    const mm = G.matchMedia();
    mm.add('(min-width: 60.01rem)', () => {
      /* Blackout: pinned while the actual line runs */
      if (chapter) {
        chapter.classList.add('is-scrubbing'); paintChapter(0);
        ST.create({ trigger: '[data-chapter-pin]', start: 'top top', end: '+=260%', pin: true, scrub: true,
          onUpdate: (self) => paintChapter(Math.min(1, Math.max(0, (self.progress - 0.05) / 0.85))) });
      }
      /* Work: the track slides sideways while pinned */
      const track = $('[data-work-track]'), count = $('[data-work-n]'), panels = $$('.panel', track);
      const dist = () => track.scrollWidth - innerWidth;
      let ragDone = false;
      const tween = G.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '[data-work-pin]', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 1, invalidateOnRefresh: true,
        onUpdate: (self) => {
          const i = Math.min(panels.length - 1, Math.round(self.progress * (panels.length - 1)));
          count.textContent = String(i + 1).padStart(2, '0');
          if (!ragDone && self.progress > 0.12) { ragDone = true; playRag(); }
        } } });
      panels.forEach((p) => {
        const media = $('.panel__media > *', p);
        if (media) G.fromTo(media, { xPercent: 12 }, { xPercent: -6, ease: 'none', scrollTrigger: { trigger: p, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
        G.from($('.panel__title', p), { yPercent: 30, opacity: 0, ease: 'none', scrollTrigger: { trigger: p, containerAnimation: tween, start: 'left 90%', end: 'left 50%', scrub: true } });
      });
      return () => { chapter && chapter.classList.remove('is-scrubbing'); paintChapter(1); };
    });
    mm.add('(max-width: 60rem)', () => { paintChapter(1); });

    /* The plate: printed from the bottom edge, then settles */
    G.fromTo('.plate__frame', { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 1.6, ease: 'expo.inOut', scrollTrigger: { trigger: '.plate', start: 'top 80%' } });
    G.fromTo('.plate__frame img', { scale: 1.25 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.plate', start: 'top bottom', end: 'bottom top', scrub: true } });

    /* Character set cells fall into place */
    G.from('.glyphs__grid button', { opacity: 0, y: 14, duration: 0.6, ease: 'expo.out', stagger: { each: 0.025, from: 'start' }, scrollTrigger: { trigger: '.glyphs__grid', start: 'top 80%' } });

    /* Lab panel */
    G.from('.lab__panel', { y: 60, opacity: 0, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: '.lab__panel', start: 'top 85%' } });

    /* Contact: the email rises after the head */
    G.from('.contact__mail', { y: 40, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.contact__mail', start: 'top 92%' } });

    ST.refresh();
  });
})();
