/*
 * The one-page weekly plan (aplayermode.com/weekly-plan/). The page promises that nothing typed
 * leaves it: this file reads the boxes, does the sums and keeps a copy in this browser's
 * localStorage. It has no network call and puts no value in a link or an address.
 */
(function (root) {
  'use strict';
  var KEY = 'apm-weekly-plan-v1';

  function num(v) { var n = parseFloat(v); return isFinite(n) && n > 0 ? Math.min(n, 168) : 0; }
  function fmt(n) { return String(Math.round(n * 100) / 100); }
  function hrs(n) { return fmt(n) + (n === 1 ? ' hour' : ' hours'); }

  // Box 2: working hours, less meetings, less admin, less one third held back (to the half hour).
  function sums(v) {
    if (String(v['hours-work'] || '').trim() === '') return null;
    var left = num(v['hours-work']) - num(v['hours-meet']) - num(v['hours-admin']);
    var held = left > 0 ? Math.round(left / 3 * 2) / 2 : 0;
    return { left: left, held: held, promise: left > 0 ? left - held : 0 };
  }

  // Box 3: whether the outcomes fit, said in words.
  function fit(v) {
    var planned = num(v['hrs-1']) + num(v['hrs-2']) + num(v['hrs-3']);
    var s = sums(v);
    if (!s) return { over: false, text: planned ? 'You planned ' + hrs(planned) + '. Fill in box 2 to see whether they fit.' : 'Fill in box 2 and this line checks your hours.' };
    if (planned > s.promise) return { over: true, text: 'You planned ' + hrs(planned) + ' into ' + fmt(s.promise) + '. Move something to box 5.' };
    if (planned) return { over: false, text: 'Planned: ' + fmt(planned) + ' of ' + hrs(s.promise) + '. It fits.' };
    if (s.promise) return { over: false, text: 'You have ' + hrs(s.promise) + ' to plan into.' };
    return { over: false, text: 'Meetings and admin already take every working hour. Cut a meeting before you plan an outcome.' };
  }

  function asText(v) {
    function g(k) { return String(v[k] || '').trim(); }
    function rows(n, parts) {
      var out = [];
      for (var i = 1; i <= n; i++) {
        var line = parts.map(function (p) { var x = g(p[0] + '-' + i); return x ? p[1] + x : ''; }).filter(Boolean).join(' | ');
        if (line) out.push('- ' + line);
      }
      return out;
    }
    var s = sums(v);
    return ['MY WEEK' + (g('week') ? ' OF ' + g('week') : ''), '',
      '1. The one result', g('result'), '',
      '2. Hours I really have',
      'Working ' + g('hours-work') + ', meetings ' + g('hours-meet') + ', email and admin ' + g('hours-admin'),
      s ? 'Left ' + fmt(s.left) + ', held back ' + fmt(s.held) + ', hours I can promise ' + fmt(s.promise) : '', '',
      '3. Outcomes']
      .concat(rows(3, [['outcome', ''], ['done', 'Finished means: '], ['hrs', 'Hours: '], ['when', 'When: ']]))
      .concat([fit(v).text, '', '4. Promises', 'I owe:'])
      .concat(rows(3, [['owe', ''], ['oweto', 'To: '], ['oweby', 'By: ']]))
      .concat(['I am waiting for:'])
      .concat(rows(2, [['wait', ''], ['waitfrom', 'From: '], ['ask', 'I ask again: ']]))
      .concat(['', '5. Not this week'])
      .concat(rows(3, [['drop', ''], ['told', 'Told: ']]))
      .concat(['', '6. If the week breaks', 'Minimum week: ' + g('minimum'),
        'Friday. What finished? ' + g('fri-done'), 'What slipped, and why? ' + g('fri-slip'), 'What did I avoid? ' + g('fri-avoid'),
        '', 'Plan made at aplayermode.com/weekly-plan/'])
      .join('\n');
  }

  root.APM_PLAN = { key: KEY, sums: sums, fit: fit, asText: asText };
  if (typeof document === 'undefined') return;

  var page = document.querySelector('.weekly-plan');
  if (!page) return;
  var fields = Array.prototype.slice.call(page.querySelectorAll('[data-f]'));
  var saved = page.querySelector('[data-saved]');
  var status = page.querySelector('[data-tool-status]');
  var fallback = page.querySelector('[data-copy-fallback]');
  var fitLine = page.querySelector('[data-fit]');

  function values() {
    var v = {};
    fields.forEach(function (el) { v[el.getAttribute('data-f')] = el.value; });
    return v;
  }
  function grow(el) {
    if (el.tagName !== 'TEXTAREA' || !el.scrollHeight) return;
    el.style.height = 'auto';
    el.style.height = (el.scrollHeight + 2) + 'px';
  }
  function update() {
    var v = values();
    var s = sums(v);
    page.querySelector('[data-sum="left"]').textContent = s ? fmt(s.left) : '';
    page.querySelector('[data-sum="held"]').textContent = s ? (s.held ? '-' + fmt(s.held) : '0') : '';
    page.querySelector('[data-sum="promise"]').textContent = s ? fmt(s.promise) : '';
    var f = fit(v);
    fitLine.textContent = f.text;
    fitLine.classList.toggle('over', f.over);
    page.querySelectorAll('[data-pv]').forEach(function (el) { el.textContent = v[el.getAttribute('data-pv')] || ''; });
  }
  function notSaving() { saved.textContent = 'This browser is not saving what you type. Print or copy your plan before you close the page.'; }
  function save() {
    var v = values();
    var keep = {};
    Object.keys(v).forEach(function (k) { if (v[k] !== '') keep[k] = v[k]; });
    try {
      if (Object.keys(keep).length) root.localStorage.setItem(KEY, JSON.stringify(keep));
      else root.localStorage.removeItem(KEY);
    } catch (e) { notSaving(); }
  }
  function load() {
    var data = null;
    try {
      root.localStorage.setItem(KEY + '-check', '1');
      root.localStorage.removeItem(KEY + '-check');
    } catch (e) { notSaving(); }
    try { data = JSON.parse(root.localStorage.getItem(KEY) || 'null'); } catch (e) { data = null; }
    if (!data || typeof data !== 'object') return;
    fields.forEach(function (el) {
      var x = data[el.getAttribute('data-f')];
      if (typeof x === 'string') el.value = x;
    });
  }

  function showCopy(text) {
    fallback.value = text;
    fallback.hidden = false;
    fallback.focus();
    fallback.select();
    status.textContent = 'Copying did not work here. Your plan is in the box below: select it and copy.';
  }

  load();
  page.classList.add('has-script');
  page.querySelector('[data-tools]').hidden = false;
  page.querySelectorAll('button[data-dana-toggle]').forEach(function (b) { b.hidden = false; });
  update();
  fields.forEach(grow);

  page.addEventListener('input', function (event) {
    if (!event.target.hasAttribute('data-f')) return;
    grow(event.target);
    update();
    save();
    status.textContent = '';
    fallback.hidden = true;
  });

  function setDana(show) {
    page.classList.toggle('show-dana', show);
    page.querySelector('a[data-dana-toggle]').textContent = show ? 'Back to your plan' : 'See Dana’s week';
    if (!show) fields.forEach(grow);
  }
  page.querySelectorAll('[data-dana-toggle]').forEach(function (el) {
    el.addEventListener('click', function (event) {
      event.preventDefault();
      var show = !page.classList.contains('show-dana');
      setDana(show);
      document.getElementById(show ? 'dana' : 'box-1').scrollIntoView();
    });
  });
  page.querySelector('a[href="#box-1"]').addEventListener('click', function () { setDana(false); });

  page.querySelector('[data-print]').addEventListener('click', function () { root.print(); });
  root.addEventListener('beforeprint', update);

  page.querySelector('[data-copy]').addEventListener('click', function () {
    var text = asText(values());
    var clip = root.navigator && root.navigator.clipboard;
    if (!clip || !clip.writeText) { showCopy(text); return; }
    clip.writeText(text).then(function () { fallback.hidden = true; status.textContent = 'Copied.'; }, function () { showCopy(text); });
  });

  page.querySelector('[data-clear]').addEventListener('click', function () {
    if (!root.confirm('Clear everything you typed here? This cannot be undone.')) return;
    fields.forEach(function (el) { el.value = ''; el.style.height = ''; });
    fallback.value = '';
    fallback.hidden = true;
    update();
    save();
    status.textContent = 'Cleared.';
  });

  // The visitor's own phone first; a computer shows both (and the QR code from app.js).
  var ua = (root.navigator && root.navigator.userAgent) || '';
  var android = page.querySelector('[data-store="android"]');
  if (/android/i.test(ua) && android) android.parentNode.insertBefore(android, android.parentNode.firstElementChild);
})(typeof window === 'undefined' ? globalThis : window);
