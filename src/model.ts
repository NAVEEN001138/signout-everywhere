/** The shapes of the data files. The JSON Schema in `schema/` is the published version of these. */

export const SUPPORT_VALUES = ['yes', 'partial', 'no', 'unknown'] as const;
export type Support = (typeof SUPPORT_VALUES)[number];

export type PasswordEffect = 'yes' | 'no' | 'optional' | 'unknown' | 'no-password';

export type LimitKind =
  'current-device' | 'other-devices' | 'connected-apps' | 'api-tokens' | 'delay' | 'other';

export interface Evidence {
  source: string;
  alsoSee?: string[];
  checked: string;
  method: 'official-docs' | 'signed-in';
}

export interface Limit {
  kind: LimitKind;
  text: string;
  /** When absent, the evidence of the surrounding `signOutEverywhere` applies. */
  evidence?: Evidence;
}

export interface SignOut {
  support: Support;
  summary: string;
  reason?: string;
  url?: string;
  web?: string[];
  app?: string[];
  limits?: Limit[];
  evidence: Evidence;
}

export interface PasswordChange {
  signsOutOthers: PasswordEffect;
  note?: string;
  evidence: Evidence;
}

export interface HelpPage {
  url?: string;
  steps?: string[];
  note?: string;
  evidence: Evidence;
}

export const PAGE_KINDS = [
  'password',
  'twoStep',
  'connectedApps',
  'accessTokens',
  'recovery',
] as const;
export type PageKind = (typeof PAGE_KINDS)[number];

export interface Service {
  $schema?: string;
  id: string;
  name: string;
  covers: string;
  domains: string[];
  categories: string[];
  regions?: string[];
  signOutEverywhere: SignOut;
  passwordChange: PasswordChange;
  pages: Partial<Record<PageKind, HelpPage>>;
}

/** A help organisation or public source named on the page. These are not account services. */
export interface GuidanceLink {
  id: string;
  name: string;
  url: string;
  host: string;
  phone?: string;
  region?: string;
  checked: string;
}

/** Every piece of evidence in a service, with a readable path to where it sits. */
export function listEvidence(service: Service): { path: string; evidence: Evidence }[] {
  const found = [
    { path: 'signOutEverywhere', evidence: service.signOutEverywhere.evidence },
    { path: 'passwordChange', evidence: service.passwordChange.evidence },
  ];
  for (const [index, limit] of (service.signOutEverywhere.limits ?? []).entries()) {
    if (limit.evidence) {
      found.push({ path: `signOutEverywhere.limits[${index}]`, evidence: limit.evidence });
    }
  }
  for (const kind of PAGE_KINDS) {
    const page = service.pages[kind];
    if (page) found.push({ path: `pages.${kind}`, evidence: page.evidence });
  }
  return found;
}

/** Every link in a service, with a readable path to where it sits. */
export function listLinks(service: Service): { path: string; url: string }[] {
  const found: { path: string; url: string }[] = [];
  if (service.signOutEverywhere.url) {
    found.push({ path: 'signOutEverywhere.url', url: service.signOutEverywhere.url });
  }
  for (const kind of PAGE_KINDS) {
    const url = service.pages[kind]?.url;
    if (url) found.push({ path: `pages.${kind}.url`, url });
  }
  for (const { path, evidence } of listEvidence(service)) {
    found.push({ path: `${path}.evidence.source`, url: evidence.source });
    for (const [index, url] of (evidence.alsoSee ?? []).entries()) {
      found.push({ path: `${path}.evidence.alsoSee[${index}]`, url });
    }
  }
  return found;
}
