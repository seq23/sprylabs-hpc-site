'use strict';
/**
 * The one source of the $49 manual's refund words (counsel panel 22 Dec 2026,
 * ~/Work/tasks/panel-coach-manual-refund-2026-12-22.md).
 *
 * stamp() runs at publish time (scripts/assemble_pages_output.js), so every
 * page with a buy link carries the line, including pages a generator writes
 * tomorrow. The FAQ and /legal copies are written by hand in their pages;
 * tests/refund_words.test.mjs fails when one drifts from these strings.
 */
const { stripTags } = require('./html_text.mjs');

const SENTENCE = 'All sales are final, except where the law gives you a right to cancel.';
const INSIDE_URL = 'https://billionairehighperformancecoach.com/#inside';
const BUTTON_LINE_TEXT = `${SENTENCE} Take a look inside first.`;
const BUTTON_LINE_HTML = `${SENTENCE} <a href="${INSIDE_URL}" style="color:inherit;text-decoration:underline">Take a look inside</a> first.`;
const BROKEN_FILE = 'If your file does not open, or is not what we described, contact Spry Labs through Gumroad and we will send a working copy. If we cannot, we will refund you.';
const FAQ_ANSWER = `${SENTENCE} The PDF arrives the moment you pay, so please look at the sample pages first. ${BROKEN_FILE}`;
const LEGAL_REFUNDS = `${SENTENCE} ${BROKEN_FILE} Nothing here limits your rights under the law where you live. You can ask us for a written copy of this policy.`;

const PARAGRAPH = `<p class="refund-line" style="flex-basis:100%;width:100%;margin:8px 0;font-size:14px;line-height:1.45">${BUTTON_LINE_HTML}</p>`;
const BUY_LINK = /<a\s[^<>]*href="https:\/\/[a-z0-9.]*gumroad\.com\/l\/billionaire-high-performance-coach[^"]*"[^<>]*>/gi;
const ROW_CLASS = /cta|btn-row|buy-row|actions/;
// How close (in characters of HTML) a page's own copy of the sentence counts as
// already being beside the button.
const BESIDE = 800;

// Script bodies are blanked, not removed, so positions still match the page. `</script >` closes too.
const visible = (html) => html.replace(/<script\b[^>]*>[\s\S]*?<\/script\b[^>]*>/gi, (s) => ' '.repeat(s.length));
const hasSentence = (html) => html.toLowerCase().includes(SENTENCE.slice(0, -1).toLowerCase());

/** The innermost element of `tag` still open at `at`, as { start, open }. */
function openElement(html, tag, at) {
  const stack = [];
  const re = new RegExp(`<${tag}(?=[\\s>])[^<>]*>|</${tag}>`, 'gi');
  for (let m = re.exec(html); m && m.index < at; m = re.exec(html)) {
    if (m[0][1] === '/') stack.pop();
    else stack.push({ start: m.index, open: m[0] });
  }
  return stack.pop() || null;
}

/** Where the element of `tag` opened at `start` ends (just after its close tag). */
function closeOf(html, tag, start) {
  const re = new RegExp(`<${tag}(?=[\\s>])|</${tag}>`, 'gi');
  re.lastIndex = start;
  let depth = 0;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    depth += m[0][1] === '/' ? -1 : 1;
    if (depth === 0) return m.index + m[0].length;
  }
  return -1;
}

/** Put the line beside each priced button (every buy button on the download page). */
function besideButtons(html, everyButton) {
  const text = visible(html);
  const at = new Set();
  for (const m of text.matchAll(BUY_LINK)) {
    const end = text.indexOf('</a>', m.index);
    if (end < 0) continue;
    const label = stripTags(text.slice(m.index + m[0].length, end), '');
    if (!everyButton && !label.includes('$49')) continue;
    if (hasSentence(text.slice(Math.max(0, m.index - BESIDE), end + BESIDE))) continue;
    let after = end + 4;
    const paragraph = openElement(text, 'p', m.index);
    const row = openElement(text, 'div', m.index);
    if (paragraph) after = closeOf(text, 'p', paragraph.start);
    else if (row && ROW_CLASS.test((row.open.match(/class="([^"]*)"/) || [])[1] || '')) after = closeOf(text, 'div', row.start);
    at.add(after < 0 ? end + 4 : after);
  }
  return [...at].sort((a, b) => b - a).reduce((out, i) => out.slice(0, i) + PARAGRAPH + out.slice(i), html);
}

/** Put the line in the footer of a page that sells, once. */
function inFooter(html) {
  const start = html.toLowerCase().lastIndexOf('<footer');
  if (start >= 0 && hasSentence(html.slice(start))) return html;
  const checkout = html.indexOf('<p class="footer__checkout">');
  if (checkout >= 0) {
    const close = html.indexOf('</p>', checkout);
    return `${html.slice(0, close)} ${BUTTON_LINE_HTML}${html.slice(close)}`;
  }
  let end = html.lastIndexOf('</footer>');
  if (end < 0) end = html.lastIndexOf('</body>');
  if (end < 0) end = html.length;
  return html.slice(0, end) + PARAGRAPH + html.slice(end);
}

// aplayermode/ pages are served on aplayermode.com, another of our domains, so
// there the link carries nofollow (owner, 24 Dec 2026). On the coach domain it
// is an internal link and stays followed.
const OTHER_DOMAIN_LINE_HTML = BUTTON_LINE_HTML.replace('<a ', '<a rel="nofollow" ');

/** `rel` is the page's path inside the published site. */
function stamp(html, rel) {
  if (!new RegExp(BUY_LINK.source, 'i').test(visible(html))) return html;
  const out = inFooter(besideButtons(html, rel === 'download.html'));
  return rel.startsWith('aplayermode/') ? out.split(BUTTON_LINE_HTML).join(OTHER_DOMAIN_LINE_HTML) : out;
}

module.exports = { SENTENCE, INSIDE_URL, BUTTON_LINE_TEXT, BUTTON_LINE_HTML, FAQ_ANSWER, LEGAL_REFUNDS, BUY_LINK, stamp };
