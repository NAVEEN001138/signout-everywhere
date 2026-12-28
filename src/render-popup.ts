import type { Translation } from './i18n.ts';
import type { GuidanceLink, Service } from './model.ts';
import { createParts, escapeHtml } from './render-parts.ts';

/** Turns the data into the popup of the browser extension. It uses the same entries as the page. */

export interface PopupInput {
  services: readonly Service[];
  guidance: readonly GuidanceLink[];
  translation: Translation;
  /** Texts that only the extension needs: extension/text.json. */
  popupText: PopupText;
  /** Extra sites of a service, by id. They only decide which entry opens. Nothing links to them. */
  alsoOn: Readonly<Record<string, readonly string[]>>;
}

export type PopupText = Record<
  | 'here'
  | 'noWebsite'
  | 'notListed'
  | 'knowHeading'
  | 'knowShort'
  | 'knowExtension'
  | 'orderHeading'
  | 'otherHeading'
  | 'privacy',
  string
>;

/** The same input always gives the same text. */
export function renderPopup(input: PopupInput): string {
  const { services, guidance, translation, popupText, alsoOn } = input;
  for (const id of Object.keys(alsoOn)) {
    if (!services.some((service) => service.id === id)) {
      throw new Error(`extension/config.json: there is no service "${id}"`);
    }
  }
  const { code, direction } = translation.language;
  const parts = createParts({ services, guidance, translation, alsoOn, newTab: true });
  const { t, guidanceList, serviceGroups } = parts;
  const own = (key: keyof PopupText): string => escapeHtml(popupText[key]);

  const messages = [
    ['here', own('here')],
    ['no-website', own('noWebsite')],
    ['not-listed', own('notListed')],
    ['stale', t('stale', { days: '{days}' })],
    ['count', t('searchCount', { shown: '{shown}', total: '{total}' })],
  ]
    .map(([name, value]) => `data-${name}="${value}"`)
    .join(' ');

  return `<!doctype html>
<html lang="${code}" dir="${direction}">
<head>
<meta charset="utf-8">
<meta name="referrer" content="no-referrer">
<meta name="color-scheme" content="light dark">
<title>${t('heading')}</title>
<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="popup.css">
<script type="module" src="popup.js"></script>
</head>
<body>
<main>
<h1>${t('heading')}</h1>
<details class="care"><summary><strong>${own('knowHeading')}</strong> ${own('knowShort')}</summary>
<div class="body"><p>${t('knowText')}</p>
<p><strong>${t('knowRisk')}</strong></p>
<p>${t('knowDevice')} ${own('knowExtension')}</p>
<p>${t('knowEmergency')}</p>
<p>${t('knowHelp')}</p>
${guidanceList(['refuge-devices', 'hotline', 'nnedv'])}</div></details>
<section id="here" class="group" hidden><h2></h2><ul class="services"></ul></section>
<p id="note" hidden></p>
<details class="order"><summary><strong>${own('orderHeading')}</strong></summary>
<div class="body"><p>${t('cleanText')}</p>
<p>${t('orderWhy')} ${t('orderAccounts')}</p>
<p>${t('orderEmail')}</p>
<p>${t('orderEachIntro')}</p>
<ol><li>${t('orderEach1')}</li><li>${t('orderEach2')}</li><li>${t('orderEach3')}</li><li>${t('orderEach4')}</li></ol>
<p>${t('orderMoney')}</p></div></details>
<h2>${own('otherHeading')}</h2>
<div class="tools"><label for="search">${t('searchLabel')}</label>
<input id="search" type="search" autocomplete="off" spellcheck="false">
<p id="count" class="small" role="status"></p>
<p id="none" hidden>${t('searchNone')}</p></div>
${serviceGroups()}
<p class="small">${own('privacy')}</p>
<p class="small">${t('aboutText')}</p>
</main>
<div id="messages" hidden ${messages}></div>
</body>
</html>
`;
}
