// A page that names Cindy carries the fictional-character line (scripts/validators/ no_tv_show_references,
// tests/no_tv_show_references.test.mjs). The Search Loop builds a page's "related" links from the target's title,
// so a question page can name her through the /ai-coach/ link ("Meet Cindy Mercer, ...") with no line, and the
// daily bot commit then turns main red (15 Dec 2026, coach-call-ai). This adds the line before </main> on any
// question page that names Cindy without it. It only adds; a page that already has it is left byte for byte.
// Usage: node scripts/aplayermode/ensure_cindy_line.mjs [dir]   (default aplayermode/questions)
import fs from 'node:fs';
import path from 'node:path';

export const CINDY_LINE = 'Cindy Mercer is a fictional, AI-generated character. Any resemblance to any real person, or to any character in film or television, is coincidental.';

/** The page with the line added before </main>; unchanged when she is not named or the line is there. Throws when it cannot place it. */
export function withCindyLine(html) {
  if (!html.includes('Cindy') || html.includes(CINDY_LINE)) return html;
  const i = html.lastIndexOf('</main>');
  if (i < 0) throw new Error('CINDY_LINE_NO_PLACE: names Cindy but has no </main> to put the line in');
  return `${html.slice(0, i)}<p>${CINDY_LINE}</p>\n${html.slice(i)}`;
}

function* pages(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) yield* pages(full);
    else if (e.name.endsWith('.html')) yield full;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2] ?? 'aplayermode/questions';
  let changed = 0;
  for (const f of pages(dir)) {
    const before = fs.readFileSync(f, 'utf8');
    const after = withCindyLine(before);
    if (after !== before) { fs.writeFileSync(f, after); changed += 1; console.log(`[cindy-line] added to ${f}`); }
  }
  console.log(`[cindy-line] ${changed} page(s) changed`);
}
