/* bpharmnotes.com -- site logic. Isko edit karne ki zaroorat nahi. */
(function () {
  'use strict';

  var S    = window.SITE || {};
  var SEMS = window.SEMS || [];
  var fmt  = 'hing';                       // 'eng' | 'hing'
  var FMTNAME = { eng: 'English only', hing: 'English + Hinglish' };

  /* ---------- helpers ---------- */
  function wa(text) {
    return 'https://wa.me/' + (S.whatsapp || '') + '?text=' + encodeURIComponent(text || 'Hi');
  }
  function rupee(n) { return '\u20B9' + Number(n || 0).toLocaleString('en-IN'); }
  function price(kind) {
    var p = (S.price || {})[fmt] || {};
    return p[kind] || 0;
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function reduced() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
    catch (e) { return false; }
  }

  /* ---------- link builders ---------- */
  var LINKS = {};   /* paylinks.json, bhar jaane par har pack ka apna link */
  var ROOT  = (location.pathname.indexOf('/subject/') > -1) ? '../' : '';

  function packKey(kind, n, code) {
    var f = (fmt === 'hing') ? 'hing' : 'eng';
    if (kind === 'semester') return 'sem' + n + '-' + f;
    if (kind === 'subject')  return 'sub:' + code + '-' + f;
    return '';
  }

  /* fixed-amount Payment Link if set, else the plain razorpay.me page */
  function rzp(kind) {
    var L = S.payLinks || {};
    var key = (kind === 'semester')
      ? (fmt === 'hing' ? 'semHing' : 'semEng')
      : (fmt === 'hing' ? 'subHing' : 'subEng');
    if (L[key]) return L[key];
    return (S.razorpayMe || '').replace(/\/+$/, '');
  }
  function semLink(n) {
    var k = LINKS[packKey('semester', n)];
    if (k) return k;                                    // apna link -> poori automation
    var p = (S.products || {})['sem' + n] || {};
    if (p[fmt]) return p[fmt];
    var r = rzp('semester');
    if (r) return r;                                    // razorpay.me -> amount bhara hua
    return wa('Semester ' + n + ' ka poora pack chahiye (' + FMTNAME[fmt] + ', ' + rupee(price('semester')) + ').');
  }
  function subLink(code, name) {
    var k = LINKS[packKey('subject', null, code)];
    if (k) return k;
    var p = (S.subjects || {})[code] || {};
    if (p[fmt]) return p[fmt];
    var r = rzp('subject');
    if (r) return r;
    return wa(code + ' ' + name + ' ke notes chahiye (' + FMTNAME[fmt] + ', ' + rupee(price('subject')) + ').');
  }
  function isAuto(link) {
    return !!link && link.indexOf('wa.me') === -1 && link.indexOf('razorpay.me') === -1;
  }


  /* ---------- coupon ---------- */
  var COUPON = null;
  try { COUPON = JSON.parse(sessionStorage.getItem('bpn_coupon') || 'null'); } catch (e) {}

  function api() { return ROOT + (S.deliveryApi || 'deliver.php'); }

  function couponNote(msg, good) {
    var el = document.getElementById('cpnmsg');
    if (!el) return;
    el.textContent = msg;
    el.className = 'cpnmsg ' + (good ? 'good' : 'bad');
  }

  function samplePack() { return packKey('subject', null, 'BP104T'); }

  function applyCoupon() {
    var box = document.getElementById('cpncode');
    if (!box) return;
    var code = (box.value || '').trim().toUpperCase();
    if (!code) { couponNote('Pehle code likho.', false); return; }
    couponNote('Dekh rahe hain...', true);
    fetch(api() + '?a=coupon&pack=' + encodeURIComponent(samplePack()) + '&code=' + encodeURIComponent(code))
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.ok) {
          COUPON = { code: j.code, off: j.off };
          try { sessionStorage.setItem('bpn_coupon', JSON.stringify(COUPON)); } catch (e) {}
          couponNote(j.code + ' laga diya \u2014 har pack par ' + j.off + '% chhoot. Ab koi bhi Buy dabao.', true);
        } else {
          COUPON = null;
          try { sessionStorage.removeItem('bpn_coupon'); } catch (e) {}
          couponNote(j && j.reason === 'no_such_coupon'
            ? 'Ye code nahi chal raha, ya khatam ho gaya.'
            : 'Code lag nahi paya. Dobara dekho.', false);
        }
      })
      .catch(function () { couponNote('Abhi check nahi ho paya. Thodi der me dekho.', false); });
  }

  /* Coupon laga ho to har Buy button us daam ka naya link banwata hai. */
  function couponClick(ev) {
    if (!COUPON) return;
    var a = ev.target.closest ? ev.target.closest('a[data-packkey],a[data-pack]') : null;
    if (!a) return;
    var pk = a.getAttribute('data-packkey') || a.getAttribute('data-pack');
    if (!pk) return;
    ev.preventDefault();
    var old = a.textContent;
    a.textContent = 'Ek second...';
    fetch(api() + '?a=buy&pack=' + encodeURIComponent(pk) + '&coupon=' + encodeURIComponent(COUPON.code))
      .then(function (r) { return r.json(); })
      .then(function (j) {
        a.textContent = old;
        if (j && j.ok && j.url) window.location.href = j.url;
        else window.location.href = a.href;        /* coupon na chale to poora daam */
      })
      .catch(function () { a.textContent = old; window.location.href = a.href; });
  }

  function wireCoupon() {
    var go = document.getElementById('cpngo');
    var box = document.getElementById('cpncode');
    if (go) go.addEventListener('click', applyCoupon);
    if (box) box.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); applyCoupon(); }
    });
    if (COUPON && COUPON.code) couponNote(COUPON.code + ' laga hua hai \u2014 ' + COUPON.off + '% chhoot.', true);
    document.addEventListener('click', couponClick, true);
  }


  /* ---------- kai subject ek saath ---------- */
  var CART = [];
  try { CART = JSON.parse(sessionStorage.getItem('bpn_cart') || '[]') || []; } catch (e) {}
  var MAXSUBS = 8;

  function cartSave() {
    try { sessionStorage.setItem('bpn_cart', JSON.stringify(CART)); } catch (e) {}
  }

  function cartKey() {
    var c = CART.slice().sort();
    return 'multi:' + c.join(',') + '-' + (fmt === 'hing' ? 'hing' : 'eng');
  }

  /* Ek hi semester ke 5+ subject? Tab semester pack sasta padta hai -- bata dena chahiye. */
  function cheaperSem() {
    for (var i = 0; i < SEMS.length; i++) {
      var codes = SEMS[i].subs.map(function (x) { return x[0]; });
      var hit = CART.filter(function (c) { return codes.indexOf(c) > -1; });
      if (hit.length >= 2 && hit.length === CART.length &&
          CART.length * price('subject') > price('semester')) return SEMS[i].n;
    }
    return 0;
  }

  function cartPaint() {
    var bar = document.getElementById('cartbar');
    if (!bar) return;
    if (!CART.length) { bar.classList.remove('on'); return; }
    var total = CART.length * price('subject');
    var sem   = cheaperSem();
    bar.classList.add('on');
    bar.querySelector('.cbtext').innerHTML =
      '<b>' + CART.length + ' subject</b> chune &middot; ' + rupee(total) +
      (sem ? '<small>Semester ' + sem + ' ka poora pack ' + rupee(price('semester')) +
             ' me pad jaata hai &mdash; sasta.</small>' : '');
    bar.querySelector('.cbbuy').textContent = 'Buy ' + rupee(total);
  }

  function cartToggle(code, on) {
    var i = CART.indexOf(code);
    if (on && i === -1) {
      if (CART.length >= MAXSUBS) return false;
      CART.push(code);
    }
    if (!on && i > -1) CART.splice(i, 1);
    cartSave(); cartPaint();
    return true;
  }

  function cartBuy() {
    if (CART.length < 2) return;
    var bar = document.getElementById('cartbar');
    var btn = bar.querySelector('.cbbuy');
    var was = btn.textContent;
    btn.textContent = 'Ek second...';
    fetch(api() + '?a=buy&pack=' + encodeURIComponent(cartKey()) +
          (COUPON && COUPON.code ? '&coupon=' + encodeURIComponent(COUPON.code) : ''))
      .then(function (r) { return r.json(); })
      .then(function (j) {
        btn.textContent = was;
        if (j && j.ok && j.url) window.location.href = j.url;
        else window.location.href = wa('Mujhe ye subjects chahiye: ' + CART.join(', ') +
                                       ' (' + FMTNAME[fmt] + ').');
      })
      .catch(function () {
        btn.textContent = was;
        window.location.href = wa('Mujhe ye subjects chahiye: ' + CART.join(', ') + '.');
      });
  }

  function wireCart() {
    document.addEventListener('change', function (e) {
      var b = e.target;
      if (!b.classList || !b.classList.contains('pickbox')) return;
      if (!cartToggle(b.value, b.checked)) {
        b.checked = false;
        alert('Ek baar me ' + MAXSUBS + ' subject tak. Isse zyada chahiye to poora semester pack sasta padega.');
      }
    });
    var bar = document.getElementById('cartbar');
    if (bar) {
      bar.querySelector('.cbbuy').addEventListener('click', cartBuy);
      bar.querySelector('.cbclr').addEventListener('click', function () {
        CART = []; cartSave(); cartPaint();
        document.querySelectorAll('.pickbox').forEach(function (b) { b.checked = false; });
      });
    }
    cartPaint();
  }

  /* ---------- subject accordion ---------- */
  var CHEV = '<svg class="ch" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">' +
             '<path d="M8 10.6 2.6 5.2 3.8 4 8 8.2 12.2 4l1.2 1.2z"/></svg>';

  function buildSubjects() {
    var host = document.getElementById('semwrap');
    if (!host) return;
    var openNow = {};
    host.querySelectorAll('details.sem').forEach(function (d) { openNow[d.dataset.sem] = d.open; });

    host.innerHTML = SEMS.map(function (s) {
      var rows = s.subs.map(function (x) {
        var code = x[0], name = x[1];
        var lnk = subLink(code, name);
        var pk  = packKey('subject', null, code);
        return '<div class="srow" data-q="' + esc((code + ' ' + name).toLowerCase()) + '">' +
                 '<label class="pick" title="Ise bhi lena hai">' +
                   '<input type="checkbox" class="pickbox" value="' + esc(code) + '"' +
                   (CART.indexOf(code) > -1 ? ' checked' : '') + '>' +
                 '</label>' +
                 '<span class="code">' + esc(code) + '</span>' +
                 '<a class="nm" href="subject/' + esc(code) + '.html">' + esc(name) + '</a>' +
                 '<a class="see" href="subject/' + esc(code) + '.html">Syllabus &amp; 3 free pages</a>' +
                 '<a class="mini" href="' + esc(lnk) + '" data-packkey="' + esc(pk) + '" data-order="' + esc(code + ' ' + name) + '">Buy ' + rupee(price('subject')) + '</a>' +
               '</div>';
      }).join('');

      var isOpen = (s.n in openNow) ? openNow[s.n] : (s.n === 1);
      var per = Math.round(price('semester') / s.subs.length);

      return '<details class="sem" data-sem="' + s.n + '"' + (isOpen ? ' open' : '') + '>' +
               '<summary><span class="sn">' + s.n + '</span> Semester ' + s.n +
                 ' <em>' + s.subs.length + ' subjects</em>' + CHEV + '</summary>' +
               '<div class="slist">' + rows + '</div>' +
               '<div class="sembuy">' +
                 '<span><b>Poora Semester ' + s.n + '</b> &mdash; ' + rupee(price('semester')) +
                 ' <small>(per subject sirf ' + rupee(per) + ')</small></span>' +
                 '<a class="mini wide2" href="' + esc(semLink(s.n)) + '" data-packkey="' + esc(packKey('semester', s.n)) + '" data-order="Semester ' + s.n + ' (full pack)">Buy full semester &rarr;</a>' +
               '</div>' +
             '</details>';
    }).join('');
  }

  /* ---------- repaint prices / labels ---------- */
  function tween(el, to) {
    var from = parseInt((el.textContent || '').replace(/[^0-9]/g, ''), 10);
    if (!from || from === to || reduced()) { el.textContent = rupee(to); return; }
    var t0 = 0, dur = 420;
    function step(ts) {
      if (!t0) t0 = ts;
      var p = Math.min((ts - t0) / dur, 1);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = rupee(Math.round(from + (to - from) * e));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function paint() {
    document.querySelectorAll('[data-price]').forEach(function (e) {
      tween(e, price(e.getAttribute('data-price')));
    });
    document.querySelectorAll('[data-fmtname]').forEach(function (e) {
      e.textContent = FMTNAME[fmt];
    });
    wireCoupon();
    wireCart();
    wireMotion();

    document.querySelectorAll('.fmtbtn').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.fmt === fmt ? 'true' : 'false');
    });
    try { localStorage.setItem('bpn_fmt', fmt); } catch (e) {}
  }

  /* ---------- search ---------- */
  function wireSearch() {
    var nav = document.getElementById('navq');
    if (nav && !nav.dataset.wired) {
      nav.dataset.wired = '1';
      nav.addEventListener('input', function () {
        var box2 = document.getElementById('q');
        if (!box2) return;
        box2.value = nav.value;
        box2.dispatchEvent(new Event('input'));
        if (nav.value.trim()) {
          var s = document.getElementById('subjects');
          if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }
    var box = document.getElementById('q');
    var none = document.getElementById('nores');
    if (!box) return;
    if (box.dataset.wired) return;
    box.dataset.wired = '1';

    box.addEventListener('input', function () {
      var v = box.value.trim().toLowerCase();
      var shown = 0;
      document.querySelectorAll('#semwrap details.sem').forEach(function (d) {
        var any = false;
        d.querySelectorAll('.srow').forEach(function (r) {
          var hit = !v || r.dataset.q.indexOf(v) > -1;
          r.hidden = !hit;
          if (hit) any = true;
        });
        d.hidden = !any;
        if (any) shown++;
        if (v && any) d.open = true;
        if (!v) d.open = (d.dataset.sem === '1');
      });
      if (none) none.hidden = shown > 0;
    });
  }

  /* ---------- counters ---------- */
  function counters() {
    var els = [].slice.call(document.querySelectorAll('[data-count]'));
    if (!els.length || !('IntersectionObserver' in window)) return;
    if (reduced()) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        var to = +en.target.dataset.count, t0 = 0;
        function step(ts) {
          if (!t0) t0 = ts;
          var p = Math.min((ts - t0) / 1000, 1);
          var v = Math.round(to * (1 - Math.pow(1 - p, 3)));
          en.target.textContent = v.toLocaleString('en-IN');
          if (p < 1) requestAnimationFrame(step);
        }
        en.target.textContent = '0';
        requestAnimationFrame(step);
      });
    }, { threshold: 0.4 });
    els.forEach(function (e) { io.observe(e); });
  }

  /* ---------- reveal ---------- */
  function reveal() {
    var els = [].slice.call(document.querySelectorAll('.rv'));
    if (!els.length) return;
    if (reduced() || !('IntersectionObserver' in window)) {
      els.forEach(function (e) { e.classList.add('in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
    els.forEach(function (e) { io.observe(e); });
  }

  /* ---------- real student reviews (khaali ho to section chhupa rehta hai) ---------- */
  function reviews() {
    var list = Array.isArray(S.reviews) ? S.reviews.filter(function (r) { return r && r.text; }) : [];
    var sec  = document.getElementById('reviews');
    var wrap = document.getElementById('rwrap');
    if (!sec || !wrap || !list.length) return;
    wrap.innerHTML = list.slice(0, 9).map(function (r) {
      var nm  = (r.name || '').trim();
      var ini = nm ? nm.charAt(0).toUpperCase() : '\u2022';
      return '<div class="rcard"><p>' + esc(r.text) + '</p>' +
             '<div class="rwho"><span class="rini">' + esc(ini) + '</span>' +
             '<span><b>' + esc(nm || 'Student') + '</b>' +
             (r.meta ? '<small>' + esc(r.meta) + '</small>' : '') + '</span></div></div>';
    }).join('');
    sec.classList.add('on');
  }

  /* ---------- owner details into footer & policy pages ---------- */
  function details() {
    var y = document.getElementById('fyear');
    if (y) y.textContent = new Date().getFullYear();

    var em = document.getElementById('femail');
    if (em) em.innerHTML = S.email ? 'Email: <a href="mailto:' + esc(S.email) + '">' + esc(S.email) + '</a>' : '';

    var ow = document.getElementById('fowner');
    if (ow && S.owner) {
      ow.innerHTML = '&copy; <span>' + new Date().getFullYear() + '</span> ' + esc(S.owner) + ' &middot; ' + esc(S.brand || 'bpharmnotes.com');
    }

    document.querySelectorAll('[data-site]').forEach(function (e) {
      var k = e.getAttribute('data-site');
      var v = S[k];
      if (v) { e.textContent = v; e.classList.remove('todo'); }
      else   { e.textContent = ''; e.classList.add('todo'); }
    });
    /* Jo detail abhi bhari nahi hai, uska poora hissa chhupa do --
       adhoora placeholder dikhne se accha hai kuch na dikhe. */
    document.querySelectorAll('[data-ifsite]').forEach(function (e) {
      if (!S[e.getAttribute('data-ifsite')]) e.style.display = 'none';
    });
    document.querySelectorAll('[data-mail]').forEach(function (a) {
      if (S.email) { a.href = 'mailto:' + S.email; a.textContent = S.email; }
      else { a.removeAttribute('href'); a.textContent = 'email abhi set nahi hai'; a.classList.add('todo'); }
    });
  }


  /* ---------- chhoti chhoti harkatein ---------- */
  function wireMotion() {
    if (reduced()) return;

    var bar = document.getElementById('prog');
    if (bar) {
      var tick = false;
      window.addEventListener('scroll', function () {
        if (tick) return;
        tick = true;
        requestAnimationFrame(function () {
          var h = document.documentElement.scrollHeight - window.innerHeight;
          bar.style.width = (h > 0 ? (window.scrollY / h) * 100 : 0) + '%';
          tick = false;
        });
      }, { passive: true });
    }

    /* price badle to halka sa uchhal */
    document.querySelectorAll('.fmtbtn').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('.amt').forEach(function (a) {
          a.classList.remove('bump');
          void a.offsetWidth;
          a.classList.add('bump');
          setTimeout(function () { a.classList.remove('bump'); }, 220);
        });
      });
    });
  }

  /* ---------- boot ---------- */
  function start() {
    try {
      var f = localStorage.getItem('bpn_fmt');
      if (f === 'eng' || f === 'hing') fmt = f;
    } catch (e) {}

    document.querySelectorAll('.fmtbtn').forEach(function (b) {
      b.addEventListener('click', function () {
        if (fmt === b.dataset.fmt) return;
        fmt = b.dataset.fmt;
        buildSubjects();
        paint();
        cartPaint();
        var box = document.getElementById('q');
        if (box && box.value) box.dispatchEvent(new Event('input'));
      });
    });

    function wirePayButtons() {
      document.querySelectorAll('[data-pay]').forEach(function (a) {
        var own = a.getAttribute('data-pack');
        if (own && LINKS[own]) { a.href = LINKS[own]; a.setAttribute('rel','noopener'); return; }
        var L = S.payLinks || {};
        var k = a.getAttribute('data-pay');
        if (L[k]) a.href = L[k];
        else if (S.razorpayMe) a.href = S.razorpayMe.replace(/\/+$/, '');
        a.setAttribute('rel', 'noopener');
      });
    }
    wirePayButtons();
    fetch(ROOT + 'paylinks.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && typeof j === 'object') { LINKS = j; wirePayButtons(); } })
      .catch(function () {});

    document.querySelectorAll('[data-wa]').forEach(function (a) {
      a.href = wa(a.getAttribute('data-wa'));
      a.setAttribute('rel', 'noopener');
    });

    document.addEventListener('click', function (ev) {
      var a2 = ev.target.closest ? ev.target.closest('[data-order]') : null;
      if (!a2) return;
      try {
        localStorage.setItem('bpn_order', JSON.stringify({
          item: a2.getAttribute('data-order'),
          fmt : fmt,
          amt : a2.getAttribute('data-order').indexOf('Semester') === 0 ? price('semester') : price('subject'),
          at  : Date.now()
        }));
      } catch (e) {}
    }, true);

    buildSubjects();
    paint();
    wireSearch();
    counters();

    fetch(ROOT + 'paylinks.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || typeof j !== 'object') return;
        LINKS = j;
        buildSubjects();
        paint();
        cartPaint();
        var box = document.getElementById('q');
        if (box && box.value) box.dispatchEvent(new Event('input'));
      })
      .catch(function () {});
    reveal();
    reviews();
    details();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
