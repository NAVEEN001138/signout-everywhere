import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fill, isStale, matches, normalise, parseTicks } from '../site/logic.js';

describe('isStale', () => {
  it('warns only after 180 full days', () => {
    assert.equal(isStale('2026-01-01', new Date('2026-06-30T23:59:59Z')), false);
    assert.equal(isStale('2026-01-01', new Date('2026-07-01T00:00:01Z')), true);
  });

  it('treats an unreadable date as old', () => {
    assert.equal(isStale('soon', new Date('2026-01-01T00:00:00Z')), true);
  });
});

describe('matches', () => {
  it('ignores case, spaces and accents', () => {
    assert.equal(matches(normalise('Facebook'), 'face book'), true);
    assert.equal(matches(normalise('Café-App'), 'cafeapp'), true);
    assert.equal(matches(normalise('Steam'), 'epic'), false);
  });

  it('shows everything for an empty search', () => {
    assert.equal(matches(normalise('Steam'), '  '), true);
  });

  it('keeps Hindi vowel signs, which change the word', () => {
    assert.notEqual(normalise('की'), normalise('का'));
  });
});

describe('parseTicks', () => {
  const known = new Set(['steam', 'google']);
  it('keeps known services only', () => {
    assert.deepEqual([...parseTicks('["steam","old-one",5]', known)], ['steam']);
  });
  it('survives damaged storage', () => {
    for (const raw of [null, '', '{', '{"a":1}', 'null', '7']) {
      assert.equal(parseTicks(raw, known).size, 0);
    }
  });
});

describe('fill', () => {
  it('fills known names and leaves others', () => {
    assert.equal(fill('{a} of {b}', { a: 0 }), '0 of {b}');
  });
});
