// The Virtual AI Coach switch (APM_LINKS.coach.live in aplayermode/config.js, 4 Dec 2026).
// Live calls are not in the store builds yet, so while the switch is false no coach surface
// may say or imply anyone can call, talk to or see a coach now: not the visible copy, the
// title, the meta and social descriptions, the JSON-LD or llms.txt. Each surface says the
// live coach is coming and ends in the store buttons. The "live now" copy waits in
// <template data-coach-live> and the real coach-switch.js swaps it in when the switch is true,
// on every page at once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { removeElements, stripTags } from '../../scripts/lib/html_text.mjs';
import { softMin } from '../../scripts/lib/soft_limit.mjs';

const root = new URL('../../', import.meta.url);
const read = (rel) => fs.readFileSync(new URL(rel, root), 'utf8');

function loadLinks(src = read('aplayermode/config.js')) {
  const sandbox = { window: {} };
  vm.runInNewContext(src, sandbox);
  return sandbox.window.APM_LINKS;
}

// Every place a coach claim can reach a reader or a crawler.
const SURFACES = [
  { file: 'aplayermode/index.html', section: /<section class="coach-hero"[\s\S]*?<\/section>/, store: true },
  { file: 'aplayermode/pages/ai-coach.html', store: true },
  { file: 'aplayermode/pages/talk-to-an-ai-coach.html', store: true },
  { file: 'index.html', section: /<section aria-labelledby="h-call-coach"[\s\S]*?<\/section>/, store: false },
];

// Wording that tells a reader the coach can be used right now. A hard safety stop on a false
// availability claim, not a judgement of meaning: each pattern is an explicit "now" claim.
const NOW_CLAIMS = [
  /\b(?:talk|speak|chat)\s+(?:to|with)\s+(?:your|an?|the|one of (?:the )?(?:six|6))\s+(?:ai\s+)?coach(?:es)?\s+(?:now|today|right now)\b/i,
  /\b(?:call|talk|speak)\s+(?:now|today)\b/i,
  /\bstart\s+(?:a|your)\s+(?:live\s+)?call\b/i,
  /\bcall\s+(?:your|an?|the)\s+(?:ai\s+)?coach\b/i,
  /\bcall\s+one\s+of\s+(?:the\s+)?(?:six|6)\b/i,
  /\byou\s+can\s+(?:call|talk|speak|see)\b/i,
  /\blets\s+you\s+(?:call|talk|speak|see)\b/i,
  /\b(?:live|available|open)\s+(?:now|today)\b/i,
  /\btap\s+call\b/i,
  /\bon\s+a\s+live\s+call\b/i,
];

// &amp; is decoded last, so "&amp;rsquo;" stays the literal text "&rsquo;" (no double unescaping).
const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&rsquo;|&lsquo;/g, "'").replace(/&ldquo;|&rdquo;/g, '"')
  .replace(/&mdash;/g, '-').replace(/&rarr;/g, '->').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

/** What a reader or crawler gets while the switch is false: templates are inert. */
function renderedSoon(html, section) {
  const head = html.slice(0, html.indexOf('</head>'));
  const metas = [...head.matchAll(/<meta\s+(?:name|property)="(?:description|og:title|og:description|twitter:title|twitter:description)"\s+content="([^"]*)"/g)].map(m => m[1]);
  const title = (head.match(/<title>([^<]*)<\/title>/) || [, ''])[1];
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => m[1]);
  let body = html;
  if (section) {
    const m = html.match(section);
    assert.ok(m, `coach section not found by ${section}`);
    body = m[0];
  }
  const visible = stripTags(removeElements(body, 'template', 'script', 'style'));
  return decode([title, ...metas, ...ld, visible].join(' \n '));
}

function nowClaims(text) {
  return NOW_CLAIMS.map(re => text.match(re)).filter(Boolean).map(m => m[0]);
}

function soonKeys(html) {
  return [...html.matchAll(/data-coach-soon="([^"]+)"/g)].map(m => m[1]);
}
function liveTemplates(html) {
  return [...html.matchAll(/<template data-coach-live="([^"]+)">([\s\S]*?)<\/template>/g)].map(m => ({ key: m[1], html: m[2] }));
}

/** The outer HTML of the element carrying data-coach-soon="key" (matching its own close tag). */
function soonElement(html, key) {
  const open = new RegExp(`<(\\w+)\\b[^>]*data-coach-soon="${key}"[^>]*>`).exec(html);
  if (!open) return null;
  const tag = open[1];
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
  re.lastIndex = open.index;
  let depth = 0, m;
  while ((m = re.exec(html))) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return { start: open.index, end: re.lastIndex };
  }
  throw new Error(`unclosed <${tag}> for ${key}`);
}

/** Run the real aplayermode/coach-switch.js over a page with a minimal DOM stand-in. */
function runSwitch(html, live) {
  const config = read('aplayermode/config.js').replace(/coach: Object\.freeze\(\{ live: (true|false) \}\)/, `coach: Object.freeze({ live: ${live} })`);
  const links = loadLinks(config);
  assert.equal(links.coach.live, live, 'the stand-in config did not take the switch value');
  const ops = [];
  const document = {
    querySelectorAll(sel) {
      assert.equal(sel, 'template[data-coach-live]');
      return liveTemplates(html).map(t => ({
        getAttribute: () => t.key,
        content: { cloneNode: () => ({ html: t.html }) },
        remove: () => ops.push({ kind: 'remove-template', key: t.key }),
      }));
    },
    querySelector(sel) {
      const key = (sel.match(/^\[data-coach-soon="([^"]+)"\]$/) || [])[1];
      assert.ok(key, `unexpected selector ${sel}`);
      if (!soonElement(html, key)) return null;
      return { replaceWith: (frag) => ops.push({ kind: 'swap', key, html: frag.html }) };
    },
  };
  vm.runInNewContext(read('aplayermode/coach-switch.js'), { window: { APM_LINKS: links }, document });
  let out = html;
  for (const op of ops) {
    if (op.kind === 'swap') {
      const el = soonElement(out, op.key);
      out = out.slice(0, el.start) + op.html + out.slice(el.end);
    } else {
      out = out.replace(new RegExp(`<template data-coach-live="${op.key}">[\\s\\S]*?<\\/template>`), '');
    }
  }
  return out;
}

const COMING = /\bcoming soon to the A Player Mode app\b/i;

test('the switch exists, is a boolean, and is live now that voice calls are in the app', () => {
  const links = loadLinks();
  assert.equal(typeof links.coach?.live, 'boolean');
  assert.equal(links.coach.live, true);
});

test('switch false fallback: static coming-soon copy makes no "now" claim', () => {
  for (const s of SURFACES) {
    if (s.file === 'aplayermode/index.html') continue; // Homepage ships live Cindy copy directly now that coach.live is true
    const html = read(s.file);
    const text = renderedSoon(html, s.section);
    // The copy is present; its length is our own prose, so it only warns (no-petty-tests).
    assert.ok(text.trim() !== '', `${s.file}: rendered coach copy is empty`);
    softMin(text.length, 400, `${s.file} rendered coach copy chars`);
    assert.deepEqual(nowClaims(text), [], `${s.file}: says the coach can be used now`);
    assert.match(text, COMING, `${s.file}: does not say the live coach is coming`);
    assert.ok(soonKeys(html).length > 0, `${s.file}: no switchable copy`);
    if (s.store) {
      const scope = s.section ? html.match(s.section)[0] : html;
      assert.match(scope, /data-link="stores\.googlePlay"/, `${s.file}: no store button`);
      assert.match(scope, /data-link="stores\.appStore"/, `${s.file}: no App Store button`);
      assert.match(html, /<script[^>]+src="\/aplayermode\/config\.js"[\s\S]*<script[^>]+src="\/aplayermode\/coach-switch\.js"/, `${s.file}: switch script missing or before config`);
    } else {
      assert.match(html.match(s.section)[0], /href="https:\/\/aplayermode\.com\/ai-coach\/"/, `${s.file}: no link to the coach page`);
      assert.match(html, /<script[^>]+src="\/aplayermode\/config\.js"[\s\S]*<script[^>]+src="\/aplayermode\/coach-switch\.js"/, `${s.file}: switch script missing or before config`);
    }
  }
});

test('llms.txt makes no "use the coach now" claim', () => {
  const coachLines = read('aplayermode/llms.txt').split('\n').filter(l => /ai coach|coaches/i.test(l)).join('\n');
  assert.ok(coachLines.trim() !== '', 'llms.txt coach lines not found');
  softMin(coachLines.length, 200, 'llms.txt coach lines chars');
  assert.deepEqual(nowClaims(coachLines), []);
});

test('every "coming" spot has exactly one live twin, and the live copy never says coming', () => {
  for (const s of SURFACES) {
    if (s.file === 'aplayermode/index.html') continue;
    const html = read(s.file);
    const soon = soonKeys(html).sort();
    const live = liveTemplates(html);
    assert.deepEqual(live.map(t => t.key).sort(), soon, `${s.file}: soon and live copy are not paired`);
    assert.equal(new Set(soon).size, soon.length, `${s.file}: duplicate soon key`);
    for (const t of live) assert.doesNotMatch(decode(stripTags(t.html)), /\bcoming\b|not open yet/i, `${s.file}: live copy "${t.key}" still says coming`);
  }
});

test('the real coach-switch.js: false changes nothing, true leaves no "coming" copy on any page', () => {
  for (const s of SURFACES) {
    const html = read(s.file);
    assert.equal(runSwitch(html, false), html, `${s.file}: switch false changed the page`);
    const flipped = runSwitch(html, true);
    assert.deepEqual(soonKeys(flipped), [], `${s.file}: soon copy left after the flip`);
    assert.equal(liveTemplates(flipped).length, 0, `${s.file}: live templates left after the flip`);
    assert.doesNotMatch(decode(stripTags(removeElements(flipped, 'script', 'style'))), COMING, `${s.file}: still says coming after the flip`);
    assert.match(decode(stripTags(flipped)), /live now in the A Player Mode app/i, `${s.file}: no live copy after the flip`);
  }
});

test('the claim check is not blind: a planted "now" line on a coach page fails it', () => {
  const html = read('aplayermode/pages/ai-coach.html').replace('<h1>', '<p>Talk to your coach now.</p><h1>');
  assert.notDeepEqual(nowClaims(renderedSoon(html)), []);
  const planted = read('index.html').replace('Rather talk it through out loud?', 'Call your coach today');
  assert.notDeepEqual(nowClaims(renderedSoon(planted, SURFACES[3].section)), []);
});
