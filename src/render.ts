import { datasetDate } from './dataset.ts';
import type { Translation } from './i18n.ts';
import { translator } from './i18n.ts';
import type { GuidanceLink, Service } from './model.ts';
import { createParts, escapeHtml } from './render-parts.ts';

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

/** Renders one page in one language. The same input always gives the same text. */
export function renderPage(input: PageInput): string {
  const { services, guidance, translation, version, reportUrl } = input;
  const { code, direction, status } = translation.language;
  const text = translator(translation);
  const parts = createParts({ services, guidance, translation, ticks: true });
  const { t, link, guidanceList, serviceGroups } = parts;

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
${serviceGroups()}</section>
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
