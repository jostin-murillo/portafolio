/* Murillo's Design — v2 */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---------- Año ---------- */
  var y = $('#year'); if (y) y.textContent = new Date().getFullYear();

  /* ---------- Enlaces vacíos (#) no saltan ---------- */
  $$('a[href="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); });
  });

  /* ---------- Header + nav ---------- */
  var header = $('#site-header');
  var toggle = $('#nav-toggle');
  var nav = $('#main-nav');
  function onScroll() { header.classList.toggle('scrolled', window.scrollY > 20); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  function closeNav() { nav.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); }
  toggle.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  $$('a', nav).forEach(function (a) { a.addEventListener('click', closeNav); });

  var navLinks = $$('[data-nav]');
  var targets = navLinks.map(function (a) { return $(a.getAttribute('href')); });
  if ('IntersectionObserver' in window) {
    var navIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          var i = targets.indexOf(en.target);
          navLinks.forEach(function (l, j) { l.classList.toggle('active', j === i && !l.classList.contains('nav-cta')); });
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    targets.forEach(function (t) { if (t) navIO.observe(t); });
  }

  /* ---------- Reveal ---------- */
  var reveals = $$('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- Lightbox ---------- */
  var lb = $('#lightbox'), lbImg = $('#lb-img'), lbCount = $('#lb-count');
  var lbList = [], lbIdx = 0, lastFocus = null;

  function lbShow() {
    var item = lbList[lbIdx];
    lbImg.src = item.src; lbImg.alt = item.alt || '';
    lbCount.textContent = (lbIdx + 1) + ' / ' + lbList.length;
  }
  function lbOpen(list, idx) {
    lbList = list; lbIdx = idx; lastFocus = document.activeElement;
    lb.classList.toggle('single', list.length < 2);
    lbShow();
    lb.classList.add('open'); lb.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    $('#lb-close').focus();
  }
  function lbClose() {
    lb.classList.remove('open'); lb.setAttribute('aria-hidden', 'true');
    lbImg.src = ''; document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function lbStep(d) { lbIdx = (lbIdx + d + lbList.length) % lbList.length; lbShow(); }
  $('#lb-close').addEventListener('click', lbClose);
  $('#lb-prev').addEventListener('click', function () { lbStep(-1); });
  $('#lb-next').addEventListener('click', function () { lbStep(1); });
  lb.addEventListener('click', function (e) { if (e.target === lb) lbClose(); });
  document.addEventListener('keydown', function (e) {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') lbClose();
    else if (e.key === 'ArrowLeft' && lbList.length > 1) lbStep(-1);
    else if (e.key === 'ArrowRight' && lbList.length > 1) lbStep(1);
  });
  var tx = null;
  lb.addEventListener('touchstart', function (e) { tx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', function (e) {
    if (tx === null || lbList.length < 2) return;
    var dx = e.changedTouches[0].clientX - tx;
    if (Math.abs(dx) > 50) lbStep(dx < 0 ? 1 : -1);
    tx = null;
  });

  /* ---------- Detección automática de archivos ---------- */
  // Busca 1.ext, 2.ext, 3.ext … hasta que falte uno. Sin límite práctico (MAX).
  var EXTS = ['png', 'jpg', 'jpeg', 'webp', 'PNG', 'JPG', 'JPEG'];
  var MAX = 60, BATCH = 10;
  var canFetch = typeof fetch === 'function' && location.protocol !== 'file:';

  function exists(url) {
    if (canFetch) {
      return fetch(url, { method: 'HEAD' }).then(function (r) { return r.ok; }, function () { return false; });
    }
    return new Promise(function (res) {
      var i = new Image(); i.onload = function () { res(true); }; i.onerror = function () { res(false); }; i.src = url;
    });
  }
  // Devuelve la primera URL que exista para esa base (probando extensiones).
  function findOne(base, exts) {
    return exts.reduce(function (p, ext) {
      return p.then(function (found) {
        if (found) return found;
        return exists(base + '.' + ext).then(function (ok) { return ok ? base + '.' + ext : null; });
      });
    }, Promise.resolve(null));
  }
  function findSeries(folder, exts) {
    var out = [];
    function step(start) {
      var jobs = [];
      for (var i = start; i < start + BATCH && i <= MAX; i++) jobs.push(findOne(folder + '/' + i, exts));
      return Promise.all(jobs).then(function (res) {
        for (var k = 0; k < res.length; k++) {
          if (!res[k]) return out;
          out.push(res[k]);
        }
        return start + BATCH <= MAX ? step(start + BATCH) : out;
      });
    }
    return step(1);
  }
  function makeImg(src, alt) {
    var img = document.createElement('img');
    img.src = src; img.alt = alt; img.loading = 'lazy'; img.decoding = 'async';
    return img;
  }

  /* ---------- Carruseles (cualquier cantidad de slides) ---------- */
  $$('.carousel').forEach(function (c) {
    var alt = c.getAttribute('data-alt') || 'Carrusel';
    findSeries(c.getAttribute('data-folder'), EXTS).then(function (srcs) {
      if (!srcs.length) { c.hidden = true; return; }
      var track = document.createElement('div'); track.className = 'car-track';
      var list = srcs.map(function (s, i) { return { src: s, alt: alt + ', slide ' + (i + 1) }; });

      list.forEach(function (it, i) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'car-slide'; b.setAttribute('aria-label', 'Ampliar slide ' + (i + 1));
        b.appendChild(makeImg(it.src, it.alt));
        b.addEventListener('click', function () { lbOpen(list, i); });
        track.appendChild(b);
      });
      c.appendChild(track);

      if (list.length > 1) {
        var prev = document.createElement('button'), next = document.createElement('button');
        prev.type = next.type = 'button';
        prev.className = 'car-btn car-prev'; next.className = 'car-btn car-next';
        prev.setAttribute('aria-label', 'Anterior'); next.setAttribute('aria-label', 'Siguiente');
        prev.textContent = '‹'; next.textContent = '›';
        var dots = document.createElement('div'); dots.className = 'car-dots';
        var count = document.createElement('span'); count.className = 'car-count';
        list.forEach(function () { dots.appendChild(document.createElement('i')); });
        c.appendChild(prev); c.appendChild(next); c.appendChild(dots); c.appendChild(count);

        var cur = 0;
        var paint = function () {
          $$('i', dots).forEach(function (d, i) { d.classList.toggle('on', i === cur); });
          count.textContent = (cur + 1) + '/' + list.length;
        };
        var go = function (i) {
          cur = Math.max(0, Math.min(list.length - 1, i));
          track.scrollTo({ left: cur * track.clientWidth, behavior: reduceMotion ? 'auto' : 'smooth' });
        };
        prev.addEventListener('click', function () { go(cur - 1); });
        next.addEventListener('click', function () { go(cur + 1); });
        var t;
        track.addEventListener('scroll', function () {
          clearTimeout(t);
          t = setTimeout(function () { cur = Math.round(track.scrollLeft / track.clientWidth); paint(); }, 60);
        }, { passive: true });
        paint();
      }
    });
  });

  /* ---------- Fotos sueltas con lightbox (Nativa: duo) ---------- */
  var duoList = [];
  $$('[data-lightbox]').forEach(function (b) {
    var img = $('img', b);
    var scope = $$('[data-lightbox]', b.closest('.duo') || document);
    b.addEventListener('click', function () {
      var list = scope.map(function (x) { var im = $('img', x); return { src: im.currentSrc || im.src, alt: im.alt }; });
      lbOpen(list, scope.indexOf(b));
    });
    img.addEventListener('error', function () { b.classList.add('empty'); });
  });

  /* ---------- Grid uniforme de fotos (Nativa: 3 columnas verticales) ---------- */
  $$('.photo-grid').forEach(function (g) {
    var alt = g.getAttribute('data-alt') || 'Foto';
    findSeries(g.getAttribute('data-folder'), EXTS).then(function (srcs) {
      var list = srcs.map(function (s, i) { return { src: s, alt: alt + ' ' + (i + 1) }; });
      list.forEach(function (it, i) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'photo-item tall'; b.setAttribute('aria-label', 'Ampliar foto ' + (i + 1));
        b.appendChild(makeImg(it.src, it.alt));
        b.addEventListener('click', function () { lbOpen(list, i); });
        g.appendChild(b);
      });
    });
  });

  /* ---------- Mosaico de fotos (Henry's): 4:3 horizontal + algunas 3:4 verticales ---------- */
  $$('.photo-mosaic').forEach(function (m) {
    var alt = m.getAttribute('data-alt') || 'Foto';
    var target = parseFloat(m.getAttribute('data-target')) || 3.4;
    var VR = 3 / 4, HR = 4 / 3;
    findSeries(m.getAttribute('data-folder'), EXTS).then(function (srcs) {
      var n = srcs.length; if (!n) return;
      var vert = {};
      (m.getAttribute('data-vertical') || '').split(',').forEach(function (s) {
        var k = parseInt(s, 10); if (!k) return; if (k < 0) k = n + 1 + k; vert[k] = true;
      });
      var items = srcs.map(function (s, i) {
        return { src: s, alt: alt + ' ' + (i + 1), r: vert[i + 1] ? VR : HR, i: i };
      });
      var list = items.map(function (x) { return { src: x.src, alt: x.alt }; });

      // Empaquetado en filas de misma altura (suma de proporciones ≈ target)
      var rows = [], cur = [], sum = 0;
      items.forEach(function (it) {
        cur.push(it); sum += it.r;
        if (sum >= target) { rows.push(cur); cur = []; sum = 0; }
      });
      if (cur.length) {
        if (rows.length && sum < target * 0.6) rows[rows.length - 1] = rows[rows.length - 1].concat(cur);
        else rows.push(cur);
      }
      rows.forEach(function (row) {
        var tot = row.reduce(function (a, x) { return a + x.r; }, 0);
        var el = document.createElement('div'); el.className = 'mosaic-row';
        if (tot < target * 0.8) el.style.maxWidth = Math.round(tot / target * 100) + '%';
        row.forEach(function (it) {
          var b = document.createElement('button');
          b.type = 'button'; b.className = 'photo-item mosaic-item'; b.setAttribute('aria-label', 'Ampliar foto ' + (it.i + 1));
          b.style.flexGrow = it.r; b.style.aspectRatio = it.r > 1 ? '4 / 3' : '3 / 4';
          b.appendChild(makeImg(it.src, it.alt));
          b.addEventListener('click', function () { lbOpen(list, it.i); });
          el.appendChild(b);
        });
        m.appendChild(el);
      });
    });
  });

  /* ---------- Videos de YouTube (miniatura de YouTube; el iframe se carga solo al dar play) ---------- */
  var ytCards = [];
  function ytReset(o) {
    var f = $('iframe', o.card); if (f) f.remove();
    var c = $('.yt-ctrl', o.card); if (c) c.remove();
    o.card.classList.remove('playing', 'yt-paused');
  }
  function ytCmd(f, func) {
    if (f && f.contentWindow) f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: func, args: [] }), '*');
  }
  // Estado del reproductor (1 = reproduciendo, 2 = pausa, 0 = terminó)
  window.addEventListener('message', function (e) {
    if (e.origin.indexOf('youtube.com') === -1) return;
    var data; try { data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (err) { return; }
    if (!data) return;
    var st = data.event === 'onStateChange' ? data.info : (data.info && data.info.playerState);
    if (st === undefined || st === null) return;
    ytCards.forEach(function (o) {
      var f = $('iframe', o.card);
      if (!f || f.contentWindow !== e.source) return;
      if (st === 0) ytReset(o);                       // al terminar vuelve la miniatura
      else if (st === 2) o.card.classList.add('yt-paused');
      else if (st === 1) o.card.classList.remove('yt-paused');
    });
  });
  var ytIO = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) ytCards.forEach(function (o) { if (o.card === en.target) ytReset(o); });
    });
  }, { threshold: 0.1 }) : null;

  $$('.video-grid').forEach(function (g) {
    var alt = g.getAttribute('data-alt') || 'Video';
    $$('.video-card[data-yt]', g).forEach(function (card, i) {
      var id = card.getAttribute('data-yt');
      card.setAttribute('role', 'button'); card.tabIndex = 0;
      card.setAttribute('aria-label', 'Reproducir ' + alt + ' ' + (i + 1));

      // Miniatura de YouTube (si no existe la de máxima calidad, prueba las siguientes)
      var thumbs = ['maxresdefault', 'sddefault', 'hqdefault'], t = 0;
      var img = document.createElement('img');
      img.className = 'yt-thumb'; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
      var setThumb = function () { img.src = 'https://i.ytimg.com/vi/' + id + '/' + thumbs[t] + '.jpg'; };
      img.addEventListener('error', function () { if (t < thumbs.length - 1) { t++; setThumb(); } });
      img.addEventListener('load', function () {
        // YouTube devuelve una imagen de 120x90 cuando no existe la versión grande
        if (img.naturalWidth <= 120 && t < thumbs.length - 1) { t++; setThumb(); }
      });
      setThumb();
      var ov = document.createElement('div'); ov.className = 'video-play'; ov.innerHTML = '<span></span>';
      card.appendChild(img); card.appendChild(ov);

      var o = { card: card };
      var play = function () {
        if (card.classList.contains('playing')) { var cf = $('iframe', card); ytCmd(cf, card.classList.contains('yt-paused') ? 'playVideo' : 'pauseVideo'); return; }
        ytCards.forEach(function (x) { if (x !== o) ytReset(x); });
        var f = document.createElement('iframe');
        f.src = 'https://www.youtube.com/embed/' + id + '?autoplay=1&playsinline=1&rel=0&modestbranding=1&controls=0&disablekb=1&fs=0&iv_load_policy=3&enablejsapi=1' + (/^https?:$/.test(location.protocol) ? '&origin=' + encodeURIComponent(location.origin) : '');
        f.title = alt + ' ' + (i + 1);
        f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        f.allowFullscreen = true;
        f.setAttribute('frameborder', '0');
        card.appendChild(f);
        card.classList.add('playing');
        // Control propio: aparece solo al pasar el cursor (siempre visible si está en pausa)
        var ctrl = document.createElement('button');
        ctrl.type = 'button'; ctrl.className = 'yt-ctrl'; ctrl.setAttribute('aria-label', 'Pausar / reanudar');
        ctrl.innerHTML = '<span></span>';
        ctrl.addEventListener('click', function (ev) {
          ev.stopPropagation();
          ytCmd(f, card.classList.contains('yt-paused') ? 'playVideo' : 'pauseVideo');
        });
        card.appendChild(ctrl);
        f.addEventListener('load', function () {
          f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
        });
      };
      card.addEventListener('click', play);
      card.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); play(); } });
      ytCards.push(o);
      if (ytIO) ytIO.observe(card);
    });
  });

  /* ---------- Fondo vivo (partículas amarillas, reactivas al ratón) ---------- */
  var mouse = { x: -9999, y: -9999 };
  window.addEventListener('mousemove', function (e) { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  window.addEventListener('mouseleave', function () { mouse.x = mouse.y = -9999; });

  var glow = $('.cursor-glow');
  if (glow && window.matchMedia('(hover: hover)').matches) {
    window.addEventListener('mousemove', function (e) {
      glow.classList.add('on');
      glow.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)';
    }, { passive: true });
  }

  function Field(canvas) {
    var ctx = canvas.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = 0, H = 0, pts = [], visible = true, raf = null;

    function resize() {
      var r = canvas.getBoundingClientRect();
      W = r.width; H = r.height;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(110, Math.max(35, (W * H) / 14000)));
      pts = [];
      for (var i = 0; i < n; i++) {
        pts.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .25, vy: (Math.random() - .5) * .25, r: Math.random() * 1.6 + .6 });
      }
    }
    function frame() {
      raf = null;
      if (!visible) return;
      ctx.clearRect(0, 0, W, H);
      var rect = canvas.getBoundingClientRect();
      var mx = mouse.x - rect.left, my = mouse.y - rect.top;
      var i, j, p, q, dx, dy, d;
      for (i = 0; i < pts.length; i++) {
        p = pts[i];
        dx = p.x - mx; dy = p.y - my; d = Math.sqrt(dx * dx + dy * dy);
        if (d < 160 && d > 0) { var f = (160 - d) / 160; p.vx += (dx / d) * f * .12; p.vy += (dy / d) * f * .12; }
        p.vx *= .985; p.vy *= .985;
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0) p.x = W; else if (p.x > W) p.x = 0;
        if (p.y < 0) p.y = H; else if (p.y > H) p.y = 0;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832);
        ctx.fillStyle = 'rgba(235,230,6,.55)'; ctx.fill();
        for (j = i + 1; j < pts.length; j++) {
          q = pts[j]; dx = p.x - q.x; dy = p.y - q.y; d = dx * dx + dy * dy;
          if (d < 12000) {
            ctx.strokeStyle = 'rgba(235,230,6,' + (0.16 * (1 - d / 12000)) + ')';
            ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
          }
        }
        // línea hacia el cursor
        if (d !== undefined) {
          dx = p.x - mx; dy = p.y - my; d = Math.sqrt(dx * dx + dy * dy);
          if (d < 180) {
            ctx.strokeStyle = 'rgba(235,230,6,' + (0.35 * (1 - d / 180)) + ')';
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mx, my); ctx.stroke();
          }
        }
      }
      raf = requestAnimationFrame(frame);
    }
    function start() { if (!raf && !reduceMotion) raf = requestAnimationFrame(frame); }
    resize(); start();
    if (reduceMotion) { frame(); }
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(resize, 150); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) start(); }).observe(canvas);
    }
  }
  $$('#hero-canvas, #contact-canvas').forEach(Field);
})();
