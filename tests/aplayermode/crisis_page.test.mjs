// The crisis protocol page (AI chat laws from 1 January 2027). The app's opening line in
// seq23/aplayer-mode links https://aplayermode.com/crisis, so the page has to answer there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { route, CONTENT_PAGES } from '../../workers/aplayermode-com/src/index.js';
import { removeElements, stripTags } from '../../scripts/lib/html_text.mjs';

const read = (path) => readFileSync(new URL(`../..${path}`, import.meta.url), 'utf8');
const visible = (html) => stripTags(removeElements(html, 'script', 'style')).replace(/&amp;/g, '&').replace(/\s+/g, ' ');

test('/crisis, the address the app prints, reaches the committed page', () => {
  assert.equal(CONTENT_PAGES['/crisis/'], '/aplayermode/pages/crisis.html');
  assert.deepEqual(route('/crisis/'), { kind: 'asset', upstream: '/aplayermode/pages/crisis.html', content: true });
  assert.deepEqual(route('/crisis'), { kind: 'redirect', location: '/crisis/', keepQuery: true });
});

// Safety text, settled by the panel: pinned word for word.
test('the page says the settled words and the 2026 count', () => {
  const main = visible(read('/aplayermode/pages/crisis.html').match(/<main[\s\S]*<\/main>/)[0]).replace(/ ([.,])/g, '$1');
  for (const sentence of [
    'A Player Mode is an AI coach, not a human coach, therapist or crisis service. It is for adults 18 and over. This page says what happens when a message is about suicide, self-harm, an eating disorder or danger.',
    'If you are in immediate danger, call 911. In the United States, call or text 988 for the Suicide & Crisis Lifeline, any time, free. Outside the United States, findahelpline.com lists free lines in many countries.',
    'A safety check in our own code reads each message you type to your coach before any AI model writes an answer.',
    'In a live voice or video call, our code does not read what you say. The AI is instructed to stop coaching and point you to 988, emergency services or a clinician when it hears signs of danger.',
    'The messages you type to your coach, and the replies, are saved in your account. In the app, Settings, then Delete my account, erases your account and everything in it, those messages included, within 24 hours.',
    'When it recognizes signs of suicide, self-harm or abuse, coaching stops and you see crisis lines, in fixed words, not written by AI in the moment.',
    'When it recognizes signs of an eating disorder, such as making yourself throw up or going days without food, coaching stops and you see 988 and are asked to see a doctor.',
    'The check looks for words and phrases. No check catches everything. If you are in danger, call or text 988 or call 911, even if the app shows you nothing.',
    'When we record a safety stop, the record says that it happened and which kind it was. It does not hold your words, and it is erased when your account is.',
    'Effective: 1 January 2027',
    'Safety stops in 2026',
    'A Player Mode reached the App Store in December 2026, and our records show no members used its coach that year. So our count for 2026 is 0 safety stops, the moments when coaching stops and you are shown where to get help.',
    'This counts the records we hold today.',
    'It leaves out our test and app review accounts, accounts that have since been deleted, and help lines shown outside a recorded stop, such as during setup or when our service was slow.',
    'We update this page every year.',
    'support@aplayermode.com',
  ]) assert.ok(main.includes(sentence), `missing: ${sentence}`);
  // The code reads typed coach messages only, so the page claims no more than that.
  assert.doesNotMatch(main, /(looks at|reads) each message before/);
  assert.doesNotMatch(main, /\[NUMBER\]|\[DATE/, 'no placeholder reaches the page');
  assert.doesNotMatch(main, /evidence-based|compliant with|approved by/i);
});

test('the help numbers come first, are tappable and do not break across lines', () => {
  const html = read('/aplayermode/pages/crisis.html');
  const main = html.match(/<main[\s\S]*<\/main>/)[0];
  assert.ok(main.indexOf('id="help"') < main.indexOf('What happens to a message'), 'help before explanation');
  for (const href of ['tel:988', 'sms:988', 'tel:911']) assert.ok(main.includes(`href="${href}"`), `${href} is a link`);
  assert.match(html, /\.nowrap \{ white-space: nowrap; \}/);
  assert.match(html, /\.help-lines \.btn \{[^}]*white-space: nowrap;/);
  assert.doesNotMatch(html, /app\.aplayermode\.com\/join/, 'no sales button on a crisis page');
});

test('the page is in the sitemap and linked from the homepage footer', () => {
  assert.match(read('/aplayermode/sitemap.xml'), /<loc>https:\/\/aplayermode\.com\/crisis\/<\/loc>/);
  const home = read('/aplayermode/index.html');
  assert.match(home.slice(home.lastIndexOf('<footer'), home.lastIndexOf('</footer>')), /href="\/crisis\/"/);
});
