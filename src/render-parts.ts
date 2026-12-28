import type { Translation } from './i18n.ts';
import { translator } from './i18n.ts';
import type { Evidence, GuidanceLink, HelpPage, PageKind, Service } from './model.ts';

/** The HTML that the page and the extension share. Every value passes through `escapeHtml`. */

export interface PartsInput {
  services: readonly Service[];
  guidance: readonly GuidanceLink[];
  translation: Translation;
  /** Adds the boxes that mark a service as finished. */
  ticks?: boolean;
  /** Opens links in a new tab. A link inside an extension popup does nothing without this. */
  newTab?: boolean;
  /** Extra sites of a service, by id. When set, each entry also lists the sites it belongs to. */
  alsoOn?: Readonly<Record<string, readonly string[]>>;
}

export interface Parts {
  /** Escaped page text. */
  t: (key: string, values?: Record<string, string | number>) => string;
  link: (url: string) => string;
  guidanceList: (ids: readonly string[]) => string;
  /** Every service, in the order in which people should work. */
  serviceGroups: () => string;
}

/** The first group that fits wins. */
const GROUPS: readonly [string, readonly string[]][] = [
  ['email', ['email', 'identity', 'password-manager']],
  ['money', ['money', 'shopping']],
  ['social', ['chat', 'social']],
  ['play', ['gaming', 'streaming']],
  ['work', []],
];
/** The order is the advice: the page tells people to start at the top. */
const GROUP_ORDER = ['email', 'money', 'social', 'work', 'play'];
/** Slack and Notion are used for work first, whatever else they do. */
const WORK_CATEGORIES = ['work', 'developer', 'storage', 'ai'];

const OTHER_PAGES: readonly PageKind[] = ['password', 'twoStep', 'connectedApps', 'accessTokens'];

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => ESCAPES[character] ?? character);
}

/** Picks the first group that fits, so each service appears exactly once. */
export function groupOf(service: Service): string {
  const has = (wanted: readonly string[]): boolean =>
    service.categories.some((category) => wanted.includes(category));
  for (const [group, categories] of GROUPS) {
    if (group === 'social' && has(['work'])) continue;
    if (has(categories)) return group;
  }
  if (!has(WORK_CATEGORIES)) throw new Error(`${service.id}: no page group for its categories`);
  return 'work';
}

function list(items: readonly string[], tag: 'ol' | 'ul'): string {
  return `<${tag}>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</${tag}>`;
}

/** Prepares the shared parts for one language. The same input always gives the same text. */
export function createParts(options: PartsInput): Parts {
  const { services, guidance, translation } = options;
  const text = translator(translation);
  const t: Parts['t'] = (key, values) => escapeHtml(text(key, values));

  /** A link whose text is the real address, so the reader can see where it goes. */
  const link = (url: string): string => {
    const { host, pathname, search, hash } = new URL(url);
    const path = pathname === '/' && !search && !hash ? '' : `${pathname}${search}${hash}`;
    // Let a long address wrap after a slash, so that it stays readable on a phone.
    const shown = escapeHtml(host + path).replaceAll('/', '/<wbr>');
    return `<a href="${escapeHtml(url)}"${options.newTab ? ' target="_blank"' : ''} rel="noopener noreferrer">${shown}</a>`;
  };

  const source = (evidence: Evidence): string => {
    const links = [evidence.source, ...(evidence.alsoSee ?? [])].map(link).join(', ');
    // The date goes in as HTML, so split the sentence instead of escaping the tag.
    const [before = '', after = ''] = text('checked', { date: '\n' }).split('\n');
    const date = escapeHtml(evidence.checked);
    const time = `${escapeHtml(before)}<time datetime="${date}">${date}</time>${escapeHtml(after)}`;
    return `<p class="source">${t('source')}: ${links} (${time})</p>`;
  };

  const steps = (label: string, items: readonly string[] | undefined): string =>
    items ? `<p>${t(label)}:</p>${list(items, 'ol')}` : '';

  const helpPage = (kind: PageKind, page: HelpPage | undefined): string => {
    if (!page) return '';
    return [
      `<h4>${t(`page_${kind}`)}</h4>`,
      page.note ? `<p>${escapeHtml(page.note)}</p>` : '',
      page.url ? `<p>${t('openPage')} ${link(page.url)}</p>` : '',
      page.steps ? list(page.steps, 'ol') : '',
      source(page.evidence),
    ].join('');
  };

  const limits = (service: Service): string => {
    const found = service.signOutEverywhere.limits;
    if (!found) return '';
    const rows = found.map(
      (limit) =>
        `<li>${escapeHtml(limit.text)}${limit.evidence ? source(limit.evidence) : ''}</li>`,
    );
    return `<h4>${t('limitsHeading')}</h4><ul>${rows.join('')}</ul>`;
  };

  const serviceItem = (service: Service): string => {
    const { signOutEverywhere: out, passwordChange, pages } = service;
    const search = [service.name, service.covers, ...service.domains].join(' ');
    const tick = `<label class="tick needs-js"><input type="checkbox" autocomplete="off" aria-label="${t('doneLabel', { service: service.name })}"></label>\n`;
    const sites = [...service.domains, ...(options.alsoOn?.[service.id] ?? [])].join(' ');
    return `<li class="service" data-service="${service.id}"${options.alsoOn ? ` data-sites="${escapeHtml(sites)}"` : ''} data-search="${escapeHtml(search)}">
${options.ticks ? tick : ''}<details><summary><span class="name">${escapeHtml(service.name)}</span> <span class="badge ${out.support}">${t(`support_${out.support}`)}</span></summary>
<div class="body"><p>${escapeHtml(out.summary)}</p>
<p class="small">${t('covers')}: ${escapeHtml(service.covers)}</p>
<h4>${t('signOutHeading')}</h4>
${out.reason ? `<p>${t('reason')} ${escapeHtml(out.reason)}</p>` : ''}${out.url ? `<p>${t('openPage')} ${link(out.url)}</p>` : ''}${steps('stepsWeb', out.web)}${steps('stepsApp', out.app)}${source(out.evidence)}
${limits(service)}${helpPage('recovery', pages.recovery)}
<h4>${t('passwordHeading')}</h4>
<p>${t(`password_${passwordChange.signsOutOthers}`)}${passwordChange.note ? ` ${escapeHtml(passwordChange.note)}` : ''}</p>${source(passwordChange.evidence)}
${OTHER_PAGES.map((kind) => helpPage(kind, pages[kind])).join('')}
<p class="small">${t(`method_${out.evidence.method}`)}</p></div></details></li>`;
  };

  const group = (id: string): string => {
    const members = services
      .filter((service) => groupOf(service) === id)
      .sort((a, b) => a.name.localeCompare(b.name, 'en'));
    if (members.length === 0) return '';
    return `<section class="group"><h3>${t(`group_${id}`)}</h3><ul class="services">
${members.map(serviceItem).join('\n')}
</ul></section>`;
  };

  const guidanceList = (ids: readonly string[]): string => {
    const rows = ids.map((id) => {
      const found = guidance.find((entry) => entry.id === id);
      if (!found) throw new Error(`data/guidance.json has no link with the id "${id}"`);
      const facts = [
        found.region ? t(`region_${found.region}`) : '',
        found.phone ? t('phone', { phone: found.phone }) : '',
      ].filter(Boolean);
      const suffix = facts.length > 0 ? ` (${facts.join(', ')})` : '';
      return `<li>${escapeHtml(found.name)}${suffix}: ${link(found.url)}</li>`;
    });
    return `<ul>${rows.join('')}</ul>`;
  };

  const serviceGroups = (): string => GROUP_ORDER.map(group).join('\n');

  return { t, link, guidanceList, serviceGroups };
}
