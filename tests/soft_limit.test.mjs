// The soft-limit helper (no-petty-tests): a size or count of our own text warns, never fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { softMax, softMin } from '../scripts/lib/soft_limit.mjs';

function capture(fn) {
  const real = console.warn;
  const lines = [];
  console.warn = (...a) => lines.push(a.join(' '));
  try { return { result: fn(), lines }; } finally { console.warn = real; }
}

test('softMax: quiet well inside, warns within 10% and past the limit, never throws', () => {
  assert.deepEqual(capture(() => softMax(89, 100, 'x')), { result: false, lines: [] });
  for (const v of [90, 100, 101, 10_000]) {
    const { result, lines } = capture(() => softMax(v, 100, 'x'));
    assert.equal(result, true, `${v} warns`);
    assert.equal(lines.length, 1);
    assert.match(lines[0], /^SOFT LIMIT x: /);
  }
});

test('softMin: quiet well inside, warns within 10% and below the floor, never throws', () => {
  assert.deepEqual(capture(() => softMin(111, 100, 'y')), { result: false, lines: [] });
  for (const v of [110, 100, 99, 0]) {
    const { result, lines } = capture(() => softMin(v, 100, 'y'));
    assert.equal(result, true, `${v} warns`);
    assert.equal(lines.length, 1);
  }
});

test('a value that cannot be measured warns, never passes quietly and never throws', () => {
  for (const v of [undefined, null, NaN, Infinity, '12']) {
    assert.equal(capture(() => softMax(v, 100, 'z')).result, true, `softMax ${String(v)}`);
    assert.equal(capture(() => softMin(v, 100, 'z')).result, true, `softMin ${String(v)}`);
  }
});
