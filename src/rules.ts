import type { GuidanceLink, Service } from './model.ts';
import { listEvidence, listLinks, PAGE_KINDS } from './model.ts';

/**
 * Rules that a JSON Schema cannot express. Most of them exist to stop a phishing link:
 * a link must be plain HTTPS and must stay on a domain that a maintainer has approved.
 */

/** Anyone can publish on these, so owning a subdomain proves nothing. */
const SHARED_HOSTS = [
  'github.io',
  'gitlab.io',
  'pages.dev',
  'workers.dev',
  'web.app',
  'firebaseapp.com',
  'vercel.app',
  'netlify.app',
  'herokuapp.com',
  'blogspot.com',
  'wordpress.com',
  'weebly.com',
  'wixsite.com',
  'hf.space',
  'notion.site',
  'zohosites.com',
  'myshopify.com',
  'sites.google.com',
  'docs.google.com',
  'forms.gle',
  'bit.ly',
  't.co',
  'tinyurl.com',
];

const DOMAIN_PATTERN = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/;
const DOMAIN_IN_TEXT = /(?<![\w-])(?:[a-z0-9-]+\.)+[a-z]{2,}(?![\w-])/gi;
const PHONE_IN_TEXT = /\d(?:[\s().-]*\d){6,}/;

export function hostBelongsTo(host: string, domains: readonly string[]): boolean {
  return domains.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

/** Returns what is wrong with a link, or an empty list when it is safe to publish. */
export function checkLink(raw: string, domains: readonly string[]): string[] {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return ['is not a valid URL'];
  }
  const problems: string[] = [];
  if (url.protocol !== 'https:') problems.push('must start with https://');
  if (url.username || url.password) problems.push('must not contain a user name or password');
  if (url.port) problems.push('must not contain a port');
  if (url.hostname.split('.').some((label) => label.startsWith('xn--'))) {
    problems.push('must not use look-alike (internationalised) characters in the host');
  }
  if (!hostBelongsTo(url.hostname, domains)) {
    problems.push(`host ${url.hostname} is not one of this service's domains`);
  }
  if (hostBelongsTo(url.hostname, SHARED_HOSTS)) {
    problems.push(`host ${url.hostname} is a shared or shortened address that anyone can use`);
  }
  for (const [key, value] of url.searchParams) {
    if (/^utm_/i.test(key)) problems.push(`must not contain the tracking parameter ${key}`);
    if (/^(?:https?:)?\/\//i.test(value.trim())) {
      problems.push(`parameter ${key} contains another address (possible redirect)`);
    }
  }
  if (url.href !== raw) problems.push(`must be written in its normal form: ${url.href}`);
  return problems;
}

function isRealDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function checkDate(value: string, today: string): string[] {
  if (!isRealDate(value)) return [`${value} is not a real date (use YYYY-MM-DD)`];
  return value > today ? [`${value} is in the future`] : [];
}

/** Text shown to victims must not smuggle in a phone number or an unlisted website. */
export function checkText(text: string, domains: readonly string[]): string[] {
  const problems: string[] = [];
  if (PHONE_IN_TEXT.test(text)) {
    problems.push('contains something like a phone number; point to the official page instead');
  }
  for (const match of text.matchAll(DOMAIN_IN_TEXT)) {
    const host = match[0].toLowerCase();
    if (!hostBelongsTo(host, domains)) {
      problems.push(`mentions ${host}, which is not one of this service's domains`);
    }
  }
  return problems;
}

/** Someone in a hurry cannot follow "open the official help page" when nothing says which page. */
function checkPageLinks(service: Service): string[] {
  return PAGE_KINDS.filter((kind) => {
    const page = service.pages[kind];
    return !page?.url && page?.steps?.some((step) => /\bofficial (?:\w+ )?page\b/i.test(step));
  }).map((kind) => `pages.${kind}: a step names an official page, so add its address as url`);
}

function listTexts(service: Service): { path: string; text: string }[] {
  const { signOutEverywhere: out, passwordChange } = service;
  const texts = [
    { path: 'name', text: service.name },
    { path: 'covers', text: service.covers },
    { path: 'signOutEverywhere.summary', text: out.summary },
  ];
  const add = (path: string, values: readonly (string | undefined)[]): void => {
    for (const text of values) if (text) texts.push({ path, text });
  };
  add('signOutEverywhere.reason', [out.reason]);
  add('signOutEverywhere.web', out.web ?? []);
  add('signOutEverywhere.app', out.app ?? []);
  add(
    'signOutEverywhere.limits',
    (out.limits ?? []).map((limit) => limit.text),
  );
  add('passwordChange.note', [passwordChange.note]);
  for (const kind of PAGE_KINDS) {
    add(`pages.${kind}.steps`, service.pages[kind]?.steps ?? []);
    add(`pages.${kind}.note`, [service.pages[kind]?.note]);
  }
  return texts;
}

function checkDomains(service: Service, approved: readonly string[]): string[] {
  const problems: string[] = [];
  const hosts = listLinks(service).flatMap(({ url }) =>
    URL.canParse(url) ? [new URL(url).hostname] : [],
  );
  for (const domain of service.domains) {
    if (!DOMAIN_PATTERN.test(domain)) {
      problems.push(`domains: ${domain} is not a plain lower-case domain`);
    }
    if (hostBelongsTo(domain, SHARED_HOSTS)) {
      problems.push(`domains: ${domain} is a shared address that anyone can use`);
    }
    if (!approved.includes(domain)) {
      problems.push(`domains: ${domain} is not in data/approved-domains.json`);
    }
    if (!hosts.some((host) => hostBelongsTo(host, [domain]))) {
      problems.push(`domains: ${domain} is not used by any link, so remove it`);
    }
  }
  return problems;
}

/** Checks one service that already matches the schema. `today` is a YYYY-MM-DD date. */
export function checkService(
  service: Service,
  context: { fileName: string; approvedDomains: readonly string[]; today: string },
): string[] {
  const problems = [...checkDomains(service, context.approvedDomains), ...checkPageLinks(service)];
  if (context.fileName !== `${service.id}.json`) {
    problems.push(`id: ${service.id} must match the file name ${context.fileName}`);
  }
  for (const { path, url } of listLinks(service)) {
    for (const problem of checkLink(url, service.domains)) problems.push(`${path}: ${problem}`);
  }
  for (const { path, evidence } of listEvidence(service)) {
    for (const problem of checkDate(evidence.checked, context.today)) {
      problems.push(`${path}.evidence.checked: ${problem}`);
    }
  }
  for (const { path, text } of listTexts(service)) {
    for (const problem of checkText(text, service.domains)) problems.push(`${path}: ${problem}`);
  }
  return problems;
}

/** Checks things that only show up when all services are compared. */
export function checkCollection(
  services: readonly Service[],
  approvedDomains: readonly string[],
): string[] {
  const problems: string[] = [];
  const names = new Map<string, string>();
  for (const { id, name } of services) {
    const key = name.toLowerCase();
    const other = names.get(key);
    if (other) problems.push(`${id} and ${other} have the same name: ${name}`);
    names.set(key, id);
  }
  const used = new Set(services.flatMap((service) => service.domains));
  for (const domain of approvedDomains) {
    if (!used.has(domain)) problems.push(`approved domain ${domain} is not used by any service`);
  }
  if ([...approvedDomains].sort().join() !== approvedDomains.join()) {
    problems.push('data/approved-domains.json must be sorted');
  }
  return problems;
}

export function checkGuidance(links: readonly GuidanceLink[], today: string): string[] {
  return links.flatMap((link) =>
    [...checkLink(link.url, [link.host]), ...checkDate(link.checked, today)].map(
      (problem) => `guidance ${link.id}: ${problem}`,
    ),
  );
}
