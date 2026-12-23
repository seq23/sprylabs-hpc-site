// A priced buy button must be readable on the narrowest phone (320 px): the
// whole label inside the screen and the button, in a colour that can be read.
// Real page, real stylesheet, real browser.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('@playwright/test');
const { excluded } = require('../scripts/lib/published_surface.cjs');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const BUY = /<a\s[^<>]*gumroad\.com\/l\/billionaire-high-performance-coach[^<>]*>([\s\S]*?)<\/a>/g;

const pages = [];
(function walk(dir, depth) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (depth === 0 && excluded(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, depth + 1);
    else if (e.name.endsWith('.html') && [...fs.readFileSync(full, 'utf8').matchAll(BUY)].some((m) => m[1].includes('$49'))) pages.push(path.relative(root, full));
  }
})(root, 0);

/** aplayermode.com serves its pages from aplayermode/, so its assets live there. */
function fileFor(url) {
  const p = decodeURIComponent(url.split('?')[0]).replace(/^\//, '');
  for (const rel of [p, path.join('aplayermode', p)]) {
    const file = path.resolve(root, rel);
    if (!file.startsWith(root + path.sep)) continue;
    if (fs.existsSync(file) && fs.statSync(file).isFile()) return file;
  }
  return undefined;
}

function contrast(a, b) {
  const lum = (rgb) => rgb.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('every $49 buy button reads whole on a 320 px phone', async (t) => {
  const server = http.createServer((req, res) => {
    const file = fileFor(req.url);
    if (!file) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(fs.readFileSync(file));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ channel: 'chrome' });
  t.after(async () => { await browser.close(); server.close(); });
  const context = await browser.newContext({ viewport: { width: 320, height: 700 } });
  await context.route((url) => url.hostname !== '127.0.0.1', (route) => route.abort());

  const bad = [];
  let measured = 0;
  let contrasted = 0;
  const sizes = [];
  for (const rel of pages) {
    const page = await context.newPage();
    await page.goto(base + rel);
    const buttons = await page.$$eval('a[href*="gumroad.com/l/billionaire-high-performance-coach"]', (links) => links
      .filter((a) => a.textContent.includes('$49') && a.getClientRects().length)
      .map((a) => {
        const range = document.createRange();
        range.selectNodeContents(a);
        const rects = [...range.getClientRects()];
        const box = a.getBoundingClientRect();
        let surface = a;
        while (surface && getComputedStyle(surface).backgroundColor === 'rgba(0, 0, 0, 0)' && getComputedStyle(surface).backgroundImage === 'none') surface = surface.parentElement;
        const style = getComputedStyle(a);
        // every colour the label can sit on: the flat colour, or each gradient stop
        const paint = surface ? getComputedStyle(surface) : null;
        const backs = !paint ? [] : (paint.backgroundImage === 'none' ? [paint.backgroundColor] : paint.backgroundImage.match(/rgba?\([^)]*\)/g) || [])
          .map((c) => c.match(/[\d.]+/g).map(Number))
          .filter((c) => c.length === 3 || c[3] > 0.5)
          .map((c) => c.slice(0, 3));
        return {
          label: a.textContent.trim(),
          left: Math.min(box.left, ...rects.map((r) => r.left)),
          right: Math.max(box.right, ...rects.map((r) => r.right)),
          clipped: a.scrollWidth > a.clientWidth + 1 && style.display !== 'inline',
          colour: style.color,
          backs,
        };
      }));
    for (const b of buttons) {
      measured += 1;
      sizes.push(`${rel} ${Math.round(b.left)}-${Math.round(b.right)} ${b.colour} ${JSON.stringify(b.backs)}`);
      if (b.left < -0.5 || b.right > 320.5 || b.clipped) bad.push(`${rel}: "${b.label}" spans ${Math.round(b.left)} to ${Math.round(b.right)}`);
      const rgb = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
      if (rel !== 'download.html') continue;
      contrasted += 1;
      const ratio = Math.min(...b.backs.map((back) => contrast(rgb(b.colour), back)));
      if (ratio < 4.5) bad.push(`${rel}: "${b.label}" ${b.colour} contrast ${ratio.toFixed(1)}`);
    }
    await page.close();
  }
  assert.ok(pages.includes('download.html') && measured >= 20, `measured only ${measured} buttons on ${pages.length} pages`);
  if (process.env.SHOW_BUTTONS) console.log(sizes.join('\n'));
  assert.ok(contrasted > 0, 'no download button had its colour checked');
  assert.deepEqual(bad, []);
});

test('no comparison table is clipped on a 320 or 390 px phone', async (t) => {
  const server = http.createServer((req, res) => {
    const file = fileFor(req.url);
    if (!file) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(fs.readFileSync(file));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const browser = await chromium.launch({ channel: 'chrome' });
  t.after(async () => { await browser.close(); server.close(); });
  const context = await browser.newContext();
  await context.route((url) => url.hostname !== '127.0.0.1', (route) => route.abort());
  const page = await context.newPage();
  // The page hides sideways overflow, so a table that is too wide is cut off, not scrolled.
  const clipped = [];
  let tables = 0;
  for (const name of ['betterup', 'coachhub', 'culture-amp', 'hone', 'torch']) {
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 700 });
      await page.goto(`http://127.0.0.1:${server.address().port}/comparisons/bhpc-vs-${name}.html`);
      const rights = await page.$$eval('table', (all) => all.map((table) => table.getBoundingClientRect().right));
      tables += rights.length;
      clipped.push(...rights.filter((right) => right > width).map((right) => `${name} at ${width}: table ends at ${Math.round(right)}`));
    }
  }
  assert.ok(tables >= 10, `only ${tables} tables measured`);
  assert.deepEqual(clipped, []);
});
