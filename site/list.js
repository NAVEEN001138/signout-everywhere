import { fill, isStale, matches, normalise, STALE_AFTER_DAYS } from './logic.js';

/** The list of services: what the page and the browser extension do in the same way. */

/** @typedef {{ id: string, element: HTMLElement, details: HTMLDetailsElement, text: string }} ServiceItem */

/**
 * @template {Element} T
 * @param {string} selector
 * @param {new () => T} type
 * @param {ParentNode} [root]
 * @returns {T}
 */
export function find(selector, type, root = document) {
  const element = root.querySelector(selector);
  if (!(element instanceof type)) throw new Error(`The page has no ${selector}`);
  return element;
}

/** @returns {ServiceItem[]} */
export function readServices() {
  return [...document.querySelectorAll('[data-service]')].map((element) => ({
    id: element.getAttribute('data-service') ?? '',
    element: /** @type {HTMLElement} */ (element),
    details: find('details', HTMLDetailsElement, element),
    text: normalise(element.getAttribute('data-search') ?? ''),
  }));
}

/**
 * @param {readonly ServiceItem[]} items
 * @param {string} message
 */
export function warnAboutOldChecks(items, message) {
  const now = new Date();
  for (const { element } of items) {
    const isOld = [...element.querySelectorAll('time')].some((time) => isStale(time.dateTime, now));
    if (!isOld) continue;
    const warning = document.createElement('p');
    warning.className = 'stale';
    warning.textContent = fill(message, { days: STALE_AFTER_DAYS });
    find('.body', HTMLElement, element).prepend(warning);
  }
}

/**
 * @param {readonly ServiceItem[]} items
 * @param {string} countMessage
 */
export function setUpSearch(items, countMessage) {
  const input = find('#search', HTMLInputElement);
  const count = find('#count', HTMLElement);
  const none = find('#none', HTMLElement);
  const groups = [...document.querySelectorAll('.group')];

  const update = () => {
    let shown = 0;
    for (const { element, text } of items) {
      const isMatch = matches(text, input.value);
      element.hidden = !isMatch;
      if (isMatch) shown += 1;
    }
    for (const group of groups) {
      if (group instanceof HTMLElement) {
        group.hidden = !group.querySelector('[data-service]:not([hidden])');
      }
    }
    count.textContent = fill(countMessage, { shown, total: items.length });
    none.hidden = shown > 0;
  };
  input.addEventListener('input', update);
  update();
}
