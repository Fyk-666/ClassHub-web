/* =========================================================================
 * ClassHub（成长地图）— premium glassmorphism landing page
 * Vanilla JS (ES2020) · 'use strict' · single IIFE · no frameworks/CDN
 * Loaded with `defer` at the end of <body>.
 *
 * Every element/container is guarded so a missing node never throws.
 * Animations use rAF + transform/opacity only (no layout thrash in loops).
 * Respects `prefers-reduced-motion`.
 * ========================================================================= */
'use strict';

(function () {
  /* --------------------------------------------------------------------- *
   * Helpers
   * --------------------------------------------------------------------- */
  var BRAND_COLORS = ['#34D399', '#22D3EE', '#FBBF24', '#A78BFA', '#F472B6'];

  function $(sel, root) {
    return (root || document).querySelector(sel);
  }

  function $all(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function pick(arr) {
    return arr[(Math.random() * arr.length) | 0];
  }

  /** easeOutCubic — `t` in [0,1] */
  function easeOutCubic(t) {
    var u = 1 - t;
    return 1 - u * u * u;
  }

  /** Format a numeric value with prefix / suffix / decimals. */
  function formatValue(value, prefix, suffix, decimals) {
    var v = decimals > 0 ? value.toFixed(decimals) : String(Math.round(value));
    return (prefix || '') + v + (suffix || '');
  }

  var reduceMotion = false;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    reduceMotion = true;
  }

  /* --------------------------------------------------------------------- *
   * 2. PARTICLES — canvas on #particles
   * --------------------------------------------------------------------- */
  function initParticles() {
    var canvas = $('#particles');
    if (!canvas || typeof canvas.getContext !== 'function') return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var dpr = Math.max(1, window.devicePixelRatio || 1);
    var w = 0;
    var h = 0;
    var particles = [];
    var running = false;
    var rafId = null;
    var lastTime = 0;

    function size() {
      var rect = canvas.parentElement
        ? canvas.parentElement.getBoundingClientRect()
        : { width: window.innerWidth, height: window.innerHeight };
      w = rect.width || window.innerWidth;
      h = rect.height || window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function make() {
      particles = [];
      var count = reduceMotion ? 0 : 60;
      for (var i = 0; i < count; i++) {
        particles.push({
          x: rand(0, w),
          y: rand(0, h),
          r: rand(1, 3),
          speed: rand(0.12, 0.4),
          sway: rand(0.2, 1.2),
          phase: rand(0, Math.PI * 2),
          alpha: rand(0.25, 0.8),
          color: pick(BRAND_COLORS),
          twinkle: rand(0.4, 1.6)
        });
      }
    }

    function frame(now) {
      if (!running) return;
      rafId = requestAnimationFrame(frame);
      if (!lastTime) lastTime = now;
      var dt = Math.min(50, now - lastTime) / 1000;
      lastTime = now;

      ctx.clearRect(0, 0, w, h);
      var t = now / 1000;
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.y -= p.speed * 60 * dt;
        if (p.y < -4) {
          p.y = h + 4;
          p.x = rand(0, w);
        }
        var a = p.alpha * (0.6 + 0.4 * Math.sin(t * p.twinkle + p.phase));
        ctx.globalAlpha = clamp(a, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x + Math.sin(t * p.sway + p.phase) * 6, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function start() {
      if (running || reduceMotion) return;
      running = true;
      lastTime = 0;
      rafId = requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (ctx) ctx.clearRect(0, 0, w, h);
    }

    function resize() {
      size();
      make();
    }

    size();
    make();
    start();

    var resizeTimer = null;
    var onResize = function () {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 150);
    };
    window.addEventListener('resize', onResize, { passive: true });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop();
      else start();
    });
  }

  /* --------------------------------------------------------------------- *
   * 3. CURSOR TRAIL — spans into #cursor-trail
   * --------------------------------------------------------------------- */
  function initCursorTrail() {
    var trail = $('#cursor-trail');
    if (!trail || reduceMotion) return;

    var lastFire = 0;
    var MIN_GAP = 16; // ~60fps throttle

    window.addEventListener('pointermove', function (e) {
      var now = performance.now();
      if (now - lastFire < MIN_GAP) return;
      lastFire = now;

      var dot = document.createElement('span');
      dot.className = 'dot';
      dot.style.left = (e.clientX + rand(-8, 8)) + 'px';
      dot.style.top = (e.clientY + rand(-8, 8)) + 'px';
      dot.style.background = pick(BRAND_COLORS);
      trail.appendChild(dot);

      setTimeout(function () {
        if (dot.parentNode) dot.parentNode.removeChild(dot);
      }, 600);
    }, { passive: true });
  }

  /* --------------------------------------------------------------------- *
   * 4 & 9-level interplay guard note:
   * Parallax only touches transform; handled separately below.
   * --------------------------------------------------------------------- */

  /* --------------------------------------------------------------------- *
   * 4. PARALLAX — [data-depth] layers + #phone tilt
   * --------------------------------------------------------------------- */
  function initParallax() {
    if (reduceMotion) return;
    var layers = $all('[data-depth]').filter(function (el) {
      return el.getAttribute('data-depth') !== null;
    });
    var phone = $('#phone');
    var phoneWrap = $('.hero__phone-wrap');
    var dragging = false;
    var ox = 0;
    var oy = 0;
    var rafPending = false;

    function apply() {
      rafPending = false;
      for (var i = 0; i < layers.length; i++) {
        var el = layers[i];
        var d = parseFloat(el.getAttribute('data-depth')) || 0;
        el.style.transform = 'translate3d(' + (ox * d).toFixed(2) + 'px, ' +
          (oy * d).toFixed(2) + 'px, 0)';
      }
      // Gentle base tilt, clamped
      if (phone) {
        phone.style.transform = 'perspective(900px) rotateY(' + (ox * 6).toFixed(2) +
          'deg) rotateX(' + (-oy * 6).toFixed(2) + 'deg)';
      }
      if (phoneWrap) {
        phoneWrap.style.transform = 'translate3d(' + (ox * 2.5).toFixed(2) + 'px, ' +
          (oy * 2.5).toFixed(2) + 'px, 0)';
      }
    }

    window.addEventListener('pointermove', function (e) {
      ox = clamp((e.clientX / window.innerWidth - 0.5) * 2, -1, 1);
      oy = clamp((e.clientY / window.innerHeight - 0.5) * 2, -1, 1);
      if (!rafPending) {
        rafPending = true;
        requestAnimationFrame(apply);
      }
    }, { passive: true });
  }

  /* --------------------------------------------------------------------- *
   * 5. REVEAL ON SCROLL — [data-reveal]
   * --------------------------------------------------------------------- */
  function initReveal() {
    var items = $all('[data-reveal]');
    if (!items.length) return;

    function show(el) {
      if (el.classList.contains('is-visible')) return;
      el.classList.add('is-visible');
      if (reduceMotion) { el.classList.add('is-revealed'); return; }
      // Once the reveal transition completes, drop the stagger delay so
      // hover effects stay immediate.
      var done = function () { el.classList.add('is-revealed'); };
      el.addEventListener('transitionend', function onEnd(e) {
        if (e.target === el) {
          done();
          el.removeEventListener('transitionend', onEnd);
        }
      });
      setTimeout(done, 1500); // fallback in case transitionend never fires
    }

    if (reduceMotion || !('IntersectionObserver' in window)) {
      items.forEach(show);
      return;
    }

    // Reveal anything already within the viewport immediately, so content
    // near the top (or on very tall screens) never stays hidden.
    items.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) show(el);
    });

    var revealedAny = false;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          revealedAny = true;
          show(entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });

    items.forEach(function (el) {
      if (!el.classList.contains('is-visible')) io.observe(el);
    });

    // Safety net: if the observer never fires at all, never leave content hidden.
    setTimeout(function () {
      if (!revealedAny) items.forEach(show);
    }, 3000);
  }

  /* --------------------------------------------------------------------- *
   * 6. NUMBER COUNT-UP — .count with data-count / prefix / suffix / decimals
   * --------------------------------------------------------------------- */
  function initCountUp() {
    var counts = $all('.count');
    if (!counts.length) return;

    function setFinal(el) {
      var target = parseFloat(el.getAttribute('data-count')) || 0;
      var prefix = el.getAttribute('data-prefix') || '';
      var suffix = el.getAttribute('data-suffix') || '';
      var decimals = parseInt(el.getAttribute('data-decimals'), 10) || 0;
      el.textContent = formatValue(target, prefix, suffix, decimals);
    }

    function startImmediate() {
      counts.forEach(setFinal);
    }

    if (reduceMotion || !('IntersectionObserver' in window)) {
      startImmediate();
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        io.unobserve(el);

        var target = parseFloat(el.getAttribute('data-count')) || 0;
        var prefix = el.getAttribute('data-prefix') || '';
        var suffix = el.getAttribute('data-suffix') || '';
        var decimals = parseInt(el.getAttribute('data-decimals'), 10) || 0;
        var duration = 1600;
        var start = null;

        function step(now) {
          if (start === null) start = now;
          var t = Math.min(1, (now - start) / duration);
          var value = target * easeOutCubic(t);
          el.textContent = formatValue(value, prefix, suffix, decimals);
          if (t < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      });
    }, { threshold: 0.3 });
    counts.forEach(function (el) { io.observe(el); });
  }

  /* --------------------------------------------------------------------- *
   * 7. RINGS — .ring[data-percent] -> --p; inner .ring__value (not label)
   * --------------------------------------------------------------------- */
  function initRings() {
    var rings = $all('.ring[data-percent]');
    if (!rings.length) return;

    function animateRing(el, target, duration) {
      var start = null;
      function step(now) {
        if (start === null) start = now;
        var t = Math.min(1, (now - start) / duration);
        var p = target * easeOutCubic(t);
        el.style.setProperty('--p', p.toFixed(2));
        var valueEl = $('.ring__value', el);
        // Do NOT overwrite .ring__label. Update value text only if element
        // exists and had no manual text content.
        if (valueEl && !valueEl.textContent.trim()) {
          valueEl.textContent = Math.round(p) + '%';
        }
        if (t < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }

    function setFinal(el) {
      var target = parseFloat(el.getAttribute('data-percent')) || 0;
      el.style.setProperty('--p', target.toFixed(2));
      var valueEl = $('.ring__value', el);
      if (valueEl && !valueEl.textContent.trim()) {
        valueEl.textContent = Math.round(target) + '%';
      }
    }

    if (reduceMotion) {
      rings.forEach(setFinal);
      return;
    }

    if (!('IntersectionObserver' in window)) {
      rings.forEach(setFinal);
      return;
    }

    // Battery ring (#battery-ring) always animates when visible.
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        io.unobserve(el);
        var target = parseFloat(el.getAttribute('data-percent')) || 0;
        animateRing(el, target, 1400);
      });
    }, { threshold: 0.3 });
    rings.forEach(function (el) { io.observe(el); });
  }

  /* --------------------------------------------------------------------- *
   * 9. COIN FLY — gamification coins in #coin-fly
   * --------------------------------------------------------------------- */
  var COIN_TEXTS = ['+20 计划完成', '+1 每分钟', '+30 当日清空', '+50 断电充电'];

  function initCoinFly() {
    var container = $('#coin-fly');
    if (!container) return;

    // Level fill specifics
    var levelFill = $('#level-fill');
    var levelMeta = $('.level__meta');
    var level = 7; // start label Lv.7? Task says next level Lv.8 at cap.
    var fill = 86; // start at 86%
    var FLY_INTERVAL = reduceMotion ? 0 : 2600; // ms — 0 disables loop

    function updateLevelUI() {
      if (levelFill) levelFill.style.width = fill + '%';
      if (levelMeta) {
        var needed = (level + 1) * 180;
        var current = level * 180 + Math.round((fill / 100) * 180);
        levelMeta.textContent = 'Lv.' + level + ' · ' + current + '/' + needed + ' · 180金币/级';
      }
    }

    function setFill() {
      fill += 6;
      if (fill >= 100) {
        fill = 12;
        level += 1;
      }
      if (reduceMotion) {
        // Reduced motion: still advance state, just snap to final fill.
        updateLevelUI();
      }
    }

    function spawnCoin(text) {
      var coin = document.createElement('div');
      coin.className = 'coin';
      coin.textContent = text;
      coin.style.left = rand(8, 80) + '%';
      container.appendChild(coin);

      setTimeout(function () {
        if (coin.parentNode) coin.parentNode.removeChild(coin);
      }, 1600);

      // Level progression each coin
      if (!reduceMotion) setFill();
      updateLevelUI();
    }

    var cycle = 0;
    function autoCoin() {
      if (!container || container.childNodes.length > 8) return; // avoid flood
      spawnCoin(COIN_TEXTS[cycle % COIN_TEXTS.length]);
      cycle += 1;
      autoTimer = setTimeout(autoCoin, FLY_INTERVAL);
    }

    var autoTimer = null;
    if (FLY_INTERVAL > 0) {
      autoTimer = setTimeout(autoCoin, FLY_INTERVAL);
    } else {
      // Reduced motion: guarantee fill state reflects a single coin step.
      setFill();
      updateLevelUI();
    }

    updateLevelUI();

    // expose helper for the forest slider
    window.__classhubSpawnCoin = spawnCoin;
  }

  /* --------------------------------------------------------------------- *
   * 8. FOREST — #forest-slider -> species + stage + #forest-grid rebuild
   *        stage mapping per species:
   *          slider 0 (oak)   -> sapling (stage 2)
   *          slider 1 (pine)  -> sprout  (stage 1)
   *          slider 2 (sakura)-> tree    (stage 3)
   *          (stage index = col in ['seed','sprout','sapling','tree'])
   * --------------------------------------------------------------------- */
  function initForest() {
    var slider = $('#forest-slider');
    var stageRoot = $('#forest__tree');
    if (!slider) return;

    var SPECIES_STAGE = { 0: 2, 1: 1, 2: 3 }; // sliderIndex -> stage index
    var STAGES = ['seed', 'sprout', 'sapling', 'tree'];
    var grid = $('#forest-grid');

    function stageClass(idx) {
      return 'stage--' + (STAGES[idx] || 'seed');
    }

    function setStage(index) {
      if (!stageRoot) return;
      // Remove old stage classes, add new one
      STAGES.forEach(function (s) {
        stageRoot.classList.remove('stage--' + s);
      });
      var idx = SPECIES_STAGE.hasOwnProperty(index) ? SPECIES_STAGE[index] : 2;
      stageRoot.classList.add(stageClass(idx));
    }

    function buildGrid() {
      if (!grid) return;
      var fragment = document.createDocumentFragment();
      var CELLS = 300;
      var weights = ['seed', 'sprout', 'tree']; // 40/35/25 -> favour seed/sprout
      var weightArr = [40, 35, 25];
      var totalWeight = weightArr.reduce(function (a, b) { return a + b; }, 0);

      // ~10 cells chosen to bloom (make them trees)
      var bloomSet = {};
      var bloomCount = reduceMotion ? 0 : 10;
      while (Object.keys(bloomSet).length < bloomCount) {
        bloomSet[(Math.random() * CELLS) | 0] = true;
      }

      for (var i = 0; i < CELLS; i++) {
        var cell = document.createElement('div');
        // weighted random stage
        var r = Math.random() * totalWeight;
        var st = 'seed';
        var acc = 0;
        for (var a = 0; a < weights.length; a++) {
          acc += weightArr[a];
          if (r < acc) { st = weights[a]; break; }
        }
        cell.className = 'forest-cell stage--' + st;

        // ~8% wilt
        if (Math.random() < 0.08) cell.classList.add('is-wilt');

        // bloom override -> grown tree + is-bloom
        if (bloomSet[i]) {
          cell.classList.remove('stage--seed', 'stage--sprout', 'stage--tree');
          cell.classList.add('stage--tree', 'is-bloom');
        }

        // staggered transition-delay
        cell.style.setProperty('--d', ((i % 15) * 30) + 'ms');
        fragment.appendChild(cell);
      }

      grid.innerHTML = '';
      grid.appendChild(fragment);
    }

    function onInput() {
      var index = parseInt(slider.value, 10) || 0;
      setStage(index);
      buildGrid();
      // trigger a coin fly once per change
      if (typeof window.__classhubSpawnCoin === 'function') {
        window.__classhubSpawnCoin(pick(COIN_TEXTS));
      } else if (typeof spawnCoinFallback === 'function') {
        spawnCoinFallback(pick(COIN_TEXTS));
      }
    }

    // Fallback coin spawn if #coin-fly missing — keep forest self-contained.
    window.spawnCoinFallback = function (text) {
      var container = $('#coin-fly');
      if (!container) return;
      var coin = document.createElement('div');
      coin.className = 'coin';
      coin.textContent = text;
      coin.style.left = rand(8, 80) + '%';
      container.appendChild(coin);
      setTimeout(function () {
        if (coin.parentNode) coin.parentNode.removeChild(coin);
      }, 1600);
    };

    // initial build
    setStage(parseInt(slider.value, 10) || 0);
    buildGrid();

    slider.addEventListener('input', onInput);
  }

  /* --------------------------------------------------------------------- *
   * 10. BATTERY CALENDAR — #calendar weekday header + ~30 cells
   * --------------------------------------------------------------------- */
  function initCalendar() {
    var calendar = $('#calendar');
    if (!calendar) return;

    // clear any placeholder content
    calendar.innerHTML = '';

    // weekday header 一二三四五六日
    var weekdays = ['一', '二', '三', '四', '五', '六', '日'];
    var header = document.createElement('div');
    header.className = 'cal-head';
    weekdays.forEach(function (d) {
      var span = document.createElement('span');
      span.className = 'cal-weekday';
      span.textContent = d;
      header.appendChild(span);
    });
    calendar.appendChild(header);

    // ~30 cells
    var CELLS = 30;
    var outStart = (Math.random() * (CELLS - 7)) | 0; // a contiguous capped week
    var fragment = document.createDocumentFragment();

    for (var i = 0; i < CELLS; i++) {
      var cell = document.createElement('div');
      cell.className = 'cal-cell';

      var r = Math.random();
      if (r < 0.33) cell.classList.add('cal--low');
      else if (r < 0.66) cell.classList.add('cal--mid');
      else cell.classList.add('cal--high');

      if (i >= outStart && i < outStart + 7) {
        cell.classList.add('cal--out');
        cell.textContent = ''; // down / 断电
      } else {
        cell.textContent = String((i % 31) + 1);
      }

      // stagger for reveal (CSS transition-delay on .is-visible)
      cell.style.setProperty('--d', ((i % 12) * 40) + 'ms');
      fragment.appendChild(cell);
    }
    var cellsWrap = document.createElement('div');
    cellsWrap.className = 'calendar__cells';
    cellsWrap.appendChild(fragment);
    calendar.appendChild(cellsWrap);

    // Reveal on enter viewport
    var cells = $all('.cal-cell', calendar);
    if (reduceMotion) {
      cells.forEach(function (c) { c.classList.add('is-visible'); });
      return;
    }
    if (!('IntersectionObserver' in window)) {
      cells.forEach(function (c) { c.classList.add('is-visible'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    cells.forEach(function (c) { io.observe(c); });
  }

  /* --------------------------------------------------------------------- *
   * 11. REPORTS — bar__fill / app__fill widths + #trend SVG draw
   * --------------------------------------------------------------------- */
  function initReports() {
    // .reports__bars .bar__fill -> width from data-value
    animateWidths('.reports__bars .bar__fill', 0.3);

    // .app-list .app__fill -> width from data-value
    animateWidths('.app-list .app__fill', 0.3);

    // #trend SVG polyline/path
    var svg = $('#trend');
    if (svg) {
      drawTrend(svg);
    }
  }

  function animateWidths(selector, threshold) {
    var fills = $all(selector).filter(function (el) {
      return el.getAttribute('data-value') !== null;
    });
    if (!fills.length) return;

    function toFinish(el) {
      var target = parseFloat(el.getAttribute('data-value')) || 0;
      el.style.width = clamp(target, 0, 100) + '%';
    }

    if (reduceMotion) {
      fills.forEach(toFinish);
      return;
    }

    if (!('IntersectionObserver' in window)) {
      fills.forEach(toFinish);
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        io.unobserve(el);
        var target = clamp(parseFloat(el.getAttribute('data-value')) || 0, 0, 100);
        var duration = 1200;
        var start = null;
        function step(now) {
          if (start === null) start = now;
          var t = Math.min(1, (now - start) / duration);
          el.style.width = (target * easeOutCubic(t)).toFixed(2) + '%';
          if (t < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      });
    }, { threshold: threshold || 0.3 });
    fills.forEach(function (el) { io.observe(el); });
  }

  function drawTrend(svg) {
    // If the SVG already has a polyline/path element (authored), just animate it.
    // Otherwise build coordinates and create a polyline.
    var existing = $('polyline', svg) || $('path', svg);
    var poly;
    if (existing) {
      poly = existing;
    } else {
      var ns = 'http://www.w3.org/2000/svg';
      poly = document.createElementNS(ns, 'polyline');
      // 7 points rising with minior dips, ending high
      var pts = [];
      var baseY = 80;
      for (var i = 0; i < 7; i++) {
        var x = (i / 6) * 100;
        // rise overall with small dips at i=2 and i=5
        var rise = (i / 6) * 55;
        var dip = (i === 2 || i === 5) ? -8 : 0;
        var y = baseY - rise + dip;
        pts.push(x.toFixed(1) + ',' + y.toFixed(1));
      }
      poly.setAttribute('points', pts.join(' '));
      poly.setAttribute('fill', 'none');
      poly.setAttribute('stroke', pick(BRAND_COLORS));
      poly.setAttribute('stroke-width', '3');
      poly.setAttribute('stroke-linecap', 'round');
      poly.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(poly);
    }

    poly.setAttribute('pathLength', '1');
    poly.style.strokeDasharray = '1';

    function run() {
      // animate stroke-dashoffset 1 -> 0
      var start = null;
      var duration = 1400;
      function step(now) {
        if (start === null) start = now;
        var t = Math.min(1, (now - start) / duration);
        var eased = easeOutCubic(t);
        poly.style.strokeDashoffset = (1 - eased).toFixed(4);
        if (t < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }

    if (reduceMotion) { poly.style.strokeDashoffset = '0'; }
    else if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            io.unobserve(entry.target);
            run();
          }
        });
      }, { threshold: 0.3 });
      io.observe(svg);
    } else {
      poly.style.strokeDashoffset = '0';
    }
  }

  /* --------------------------------------------------------------------- *
   * 12. VOICE — #mic toggle, #voice-text typewriter, .waveform bars, .parse
   * --------------------------------------------------------------------- */
  function initVoice() {
    var mic = $('#mic');
    if (!mic) return;

    var waveform = $('.waveform');
    var voiceText = $('#voice-text');
    var parses = $all('.voice__parses .parse');
    var voiceMeta = $('.voice__meta');
    var text = '明天早上八点创建读二十页书的计划，每天重复';
    var typing = false;
    var caretEl = null;

    // build wave bars once
    var bars = [];
    if (waveform) {
      for (var b = 0; b < 28; b++) {
        var bar = document.createElement('span');
        bar.className = 'wave-bar';
        waveform.appendChild(bar);
        bars.push(bar);
      }
    }

    var waveTimer = null;
    var typeTimer = null;
    var parseTimer = null;
    var listening = false;

    function animateWave() {
      if (!listening) return;
      waveTimer = setTimeout(animateWave, 80);
      for (var i = 0; i < bars.length; i++) {
        bars[i].style.transform = 'scaleY(' + (0.2 + Math.random() * 1.0).toFixed(2) + ')';
      }
    }

    function runTypewriter() {
      typing = true;
      voiceText.textContent = '';
      var caret = document.createElement('span');
      caret.className = 'caret';
      caretEl = caret;
      if (voiceText) voiceText.appendChild(caret);

      var idx = 0;
      function type() {
        if (!listening) return;
        if (idx <= text.length) {
          // insert text before caret
          if (caretEl) caretEl.remove();
          voiceText.textContent = text.slice(0, idx);
          if (caretEl) voiceText.appendChild(caretEl);
        }
        if (idx >= text.length) {
          typing = false;
          revealParses();
          return;
        }
        idx += 1;
        typeTimer = setTimeout(type, 90);
      }
      type();
    }

    function revealParses() {
      var delay = 0;
      parses.forEach(function (p) {
        parseTimer = setTimeout(function () {
          if (listening) p.classList.add('is-visible');
        }, delay);
        delay += 260;
      });
      parseTimer = setTimeout(function () {
        if (voiceMeta) voiceMeta.classList.add('is-visible');
      }, delay + 320);
    }

    function stop() {
      listening = false;
      if (waveTimer) clearTimeout(waveTimer);
      if (typeTimer) clearTimeout(typeTimer);
      if (parseTimer) clearTimeout(parseTimer);
      waveTimer = typeTimer = parseTimer = null;
      typing = false;
      mic.classList.remove('is-listening');
      // reset visual
      bars.forEach(function (b) { b.style.transform = 'scaleY(0.2)'; });
      if (voiceText) voiceText.textContent = '';
    }

    mic.addEventListener('click', function () {
      if (listening) { stop(); return; }
      listening = true;
      mic.classList.add('is-listening');
      animateWave();
      runTypewriter();
    });
  }

  /* --------------------------------------------------------------------- *
   * 13. SYNC — #sync-diagram .sync__lane .dot flow
   * --------------------------------------------------------------------- */
  function initSync() {
    var diagram = $('#sync-diagram');
    if (!diagram) return;
    var lane = $('.sync__lane', diagram);
    if (!lane || reduceMotion) return;

    // CSS animates .dot via .is-flowing; spawn a few once.
    diagram.classList.add('is-flowing');
    for (var i = 0; i < 3; i++) {
      var dot = document.createElement('span');
      dot.className = 'dot';
      lane.appendChild(dot);
    }
  }

  /* --------------------------------------------------------------------- *
   * 14. NAV SCROLL — toggle .is-scrolled on #navbar
   * --------------------------------------------------------------------- */
  function initNavScroll() {
    var nav = $('#navbar');
    if (!nav) return;
    var ticking = false;
    function update() {
      ticking = false;
      if (window.scrollY > 24) nav.classList.add('is-scrolled');
      else nav.classList.remove('is-scrolled');
    }
    window.addEventListener('scroll', function () {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });
    update();
  }

  /* --------------------------------------------------------------------- *
   * 15. BUTTON RIPPLE — delegate on .btn
   * --------------------------------------------------------------------- */
  function initRipple() {
    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.btn') : null;
      if (!btn) return;
      var rect = btn.getBoundingClientRect();
      var span = document.createElement('span');
      span.className = 'ripple';
      var size = Math.max(rect.width, rect.height);
      span.style.width = span.style.height = size + 'px';
      span.style.left = (e.clientX - rect.left - size / 2) + 'px';
      span.style.top = (e.clientY - rect.top - size / 2) + 'px';
      btn.appendChild(span);
      setTimeout(function () {
        if (span.parentNode) span.parentNode.removeChild(span);
      }, 600);
    });
  }

  /* --------------------------------------------------------------------- *
   * 16. PHONE BOTTOM NAV — highlight switching inside preview
   * --------------------------------------------------------------------- */
  function initPhoneNav() {
    var items = $all('.app-ui__nav-item');
    if (!items.length) return;

    items.forEach(function (el) {
      el.addEventListener('click', function () {
        items.forEach(function (i) { i.classList.remove('app-ui__nav-item--active'); });
        el.classList.add('app-ui__nav-item--active');
      });
    });
  }

  /* --------------------------------------------------------------------- *
   * 1. BOOT — DOMContentLoaded
   * --------------------------------------------------------------------- */
  function boot() {
    if (document.body.classList) document.body.classList.remove('no-js');

    // Reduced motion: still wire functional state (final values), skip loops.
    initParticles();
    initCursorTrail();
    initParallax();
    initReveal();
    initCountUp();
    initRings();
    initCoinFly();
    initForest();
    initCalendar();
    initReports();
    initVoice();
    initSync();
    initNavScroll();
    initRipple();
    initPhoneNav();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
