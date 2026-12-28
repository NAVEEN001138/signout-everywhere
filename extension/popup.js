import { find, readServices, setUpSearch, warnAboutOldChecks } from './list.js';
import { fill } from './logic.js';
import { findService, websiteHost } from './match.js';

/** Puts the service of the current tab first. Without a match, the popup is a list to search. */

const messages = find('#messages', HTMLElement).dataset;
const items = readServices();

/** The address is readable only because the person clicked the icon on this tab (`activeTab`). */
async function currentHost() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return websiteHost(tab?.url);
  } catch {
    return null;
  }
}

/** @param {string} text */
function showNote(text) {
  const note = find('#note', HTMLElement);
  note.textContent = text;
  note.hidden = false;
}

/** @param {string} host */
function showCurrent(host) {
  const services = items.map(({ id, element }) => ({
    id,
    sites: (element.dataset.sites ?? '').split(' '),
  }));
  const id = findService(host, services);
  const item = items.find((entry) => entry.id === id);
  if (!item) {
    showNote(fill(messages.notListed ?? '', { site: host }));
    return;
  }
  const section = find('#here', HTMLElement);
  find('h2', HTMLElement, section).textContent = fill(messages.here ?? '', { site: host });
  find('ul', HTMLElement, section).append(item.element);
  item.details.open = true;
}

const host = await currentHost();
if (host) showCurrent(host);
// A browser hides the address when the icon was clicked just before the page changed.
else showNote(messages.noWebsite ?? '');
warnAboutOldChecks(items, messages.stale ?? '');
// Runs last: it also hides the parts that are empty, such as "You are on" without a match.
setUpSearch(items, messages.count ?? '');
