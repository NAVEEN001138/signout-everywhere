/** Pure helpers for the page. They touch no browser API, so the tests can run them in Node. */

export const STALE_AFTER_DAYS = 180;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * True when a YYYY-MM-DD date is more than 180 days before `now`, or cannot be read.
 * @param {string} checked
 * @param {Date} now
 */
export function isStale(checked, now) {
  const time = Date.parse(`${checked}T00:00:00Z`);
  return Number.isNaN(time) || now.getTime() - time > (STALE_AFTER_DAYS + 1) * DAY_MS;
}

/**
 * Lower-cases text and drops accents and spacing, so "face book" finds "Facebook".
 * Only Latin accents are dropped: in Hindi the same signs are part of the word.
 * @param {string} text
 */
export function normalise(text) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\s._-]+/g, '');
}

/**
 * @param {string} haystack Text that `normalise` has already cleaned.
 * @param {string} query What the person typed.
 */
export function matches(haystack, query) {
  return haystack.includes(normalise(query));
}

/**
 * Reads saved ticks. Anything unexpected in storage is ignored.
 * @param {string | null} raw
 * @param {ReadonlySet<string>} known
 * @returns {Set<string>}
 */
export function parseTicks(raw, known) {
  try {
    const value = JSON.parse(raw ?? '[]');
    return new Set(Array.isArray(value) ? value.filter((id) => known.has(id)) : []);
  } catch {
    return new Set();
  }
}

/**
 * Fills {name} placeholders.
 * @param {string} template
 * @param {Record<string, string | number>} values
 */
export function fill(template, values) {
  return template.replace(/\{(\w+)\}/g, (whole, key) => String(values[key] ?? whole));
}
