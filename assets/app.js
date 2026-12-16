/* Sakeenat Academy — site logic. All texts, fees, courses, FAQ and teaching hours come from Google Sheets. */
(function () {
  'use strict';
  var API = (window.SK_API_URL || '').trim();
  var DEF = window.SK_DEFAULTS;
  var LS = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var tz = (Intl.DateTimeFormat().resolvedOptions().timeZone) || 'UTC';
  var cached = LS.get('sk_data');
  var state = {
    data: merge(DEF, cached && cached.data),
    lang: LS.get('sk_lang') || (/^ur/i.test(navigator.language || '') ? 'ur' : 'en'),
    cur: LS.get('sk_cur') || (/^Europe\/(London|Belfast|Guernsey|Jersey|Isle_of_Man)$/.test(tz) ? 'gbp' : 'eur'),
    days: null, slots: null, date: null, slot: null, demo: !API, courseFilter: 'all'
  };

  // Sheet data replaces defaults key by key, so an empty cell never breaks the page.
  function merge(a, b) {
    if (!b) return a;
    var out = {}; Object.keys(a).forEach(function (k) { out[k] = a[k]; });
    Object.keys(b).forEach(function (k) {
      var v = b[k];
      if (k === 'content' || k === 'settings') {
        out[k] = {}; Object.keys(a[k] || {}).forEach(function (x) { out[k][x] = a[k][x]; });
        Object.keys(v || {}).forEach(function (x) { if (v[x] && (typeof v[x] !== 'object' || v[x].en)) out[k][x] = v[x]; });
      } else if (Array.isArray(v) ? v.length : v) out[k] = v;
    });
    return out;
  }

  function t(key) {
    var c = state.data.content[key];
    if (!c) return '';
    return (state.lang === 'ur' ? (c.ur || c.en) : c.en) || '';
  }
  function L(obj, base) { return state.lang === 'ur' ? (obj[base + '_ur'] || obj[base + '_en']) : obj[base + '_en']; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }
  var locale = function () { return state.lang === 'ur' ? 'ur-PK' : (navigator.language || 'en-GB'); };

  /* ---------- rendering ---------- */
  function renderTexts() {
    var html = document.documentElement;
    html.lang = state.lang; html.dir = state.lang === 'ur' ? 'rtl' : 'ltr';
    $$('[data-k]').forEach(function (el) { var v = t(el.getAttribute('data-k')); if (v) el.textContent = v; });
    var s = state.data.settings || {};
    $$('[data-s]').forEach(function (el) { var v = s[el.getAttribute('data-s')]; if (v) el.textContent = v; });
    $$('[data-s-href]').forEach(function (el) { var v = s[el.getAttribute('data-s-href')]; if (v) el.href = 'mailto:' + v; });
    $$('[data-if]').forEach(function (el) { el.hidden = !String(s[el.getAttribute('data-if')] || '').trim(); });
    $('#year').textContent = new Date().getFullYear();
    $('#tzName').textContent = tz.replace(/_/g, ' ');
  }

  var ICONS = { alif: 'i-alif', book: 'i-book', wave: 'i-wave', heart: 'i-heart', star: 'i-star', moon: 'i-moon' };
  function renderCourses() {
    var tagKey = { children: 'for_children', women: 'for_women', all: 'for_all' };
    $('#courseList').innerHTML = state.data.courses.map(function (c) {
      return '<article class="course" data-aud="' + esc(c.audience) + '"><svg class="ic" aria-hidden="true"><use href="#' +
        (ICONS[c.icon] || 'i-star') + '"/></svg><span class="tag ' + esc(c.audience) + '">' + esc(t(tagKey[c.audience] || 'for_all')) +
        '</span><h3>' + esc(L(c, 'title')) + '</h3><p>' + esc(L(c, 'desc')) + '</p></article>';
    }).join('');
    filterCourses(state.courseFilter);
    var sel = $('#courseSel'), keep = sel.value;
    sel.innerHTML = '<option value="">' + esc(t('f_choose')) + '</option>' + state.data.courses.map(function (c) {
      return '<option value="' + esc(c.title_en) + '">' + esc(L(c, 'title')) + '</option>';
    }).join('');
    sel.value = keep;
  }
  function filterCourses(f) {
    state.courseFilter = f;
    $$('#courseFilter button').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.f === f)); });
    $$('.course').forEach(function (el) {
      var a = el.dataset.aud;
      el.classList.toggle('hide', !(f === 'all' || a === 'all' || a === f));
    });
  }

  function renderPrices() {
    var p = state.data.prices;
    if (!p.length) return;
    if (!state.days || !p.some(function (x) { return x.days === state.days; })) {
      var pop = p.filter(function (x) { return x.popular; })[0];
      state.days = (pop || p[p.length - 1]).days;
    }
    $('#dayPicker').innerHTML = p.map(function (x) {
      return '<button type="button" role="radio" aria-checked="' + (x.days === state.days) + '" data-d="' + x.days + '">' +
        x.days + '</button>';
    }).join('');
    $('#dayLabel').textContent = t('pricing_days');
    $$('.cur button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.cur === state.cur)); });
    showPrice(false);
  }
  function showPrice(animate) {
    var x = state.data.prices.filter(function (p) { return p.days === state.days; })[0];
    if (!x) return;
    var val = state.cur === 'gbp' ? x.gbp : x.eur, sym = state.cur === 'gbp' ? '£' : '€';
    $('#curSym').textContent = sym;
    $('#classes').textContent = x.classes;
    $('#popular').hidden = !x.popular;
    var per = val / x.classes;
    var perTxt = t('pricing_perclass');
    $('#perClass').textContent = '≈ ' + sym + per.toFixed(2) + ' ' + (perTxt || '/ class');
    var el = $('#amount'), from = Number(el.textContent) || val;
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = val; return; }
    var start = performance.now();
    (function step(now) {
      var k = Math.min(1, (now - start) / 450), e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(from + (val - from) * e);
      if (k < 1) requestAnimationFrame(step);
    })(start);
    var box = $('.price-show'); box.classList.remove('bump'); void box.offsetWidth; box.classList.add('bump');
  }

  function renderFaq() {
    $('#faqList').innerHTML = state.data.faq.map(function (f) {
      return '<details><summary>' + esc(L(f, 'q')) + '</summary><p>' + esc(L(f, 'a')) + '</p></details>';
    }).join('');
  }

  var TZ_COUNTRY = { London: 'United Kingdom', Belfast: 'United Kingdom', Berlin: 'Germany', Vienna: 'Austria', Rome: 'Italy',
    Madrid: 'Spain', Paris: 'France', Amsterdam: 'Netherlands', Brussels: 'Belgium', Stockholm: 'Sweden', Oslo: 'Norway',
    Copenhagen: 'Denmark', Dublin: 'Ireland', Zurich: 'Switzerland', Lisbon: 'Portugal', Athens: 'Greece' };
  function renderLists() {
    var lists = state.data.lists || {};
    $$('select[data-list]').forEach(function (sel) {
      var name = sel.dataset.list, items = lists[name] || [], keep = sel.value;
      var first = name === 'countries' ? '<option value="">' + esc(t('f_choose')) + '</option>' : '';
      sel.innerHTML = first + items.map(function (v) { return '<option>' + esc(v) + '</option>'; }).join('');
      if (keep) sel.value = keep;
      else if (name === 'countries') sel.value = TZ_COUNTRY[tz.split('/')[1]] || '';
      else if (name === 'platforms') sel.value = (state.data.settings || {}).default_platform || items[0];
      else if (name === 'languages') sel.value = state.lang === 'ur' ? 'Urdu' : items[0];
    });
  }

  /* ---------- calendar ---------- */
  var DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function demoSlots() {           // same rules as the Apps Script, without bookings
    var s = state.data.settings || {}, off = Number(s.tutor_utc_offset || 5), len = Number(s.trial_minutes || 60);
    var ahead = Number(s.days_ahead || 14), notice = Number(s.min_notice_hours || 12) * 3600e3, now = Date.now();
    var pk = new Date(now + off * 3600e3), out = [];
    for (var d = 0; d <= ahead; d++) {
      var day = Date.UTC(pk.getUTCFullYear(), pk.getUTCMonth(), pk.getUTCDate() + d);
      var name = DAY[new Date(day).getUTCDay()];
      state.data.availability.forEach(function (a) {
        if (a.day !== name) return;
        var st = toMin(a.start), en = toMin(a.end);
        for (var m = st; m + len <= en; m += len) {
          var tt = day + (m - off * 60) * 60e3;
          if (tt - now >= notice) out.push({ t: new Date(tt).toISOString(), hint: a.hint });
        }
      });
    }
    return out;
  }
  function toMin(s) { var m = String(s).match(/(\d{1,2})[:.](\d{2})/); return m ? +m[1] * 60 + +m[2] : NaN; }

  var dKey = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
  function renderCalendar() {
    var box = $('#dates');
    if (!state.slots) { box.innerHTML = '<p class="muted">' + esc(t('trial_loading')) + '</p>'; return; }
    var groups = {};
    state.slots.forEach(function (s) { var k = dKey.format(new Date(s.t)); (groups[k] = groups[k] || []).push(s); });
    state.groups = groups;
    var keys = Object.keys(groups).sort();
    if (!keys.length) { box.innerHTML = '<p class="muted">' + esc(t('trial_no_slots')) + '</p>'; $('#times').innerHTML = ''; return; }
    if (!state.date || !groups[state.date]) state.date = keys[0];
    var wd = new Intl.DateTimeFormat(locale(), { weekday: 'short', timeZone: tz });
    var mo = new Intl.DateTimeFormat(locale(), { month: 'short', timeZone: tz });
    box.innerHTML = keys.map(function (k) {
      var dt = new Date(groups[k][0].t);
      return '<button type="button" class="date" role="option" data-date="' + k + '" aria-selected="' + (k === state.date) + '"><small>' +
        esc(wd.format(dt)) + '</small><b>' + Number(k.slice(8)) + '</b><small>' + esc(mo.format(dt)) + '</small></button>';
    }).join('');
    renderTimes();
  }
  function renderTimes() {
    var list = (state.groups && state.groups[state.date]) || [];
    var tf = new Intl.DateTimeFormat(locale(), { hour: 'numeric', minute: '2-digit', timeZone: tz });
    var html = '';
    [['day', 'trial_day_hint'], ['kids', 'trial_kids_hint']].forEach(function (g) {
      var part = list.filter(function (s) { return (s.hint || 'kids') === g[0]; });
      if (!part.length) return;
      html += '<h4>' + esc(t(g[1])) + '</h4><div class="slotgrid">' + part.map(function (s, i) {
        return '<button type="button" class="slot" style="animation-delay:' + (i * 25) + 'ms" data-t="' + s.t + '" aria-pressed="' +
          (s.t === state.slot) + '">' + esc(tf.format(new Date(s.t))) + '</button>';
      }).join('') + '</div>';
    });
    $('#times').innerHTML = html || '<p class="muted">' + esc(t('trial_no_slots')) + '</p>';
    showChosen();
  }
  function fullLocal(iso) {
    return new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: tz }).format(new Date(iso));
  }
  function showChosen() {
    var ok = state.slot && state.slots && state.slots.some(function (s) { return s.t === state.slot; });
    if (!ok) state.slot = null;
    $('#chosen').hidden = !state.slot;
    if (state.slot) $('#chosenTxt').textContent = fullLocal(state.slot);
  }

  /* ---------- data loading ---------- */
  function renderAll() { renderTexts(); renderCourses(); renderPrices(); renderFaq(); renderLists(); renderCalendar(); }

  function load() {
    if (!API) { state.slots = demoSlots(); renderCalendar(); return; }
    fetch(API + (API.indexOf('?') < 0 ? '?' : '&') + 'action=all', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j.ok) throw new Error('api');
        state.data = merge(DEF, j.data);
        LS.set('sk_data', { at: Date.now(), data: j.data });
        state.slots = j.slots || [];
        renderAll();
      })
      .catch(function () { state.slots = state.slots || []; renderCalendar(); });
  }
  function refreshSlots() {
    if (!API) return Promise.resolve();
    return fetch(API + (API.indexOf('?') < 0 ? '?' : '&') + 'action=slots', { cache: 'no-store' })
      .then(function (r) { return r.json(); }).then(function (j) { if (j.ok) { state.slots = j.slots; renderCalendar(); } }).catch(function () {});
  }

  /* ---------- forms ---------- */
  function formData(form) {
    var o = {};
    $$('input,select,textarea', form).forEach(function (el) {
      if (!el.name) return;
      if (el.type === 'checkbox') o[el.name] = el.checked;
      else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
      else o[el.name] = el.value.trim();
    });
    return o;
  }
  function validate(form) {
    var ok = true;
    $$('[required]', form).forEach(function (el) {
      var bad = el.type === 'checkbox' ? !el.checked : !el.value.trim() || (el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el.value.trim()));
      el.classList.toggle('invalid', bad);
      if (bad) ok = false;
    });
    return ok;
  }
  function say(form, txt, cls) { var m = $('.msg', form); m.textContent = txt; m.className = 'msg ' + (cls || ''); }
  function post(payload) {
    return fetch(API, { method: 'POST', body: JSON.stringify(payload) }).then(function (r) { return r.json(); });
  }
  function submit(form, payload, okKey, done) {
    var btn = $('button[type=submit]', form), label = btn.textContent;
    if (state.demo) { say(form, t('demo_notice'), 'err'); return; }
    btn.disabled = true; btn.textContent = t('f_sending') || '…';
    post(payload).then(function (j) {
      if (j.ok) { say(form, t(okKey), 'ok'); form.reset(); renderLists(); done && done(true); }
      else if (j.error === 'male_adult') { say(form, t('male_adult_msg'), 'err'); }
      else if (j.error === 'slot_taken') { say(form, t('slot_taken'), 'err'); state.slot = null; refreshSlots(); }
      else say(form, t('trial_error'), 'err');
    }).catch(function () { say(form, t('trial_error'), 'err'); })
      .then(function () { btn.disabled = false; btn.textContent = label; });
  }

  // numbers in the teacher section count up once when they scroll into view
  function countUp(el) {
    var txt = el.textContent, m = txt.match(/\d+/);
    if (!m || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var end = +m[0], start = performance.now();
    (function step(now) {
      var k = Math.min(1, (now - start) / 1200), e = 1 - Math.pow(1 - k, 3);
      el.textContent = txt.replace(m[0], Math.round(end * e));
      if (k < 1) requestAnimationFrame(step); else el.textContent = t(el.getAttribute('data-k')) || txt;
    })(start);
  }

  // Our teacher is female: boys only under 18
  function maleBlocked() {
    var f = $('#bookForm'), type = (f.querySelector('input[name=student_type]:checked') || {}).value;
    var age = Number(f.querySelector('[name=student_age]').value);
    return type === 'boy' && age >= 18;
  }
  function maleCheck() {
    var blocked = maleBlocked();
    $('#maleNotice').hidden = !blocked;
    $('#bookForm button[type=submit]').disabled = blocked;
    return blocked;
  }

  /* ---------- events ---------- */
  function bind() {
    $('#langBtn').addEventListener('click', function () {
      state.lang = state.lang === 'ur' ? 'en' : 'ur'; LS.set('sk_lang', state.lang); renderAll();
    });
    var burger = $('#burger'), nav = $('#nav');
    burger.addEventListener('click', function () {
      var open = !nav.classList.contains('open'); nav.classList.toggle('open', open); burger.setAttribute('aria-expanded', String(open));
    });
    $$('#nav a').forEach(function (a) { a.addEventListener('click', function () { nav.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); }); });
    $('#courseFilter').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) filterCourses(b.dataset.f); });
    $('#dayPicker').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      state.days = Number(b.dataset.d);
      $$('#dayPicker button').forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); });
      showPrice(true);
    });
    $$('.cur button').forEach(function (b) {
      b.addEventListener('click', function () { state.cur = b.dataset.cur; LS.set('sk_cur', state.cur); renderPrices(); });
    });
    $('#dates').addEventListener('click', function (e) {
      var b = e.target.closest('.date'); if (!b) return;
      state.date = b.dataset.date;
      $$('.date').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
      renderTimes();
    });
    $('#times').addEventListener('click', function (e) {
      var b = e.target.closest('.slot'); if (!b) return;
      state.slot = b.dataset.t;
      $$('.slot').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      showChosen();
      if (innerWidth < 960) $('#bookForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $$('input[name=student_type]').forEach(function (r) {
      r.addEventListener('change', function () {
        if (r.checked && r.value === 'woman') { var s = state.data.courses.filter(function (c) { return c.audience === 'women'; })[0]; if (s) $('#courseSel').value = s.title_en; }
        maleCheck();
      });
    });
    $('#bookForm [name=student_age]').addEventListener('input', maleCheck);

    $('#bookForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.currentTarget;
      if (maleCheck()) { $('#maleNotice').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      var ok = validate(f);
      if (!ok || !state.slot) { say(f, t('f_required'), 'err'); if (!state.slot) $('#dates').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      var d = formData(f);
      d.action = 'book'; d.slot = state.slot; d.local_time = fullLocal(state.slot); d.timezone = tz; d.site_language = state.lang;
      submit(f, d, 'trial_success', function () { state.slots = state.slots.filter(function (s) { return s.t !== d.slot; }); state.slot = null; renderCalendar(); });
    });
    $('#contactForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.currentTarget;
      if (!validate(f)) { say(f, t('f_required'), 'err'); return; }
      var d = formData(f); d.action = 'message'; d.site_language = state.lang;
      submit(f, d, 'contact_success');
    });
    $$('.form [required]').forEach(function (el) { el.addEventListener('input', function () { el.classList.remove('invalid'); }); });

    // header shadow + floating CTA
    var head = $('#top'), cta = $('#floatCta'), trial = $('#trial'), ticking = false;
    addEventListener('scroll', function () {
      if (ticking) return; ticking = true;
      requestAnimationFrame(function () {
        head.classList.toggle('scrolled', scrollY > 10);
        var r = trial.getBoundingClientRect();
        cta.classList.toggle('show', scrollY > 600 && (r.top > innerHeight || r.bottom < 0));
        ticking = false;
      });
    }, { passive: true });

    // reveal on scroll
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
      }, { threshold: .12, rootMargin: '0px 0px -40px 0px' });
      $$('.reveal').forEach(function (el) { io.observe(el); });
      var cio = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { countUp(en.target); cio.unobserve(en.target); } });
      }, { threshold: .6 });
      $$('.count').forEach(function (el) { cio.observe(el); });
    } else $$('.reveal').forEach(function (el) { el.classList.add('in'); });
  }

  renderAll();
  bind();
  load();
})();
