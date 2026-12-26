import { datasetDate } from './dataset.ts';
import type { Translation } from './i18n.ts';
import { translator } from './i18n.ts';
import type { Evidence, GuidanceLink, HelpPage, PageKind, Service } from './model.ts';

/** Turns the data into one static page. Every value passes through `escapeHtml`. */

export interface PageInput {
  services: readonly Service[];
  guidance: readonly GuidanceLink[];
  translation: Translation;
  version: string;
  /** Where readers report a bad link. Null when this copy has no such address. */
  reportUrl: string | null;
}

/** The page may load only its own files, send nothing, and post no form. */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

/** The order is the advice: the page tells people to start at the top. */
const GROUPS: readonly [string, readonly string[]][] = [
  ['email', ['email', 'identity', 'password-manager']],
  ['money', ['money', 'shopping']],
  ['social', ['chat', 'social']],
  ['play', ['gaming', 'streaming']],
  ['work', []],
];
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

/** A link whose text is the real address, so the reader can see where it goes. */
function link(url: string): string {
  const { host, pathname, search, hash } = new URL(url);
  const path = pathname === '/' && !search && !hash ? '' : `${pathname}${search}${hash}`;
  // Let a long address wrap after a slash, so that it stays readable on a phone.
  const text = escapeHtml(host + path).replaceAll('/', '/<wbr>');
  return `<a href="${escapeHtml(url)}" rel="noopener noreferrer">${text}</a>`;
}

function list(items: readonly string[], tag: 'ol' | 'ul'): string {
  return `<${tag}>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</${tag}>`;
}

/** Renders one page in one language. The same input always gives the same text. */
export function renderPage(input: PageInput): string {
  const { services, guidance, translation, version, reportUrl } = input;
  const { code, direction, status } = translation.language;
  const text = translator(translation);
  const t = (key: string, values?: Record<string, string | number>): string =>
    escapeHtml(text(key, values));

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
    return `<li class="service" data-service="${service.id}" data-search="${escapeHtml(search)}">
<label class="tick needs-js"><input type="checkbox" autocomplete="off" aria-label="${t('doneLabel', { service: service.name })}"></label>
<details><summary><span class="name">${escapeHtml(service.name)}</span> <span class="badge ${out.support}">${t(`support_${out.support}`)}</span></summary>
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

  const total = services.length;
  const report = reportUrl ? `${t('aboutReport')} ${link(reportUrl)}` : t('aboutReportNoLink');
  // Texts for the script travel as data attributes, because the policy allows no inline script.
  const messages = [
    ['stale', text('stale', { days: '{days}' })],
    ['count', text('searchCount', { shown: '{shown}', total: '{total}' })],
    ['progress', text('progress', { done: '{done}', total: '{total}' })],
    ['erased', text('erased')],
    ['storage-off', text('storageOff')],
  ]
    .map(([name, value]) => `data-${name}="${escapeHtml(value ?? '')}"`)
    .join(' ');

  return `<!doctype html>
<html lang="${code}" dir="${direction}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${escapeHtml(CONTENT_SECURITY_POLICY)}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta name="color-scheme" content="light dark">
${status === 'ready' ? '' : '<meta name="robots" content="noindex">\n'}<title>${t('pageTitle')}</title>
<meta name="description" content="${t('pageDescription', { count: total })}">
<link rel="stylesheet" href="style.css">
<script type="module" src="app.js"></script>
</head>
<body>
<a class="skip" href="#services">${t('skipToServices')}</a>
<header>
${status === 'ready' ? '' : `<p class="draft">${t('draftNotice')}</p>\n`}<h1>${t('heading')}</h1>
<p class="lede">${t('intro', { count: total })}</p>
<p class="privacy"><strong>${t('privacyHeading')}.</strong> ${t('privacyText')}</p>
</header>
<main>
<section class="care"><h2>${t('knowHeading')}</h2>
<p>${t('knowText')}</p>
<p><strong>${t('knowRisk')}</strong></p>
<p>${t('knowDevice')}</p>
<p>${t('knowEmergency')}</p>
<p>${t('knowHelp')}</p>
${guidanceList(['refuge-devices', 'hotline', 'nnedv'])}</section>
<section><h2>${t('cleanHeading')}</h2>
<p>${t('cleanText')}</p></section>
<section><h2>${t('signInHeading')}</h2>
<ul><li>${t('signInYes')}</li><li>${t('signInNo')}</li></ul></section>
<section><h2>${t('orderHeading')}</h2>
<p><strong>${t('orderWhy')}</strong> ${t('orderAccounts')}</p>
<p>${t('orderEmail')}</p>
<p>${t('orderEachIntro')}</p>
<ol><li>${t('orderEach1')}</li><li>${t('orderEach2')}</li><li>${t('orderEach3')}</li><li>${t('orderEach4')}</li></ol>
<p>${t('orderMoney')}</p>
<p>${t('orderSources')}</p>
${guidanceList(['ncsc', 'ftc', 'india-cybercrime'])}</section>
<section id="services" tabindex="-1"><h2>${t('servicesHeading')}</h2>
<noscript><p>${t('noScript')}</p></noscript>
<div class="tools needs-js"><label for="search">${t('searchLabel')}</label>
<input id="search" type="search" autocomplete="off" spellcheck="false">
<p id="count" class="small" role="status"></p>
<p id="none" hidden>${t('searchNone')}</p>
<p id="progress"></p>
<p class="small">${t('progressNote')}</p>
<button id="erase" type="button">${t('erase')}</button>
<p id="status" role="status"></p></div>
${['email', 'money', 'social', 'work', 'play'].map(group).join('\n')}</section>
</main>
<footer><h2>${t('aboutHeading')}</h2>
<p>${t('aboutText')}</p>
<p>${t('aboutData', { version, date: datasetDate(services) })}</p>
<p>${t('aboutDownload')} <a href="services.json">services.json</a>, <a href="services.csv">services.csv</a></p>
<p>${report}</p></footer>
<div id="messages" hidden ${messages}></div>
</body>
</html>
`;
}
