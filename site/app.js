import { find, readServices, setUpSearch, warnAboutOldChecks } from './list.js';
import { fill, parseTicks } from './logic.js';

/** Adds search, ticks and age warnings. Without this file the page is still fully readable. */

const STORAGE_KEY = 'signout-everywhere:done';
const CACHE_PREFIX = 'signout-everywhere-';

const messages = find('#messages', HTMLElement).dataset;
const status = find('#status', HTMLElement);
const items = readServices().map((service) => ({
  ...service,
  box: find('input', HTMLInputElement, service.element),
}));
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

warnAboutOldChecks(items, messages.stale ?? '');
setUpSearch(items, messages.count ?? '');
setUpTicks();
setUpPrinting();
document.documentElement.classList.add('js');

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // The page works without the offline copy, so a failure here is not shown to the reader.
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
