import { fill, isStale, matches, normalise, parseTicks, STALE_AFTER_DAYS } from './logic.js';

/** Adds search, ticks and age warnings. Without this file the page is still fully readable. */

const STORAGE_KEY = 'signout-everywhere:done';
const CACHE_PREFIX = 'signout-everywhere-';

/**
 * @template {Element} T
 * @param {string} selector
 * @param {new () => T} type
 * @param {ParentNode} [root]
 * @returns {T}
 */
function find(selector, type, root = document) {
  const element = root.querySelector(selector);
  if (!(element instanceof type)) throw new Error(`The page has no ${selector}`);
  return element;
}

const messages = find('#messages', HTMLElement).dataset;
const status = find('#status', HTMLElement);
const items = [...document.querySelectorAll('[data-service]')].map((element) => {
  const id = element.getAttribute('data-service') ?? '';
  return {
    id,
    element: /** @type {HTMLElement} */ (element),
    box: find('input', HTMLInputElement, element),
    details: find('details', HTMLDetailsElement, element),
    text: normalise(element.getAttribute('data-search') ?? ''),
  };
});
const knownIds = new Set(items.map((item) => item.id));

/** Private windows can refuse storage, so every use is guarded. */
const storage = {
  read() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  },
  /** @param {Set<string>} ids */
  write(ids) {
    try {
      if (ids.size === 0) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids].sort()));
      return true;
    } catch {
      return false;
    }
  },
};

function warnAboutOldChecks() {
  const now = new Date();
  for (const { element } of items) {
    const isOld = [...element.querySelectorAll('time')].some((time) => isStale(time.dateTime, now));
    if (!isOld) continue;
    const warning = document.createElement('p');
    warning.className = 'stale';
    warning.textContent = fill(messages.stale ?? '', { days: STALE_AFTER_DAYS });
    find('.body', HTMLElement, element).prepend(warning);
  }
}

function setUpSearch() {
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
    count.textContent = fill(messages.count ?? '', { shown, total: items.length });
    none.hidden = shown > 0;
  };
  input.addEventListener('input', update);
  update();
}

function setUpTicks() {
  const progress = find('#progress', HTMLElement);
  let done = parseTicks(storage.read(), knownIds);

  const render = () => {
    for (const { id, element, box } of items) {
      box.checked = done.has(id);
      element.classList.toggle('done', done.has(id));
    }
    progress.textContent = fill(messages.progress ?? '', { done: done.size, total: items.length });
  };
  for (const { id, box } of items) {
    box.addEventListener('change', () => {
      if (box.checked) done.add(id);
      else done.delete(id);
      if (!storage.write(done)) status.textContent = messages.storageOff ?? '';
      render();
    });
  }
  find('#erase', HTMLButtonElement).addEventListener('click', async () => {
    done = new Set();
    storage.write(done);
    render();
    await eraseOfflineCopy();
    status.textContent = messages.erased ?? '';
  });
  // Keep two open tabs in step, so an erase in one is not undone by the other.
  addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    done = parseTicks(storage.read(), knownIds);
    render();
  });
  render();
}

async function eraseOfflineCopy() {
  if ('serviceWorker' in navigator) {
    const registration = await navigator.serviceWorker.getRegistration();
    await registration?.unregister();
  }
  if ('caches' in globalThis) {
    const names = (await caches.keys()).filter((name) => name.startsWith(CACHE_PREFIX));
    await Promise.all(names.map((name) => caches.delete(name)));
  }
}

/** Opens every visible entry while printing, then puts each one back as it was. */
function setUpPrinting() {
  /** @type {HTMLDetailsElement[]} */
  let opened = [];
  addEventListener('beforeprint', () => {
    opened = items.filter((item) => !item.details.open).map((item) => item.details);
    for (const details of opened) details.open = true;
  });
  addEventListener('afterprint', () => {
    for (const details of opened) details.open = false;
  });
}

warnAboutOldChecks();
setUpSearch();
setUpTicks();
setUpPrinting();
document.documentElement.classList.add('js');

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // The page works without the offline copy, so a failure here is not shown to the reader.
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
